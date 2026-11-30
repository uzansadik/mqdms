import { describe, expect, it } from "vitest";

import { normalizeOperationNumber, processStepFormSchema } from "./schema";

describe("operasyon numarası normalizasyonu", () => {
  it("rakamları iki haneli sıfırla tamamlar", () => {
    expect(normalizeOperationNumber("10")).toBe("OP10");
    expect(normalizeOperationNumber("5")).toBe("OP05");
    expect(normalizeOperationNumber("100")).toBe("OP100");
  });

  it("yazım biçimini normalleştirir", () => {
    expect(normalizeOperationNumber("op10")).toBe("OP10");
    expect(normalizeOperationNumber("OP 10")).toBe("OP10");
    expect(normalizeOperationNumber(" op-20 ")).toBe("OP20");
  });

  it("rakam içermeyen değerleri olduğu gibi bırakır", () => {
    expect(normalizeOperationNumber("Hazırlık")).toBe("HAZIRLIK");
  });
});

describe("proses adımı form şeması", () => {
  const valid = {
    processId: "11111111-1111-4111-8111-111111111111",
    processVariantId: "",
    operationNumber: "OP10",
    name: "Kumpas ile ölçüm",
    description: "",
    status: "ACTIVE",
  };

  it("geçerli bir adımı kabul eder", () => {
    const parsed = processStepFormSchema.safeParse(valid);

    expect(parsed.success).toBe(true);
  });

  it("operasyon numarası boş bırakılabilir (otomatik atanır)", () => {
    const parsed = processStepFormSchema.safeParse({ ...valid, operationNumber: "" });

    expect(parsed.success).toBe(true);
  });

  it("operasyon numarası en az bir rakam içermelidir", () => {
    const parsed = processStepFormSchema.safeParse({ ...valid, operationNumber: "OP" });

    expect(parsed.success).toBe(false);
  });

  it("proses zorunludur", () => {
    const parsed = processStepFormSchema.safeParse({ ...valid, processId: "" });

    expect(parsed.success).toBe(false);
  });

  it("adım adı zorunludur", () => {
    const parsed = processStepFormSchema.safeParse({ ...valid, name: "" });

    expect(parsed.success).toBe(false);
  });
});
