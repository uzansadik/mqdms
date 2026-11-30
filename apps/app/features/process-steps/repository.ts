import { type DbClient, db } from "@mqdms/db";
import { processStep } from "@mqdms/db/schema";
import { and, asc, eq, isNull } from "drizzle-orm";

/**
 * Process Step okuma katmanı.
 *
 * Bütün sorgular `organizationId` ile kısıtlanır.
 */

/** Process Step kaydı. */
export type ProcessStepRecord = {
  id: string;
  organizationId: string;
  processId: string;
  processVariantId: string | null;
  sourceVariantRevisionId: string | null;
  operationNumber: string;
  name: string;
  description: string | null;
  logicalId: string;
  derivedFromId: string | null;
  status: "ACTIVE" | "INACTIVE";
  sortOrder: number;
  createdAt: Date;
};

const selection = {
  id: processStep.id,
  organizationId: processStep.organizationId,
  processId: processStep.processId,
  processVariantId: processStep.processVariantId,
  sourceVariantRevisionId: processStep.sourceVariantRevisionId,
  operationNumber: processStep.operationNumber,
  name: processStep.name,
  description: processStep.description,
  logicalId: processStep.logicalId,
  derivedFromId: processStep.derivedFromId,
  status: processStep.status,
  sortOrder: processStep.sortOrder,
  createdAt: processStep.createdAt,
} as const;

/** Bir prosesin adımları. */
export async function listProcessSteps(
  organizationId: string,
  processId: string,
  client: DbClient | typeof db = db,
): Promise<ProcessStepRecord[]> {
  return client
    .select(selection)
    .from(processStep)
    .where(
      and(
        eq(processStep.organizationId, organizationId),
        eq(processStep.processId, processId),
        isNull(processStep.archivedAt),
      ),
    )
    .orderBy(asc(processStep.sortOrder), asc(processStep.operationNumber));
}

/** Bir prosesin tüm adımları (varyant filtresi olmadan). */
export async function listStepsOfProcess(
  organizationId: string,
  processId: string,
): Promise<ProcessStepRecord[]> {
  return listProcessSteps(organizationId, processId);
}

/** Tek process step. */
export async function getProcessStep(
  organizationId: string,
  stepId: string,
  client: DbClient | typeof db = db,
): Promise<ProcessStepRecord | null> {
  const rows = await client
    .select(selection)
    .from(processStep)
    .where(and(eq(processStep.organizationId, organizationId), eq(processStep.id, stepId)))
    .limit(1);

  return rows[0] ?? null;
}

/**
 * Aynı operasyon numarasına sahip adım.
 *
 * Numara tek başına kimlik değildir: aynı numara farklı varyantlarda
 * kullanılabilir. Bu yüzden eşleşme varyantla birlikte aranır.
 */
export async function findProcessStepByOperationNumber(
  organizationId: string,
  processId: string,
  processVariantId: string | null,
  operationNumber: string,
  client: DbClient | typeof db = db,
): Promise<ProcessStepRecord | null> {
  const rows = await client
    .select(selection)
    .from(processStep)
    .where(
      and(
        eq(processStep.organizationId, organizationId),
        eq(processStep.processId, processId),
        eq(processStep.operationNumber, operationNumber),
        processVariantId
          ? eq(processStep.processVariantId, processVariantId)
          : isNull(processStep.processVariantId),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}
