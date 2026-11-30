import { describe, expect, it } from "vitest";

import { numberStructureElements } from "./structure-numbering";

describe("yapı elemanı numaralandırması", () => {
  it("kök elemanlara sıralı numara verir", () => {
    const numbers = numberStructureElements([
      { id: "a", parentId: null },
      { id: "b", parentId: null },
    ]);

    expect(numbers.get("a")).toBe("1");
    expect(numbers.get("b")).toBe("2");
  });

  it("çocukları üst numarayla birleştirir", () => {
    const numbers = numberStructureElements([
      { id: "a", parentId: null },
      { id: "b", parentId: "a" },
      { id: "c", parentId: "a" },
      { id: "d", parentId: "b" },
    ]);

    expect(numbers.get("a")).toBe("1");
    expect(numbers.get("b")).toBe("1.1");
    expect(numbers.get("c")).toBe("1.2");
    expect(numbers.get("d")).toBe("1.1.1");
  });

  it("derin hiyerarşileri numaralandırır", () => {
    const numbers = numberStructureElements([
      { id: "a", parentId: null },
      { id: "b", parentId: "a" },
      { id: "c", parentId: "b" },
      { id: "d", parentId: "c" },
    ]);

    expect(numbers.get("d")).toBe("1.1.1.1");
  });

  it("üstü bulunmayan elemanı kök kabul eder", () => {
    const numbers = numberStructureElements([{ id: "a", parentId: "yok" }]);

    expect(numbers.get("a")).toBe("1");
  });

  it("sıra değişince numaralar yeniden hesaplanır", () => {
    const before = numberStructureElements([
      { id: "a", parentId: null },
      { id: "b", parentId: "a" },
    ]);

    const after = numberStructureElements([
      { id: "x", parentId: null },
      { id: "a", parentId: "x" },
      { id: "b", parentId: "a" },
    ]);

    expect(before.get("b")).toBe("1.1");
    expect(after.get("a")).toBe("1.1");
    expect(after.get("b")).toBe("1.1.1");
  });
});
