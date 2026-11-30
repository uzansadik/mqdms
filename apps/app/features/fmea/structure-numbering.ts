/**
 * Yapı elemanı numaralandırması.
 *
 * AIAG–VDA yapı analizinde elemanlar hiyerarşik olarak numaralandırılır:
 * kök `1`, onun çocukları `1.1`, `1.2`, torunları `1.2.1`.
 *
 * Numara **türetilir**, saklanmaz: ağaç değiştiğinde numaralar kendiliğinden
 * yeniden hesaplanır ve hiçbir zaman tutarsız kalmaz.
 */

/** Numaralandırma için gereken minimum eleman bilgisi. */
export type NumberableStructure = {
  id: string;
  parentId: string | null;
};

/**
 * Hiyerarşik numaraları üretir.
 *
 * Dönen harita eleman kimliğinden numaraya gider. Kök olmayan elemanlar
 * (üstü bulunmayan) kök kabul edilir.
 */
export function numberStructureElements(
  elements: readonly NumberableStructure[],
): Map<string, string> {
  const known = new Set(elements.map((element) => element.id));

  const childrenOf = new Map<string, NumberableStructure[]>();
  const roots: NumberableStructure[] = [];

  for (const element of elements) {
    /*
     * Üst eleman listede yoksa eleman kök sayılır: eksik bir üst referans
     * elemanı numaralandırmadan düşürmemelidir.
     */
    if (!element.parentId || !known.has(element.parentId)) {
      roots.push(element);

      continue;
    }

    const list = childrenOf.get(element.parentId) ?? [];

    list.push(element);
    childrenOf.set(element.parentId, list);
  }

  const numbers = new Map<string, string>();

  const walk = (element: NumberableStructure, prefix: string) => {
    numbers.set(element.id, prefix);

    const children = childrenOf.get(element.id) ?? [];

    for (const [index, child] of children.entries()) {
      walk(child, `${prefix}.${index + 1}`);
    }
  };

  for (const [index, root] of roots.entries()) {
    walk(root, String(index + 1));
  }

  return numbers;
}
