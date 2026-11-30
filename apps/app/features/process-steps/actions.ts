"use server";

import type { z } from "zod";

import { requireAuthContext } from "@/features/auth/session";
import { processStepFormSchema } from "./schema";
import {
  archiveProcessStep,
  createProcessStep,
  ProcessStepRuleError,
  updateProcessStep,
} from "./service";

/** Aksiyon sonucu. */
export type ProcessStepActionResult = { success: true } | { success: false; error: string };

/** Oluşturma sonucu; oluşturulan adımın kimliğini taşır. */
export type ProcessStepCreateResult =
  | { success: true; stepId: string }
  | { success: false; error: string };

/** Doğrulama hatasını tek satırlık bir mesaja çevirir. */
function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Geçersiz veri.";
}

/** Servis hatasını kullanıcıya gösterilebilir mesaja çevirir. */
function toActionError(error: unknown): string {
  if (error instanceof ProcessStepRuleError) {
    return error.message;
  }

  console.error("Proses adımı işlemi başarısız:", error);

  return "İşlem tamamlanamadı. Lütfen tekrar deneyin.";
}

/** Yeni proses adımı oluşturur. */
export async function createProcessStepAction(input: unknown): Promise<ProcessStepCreateResult> {
  const parsed = processStepFormSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: firstIssueMessage(parsed.error) };
  }

  const context = await requireAuthContext();

  try {
    const stepId = await createProcessStep(context, parsed.data);

    return { success: true, stepId };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

/** Proses adımını günceller. */
export async function updateProcessStepAction(
  stepId: string,
  input: unknown,
): Promise<ProcessStepActionResult> {
  const parsed = processStepFormSchema.safeParse(input);

  if (!parsed.success) {
    return { success: false, error: firstIssueMessage(parsed.error) };
  }

  const context = await requireAuthContext();

  try {
    await updateProcessStep(context, stepId, parsed.data);

    return { success: true };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}

/** Proses adımını arşivler. */
export async function archiveProcessStepAction(stepId: string): Promise<ProcessStepActionResult> {
  const context = await requireAuthContext();

  try {
    await archiveProcessStep(context, stepId);

    return { success: true };
  } catch (error) {
    return { success: false, error: toActionError(error) };
  }
}
