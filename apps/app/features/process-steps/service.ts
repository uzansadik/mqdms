import { writeAuditLog } from "@mqdms/audit";
import { type AuthContext, hasPermission } from "@mqdms/auth/permissions/server";
import { type DbClient, db } from "@mqdms/db";
import { processStep } from "@mqdms/db/schema";
import { and, eq } from "drizzle-orm";

import { findProcessStepByOperationNumber, getProcessStep } from "./repository";
import { normalizeOperationNumber, type ProcessStepFormValues } from "./schema";

/**
 * Process Step servisi.
 *
 * Adım bir ana prosesin parçasıdır; aynı operasyon numarası farklı
 * varyantlarda kullanılabilir.
 */

/** İş kuralı ihlali. */
export class ProcessStepRuleError extends Error {
  constructor(
    message: string,
    readonly code:
      | "NOT_FOUND"
      | "CONFLICT"
      | "INVALID_INPUT"
      | "FORBIDDEN"
      | "INVALID_STATE" = "INVALID_INPUT",
  ) {
    super(message);
    this.name = "ProcessStepRuleError";
  }
}

/** Yetki kontrolü. */
async function requireStepPermission(context: AuthContext, action: string): Promise<void> {
  if (!(await hasPermission(context, "processSteps", action))) {
    throw new ProcessStepRuleError("Bu işlem için yetkiniz yok.", "FORBIDDEN");
  }
}

/** Boş string'i `null`'a çevirir. */
function toNull(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }

  const trimmed = value.trim();

  return trimmed === "" ? null : trimmed;
}

/**
 * Sıradaki operasyon numarası.
 *
 * Prosesin mevcut adımlarının en büyük numarasına 10 eklenir (`OP10`,
 * `OP20`, `OP30` …). Numara verilmezse bu değer kullanılır.
 */
async function nextOperationNumber(
  organizationId: string,
  processId: string,
  client: DbClient | typeof db,
): Promise<string> {
  const steps = await client
    .select({ operationNumber: processStep.operationNumber })
    .from(processStep)
    .where(
      and(eq(processStep.organizationId, organizationId), eq(processStep.processId, processId)),
    );

  const highest = steps.reduce((max, step) => {
    const digits = step.operationNumber.replace(/\D/g, "");

    if (digits.length === 0) {
      return max;
    }

    return Math.max(max, Number.parseInt(digits, 10));
  }, 0);

  return `OP${highest + 10}`;
}

/** Process step oluşturur. */
export async function createProcessStep(
  context: AuthContext,
  input: ProcessStepFormValues,
): Promise<string> {
  await requireStepPermission(context, "create");

  const operationNumber = input.operationNumber.trim()
    ? normalizeOperationNumber(input.operationNumber)
    : await nextOperationNumber(context.organizationId, input.processId, db);

  const processVariantId = toNull(input.processVariantId);

  const existing = await findProcessStepByOperationNumber(
    context.organizationId,
    input.processId,
    processVariantId,
    operationNumber,
  );

  if (existing) {
    throw new ProcessStepRuleError("Bu operasyon numarası zaten kullanılıyor.", "CONFLICT");
  }

  return db.transaction(async (tx) => {
    const siblings = await tx
      .select({ sortOrder: processStep.sortOrder })
      .from(processStep)
      .where(
        and(
          eq(processStep.organizationId, context.organizationId),
          eq(processStep.processId, input.processId),
        ),
      );

    const sortOrder = siblings.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1;

    const created = await tx
      .insert(processStep)
      .values({
        organizationId: context.organizationId,
        processId: input.processId,
        processVariantId,
        operationNumber,
        name: input.name.trim(),
        description: toNull(input.description),
        logicalId: crypto.randomUUID(),
        status: input.status,
        sortOrder,
        createdById: context.userId,
      })
      .returning({ id: processStep.id });

    const stepId = created[0]?.id;

    if (!stepId) {
      throw new ProcessStepRuleError("Proses adımı oluşturulamadı.", "INVALID_INPUT");
    }

    await writeAuditLog(
      {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: "processStep.created",
        target: { type: "processStep", id: stepId },
        metadata: {
          processId: input.processId,
          operationNumber,
          name: input.name.trim(),
        },
      },
      tx,
    );

    return stepId;
  });
}

/** Process step'i günceller. */
export async function updateProcessStep(
  context: AuthContext,
  stepId: string,
  input: ProcessStepFormValues,
): Promise<void> {
  await requireStepPermission(context, "update");

  const target = await getProcessStep(context.organizationId, stepId);

  if (!target) {
    throw new ProcessStepRuleError("Proses adımı bulunamadı.", "NOT_FOUND");
  }

  const operationNumber = input.operationNumber.trim()
    ? normalizeOperationNumber(input.operationNumber)
    : target.operationNumber;

  const processVariantId = toNull(input.processVariantId);

  const existing = await findProcessStepByOperationNumber(
    context.organizationId,
    input.processId,
    processVariantId,
    operationNumber,
  );

  if (existing && existing.id !== stepId) {
    throw new ProcessStepRuleError("Bu operasyon numarası zaten kullanılıyor.", "CONFLICT");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(processStep)
      .set({
        processId: input.processId,
        processVariantId,
        operationNumber,
        name: input.name.trim(),
        description: toNull(input.description),
        status: input.status,
      })
      .where(
        and(eq(processStep.organizationId, context.organizationId), eq(processStep.id, stepId)),
      );

    await writeAuditLog(
      {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: "processStep.updated",
        target: { type: "processStep", id: stepId },
        metadata: { operationNumber, name: input.name.trim() },
      },
      tx,
    );
  });
}

/** Process step'i arşivler. */
export async function archiveProcessStep(context: AuthContext, stepId: string): Promise<void> {
  await requireStepPermission(context, "archive");

  const target = await getProcessStep(context.organizationId, stepId);

  if (!target) {
    throw new ProcessStepRuleError("Proses adımı bulunamadı.", "NOT_FOUND");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(processStep)
      .set({ archivedAt: new Date() })
      .where(
        and(eq(processStep.organizationId, context.organizationId), eq(processStep.id, stepId)),
      );

    await writeAuditLog(
      {
        organizationId: context.organizationId,
        actorId: context.userId,
        action: "processStep.archived",
        target: { type: "processStep", id: stepId },
        metadata: { operationNumber: target.operationNumber, name: target.name },
      },
      tx,
    );
  });
}
