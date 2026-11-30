import { z } from "zod";

/**
 * Process Step form şeması.
 *
 * Process Step, AIAG–VDA PFMEA yapı analizinde "sistem"in altındaki elemanı
 * ifade eder: `OP10`, `OP20` … numaralandırılmış operasyon.
 */

/** Operasyon numarası normalizasyonu. */
export function normalizeOperationNumber(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (digits.length === 0) {
    return value.trim().toUpperCase();
  }

  return `OP${digits.padStart(2, "0")}`;
}

/** Process Step form değerleri. */
export const processStepFormSchema = z.object({
  /** Adımın ait olduğu ana proses. */
  processId: z.string().trim().uuid("Bir proses seçilmelidir."),

  /** Adımın uyguladığı proses varyantı; opsiyonel. */
  processVariantId: z.string().trim().uuid().optional().or(z.literal("")),

  /**
   * Operasyon numarası (ör. `OP10`).
   *
   * Boş bırakılırsa servis **sıradaki numarayı otomatik atar**: prosesin
   * mevcut adımlarının en büyüğüne 10 eklenir.
   */
  operationNumber: z
    .string()
    .trim()
    .max(20, "Operasyon numarası en fazla 20 karakter olabilir.")
    .refine((value) => value === "" || /\d/.test(value), {
      message: "Operasyon numarası en az bir rakam içermelidir.",
    }),

  /** Adım adı. */
  name: z
    .string()
    .trim()
    .min(1, "Adım adı zorunludur.")
    .max(200, "Adım adı en fazla 200 karakter olabilir."),

  description: z.string().trim().max(2000, "Açıklama en fazla 2000 karakter olabilir."),

  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type ProcessStepFormValues = z.infer<typeof processStepFormSchema>;
