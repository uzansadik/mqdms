import { type DbClient, db } from "@mqdms/db";
import {
  flow,
  flowNode,
  item,
  itemGroup,
  process,
  processStep,
  processVariantRevisionFlow,
} from "@mqdms/db/schema";
import { and, asc, eq, isNull } from "drizzle-orm";

import type { FmeaSourceImportValues } from "./schema";

/**
 * Yapı analizi kaynaklarından içe aktarım.
 *
 * AIAG–VDA adım 2 ("yapı analizi") için gereken ağaç, organizasyonun mevcut
 * kayıtlarından türetilir. Kaynak **kullanıcı seçer**; FMEA'nın hiçbir
 * kayda bağımlılığı yoktur.
 *
 * - `PROCESS`: master process + onun adımları (`OP10`, `OP20` …) — PFMEA.
 * - `ITEM`: ürün grubu → ürün hiyerarşisi — DFMEA.
 * - `FLOW`: seçilen process variant revision'ın akış node'ları — izlenebilirlik.
 */

/** İçe aktarımda üretilen satır. */
export type ImportedStructureRow = {
  parentIndex: number | null;
  level: "SYSTEM" | "SUBSYSTEM" | "COMPONENT";
  code: string;
  name: string;
  description: string | null;
  processStepId: string | null;
  flowNodeId: string | null;
  itemId: string | null;
  processWorkElementId: string | null;
  sortOrder: number;
};

/**
 * Kaynaktan yapı elemanı satırları üretir.
 *
 * Dönen dizide `parentIndex`, aynı dizideki üst satırın indeksidir; kayıt
 * sırası ebeveyn-çocuk sırasını garanti eder.
 */
export async function buildImportedStructureRows(
  organizationId: string,
  input: FmeaSourceImportValues,
  client: DbClient | typeof db = db,
): Promise<ImportedStructureRow[]> {
  const sourceId = input.sourceId?.trim() ? input.sourceId.trim() : null;

  if (input.source === "PROCESS") {
    return buildProcessRows(organizationId, sourceId, client);
  }

  if (input.source === "ITEM") {
    return buildItemRows(organizationId, client);
  }

  return buildFlowRows(organizationId, sourceId, client);
}

/** PFMEA: master process ve onun adımları. */
async function buildProcessRows(
  organizationId: string,
  processId: string | null,
  client: DbClient | typeof db = db,
): Promise<ImportedStructureRow[]> {
  if (!processId) {
    return [];
  }

  const master = await client
    .select({ id: process.id, code: process.code, name: process.name })
    .from(process)
    .where(
      and(
        eq(process.organizationId, organizationId),
        eq(process.id, processId),
        isNull(process.archivedAt),
      ),
    )
    .limit(1);

  if (!master[0]) {
    return [];
  }

  const steps = await client
    .select({
      id: processStep.id,
      operationNumber: processStep.operationNumber,
      name: processStep.name,
      description: processStep.description,
      sortOrder: processStep.sortOrder,
    })
    .from(processStep)
    .where(
      and(
        eq(processStep.organizationId, organizationId),
        eq(processStep.processId, processId),
        isNull(processStep.archivedAt),
      ),
    )
    .orderBy(asc(processStep.sortOrder), asc(processStep.operationNumber));

  const rows: ImportedStructureRow[] = [
    {
      parentIndex: null,
      level: "SYSTEM",
      code: master[0].code,
      name: master[0].name,
      description: null,
      processStepId: null,
      flowNodeId: null,
      itemId: null,
      processWorkElementId: null,
      sortOrder: 0,
    },
  ];

  for (const step of steps) {
    rows.push({
      parentIndex: 0,
      level: "SUBSYSTEM",
      code: step.operationNumber,
      name: step.name,
      description: step.description,
      processStepId: step.id,
      flowNodeId: null,
      itemId: null,
      processWorkElementId: null,
      sortOrder: rows.length,
    });
  }

  return rows;
}

/**
 * DFMEA: ürün grubu → ürün hiyerarşisi.
 *
 * Ürün grubu alt sistem, ürün bileşen seviyesindedir.
 */
async function buildItemRows(
  organizationId: string,
  client: DbClient | typeof db = db,
): Promise<ImportedStructureRow[]> {
  const groups = await client
    .select({ id: itemGroup.id, name: itemGroup.name })
    .from(itemGroup)
    .where(and(eq(itemGroup.organizationId, organizationId), isNull(itemGroup.archivedAt)))
    .orderBy(asc(itemGroup.name));

  const items = await client
    .select({
      id: item.id,
      name: item.name,
      code: item.code,
      itemGroupId: item.itemGroupId,
    })
    .from(item)
    .where(and(eq(item.organizationId, organizationId), isNull(item.archivedAt)))
    .orderBy(asc(item.code));

  const rows: ImportedStructureRow[] = [];
  const groupIndex = new Map<string, number>();

  for (const group of groups) {
    groupIndex.set(group.id, rows.length);

    rows.push({
      parentIndex: null,
      level: "SUBSYSTEM",
      code: group.name,
      name: group.name,
      description: null,
      processStepId: null,
      flowNodeId: null,
      itemId: null,
      processWorkElementId: null,
      sortOrder: rows.length,
    });
  }

  for (const entry of items) {
    const parentIndex = entry.itemGroupId ? (groupIndex.get(entry.itemGroupId) ?? null) : null;

    rows.push({
      parentIndex,
      level: "COMPONENT",
      code: entry.code,
      name: entry.name,
      description: null,
      processStepId: null,
      flowNodeId: null,
      itemId: entry.id,
      processWorkElementId: null,
      sortOrder: rows.length,
    });
  }

  return rows;
}

/**
 * Akış: seçilen process variant revision'ın node'ları.
 *
 * `sourceId` boşsa hiçbir satır üretilmez: akış kaynağı her zaman açıkça
 * seçilen bir revision'a aittir.
 */
async function buildFlowRows(
  organizationId: string,
  revisionId: string | null,
  client: DbClient | typeof db = db,
): Promise<ImportedStructureRow[]> {
  if (!revisionId) {
    return [];
  }

  const nodes = await client
    .select({
      id: flowNode.id,
      title: flowNode.title,
      description: flowNode.description,
      sortOrder: flowNode.sortOrder,
    })
    .from(processVariantRevisionFlow)
    .innerJoin(flow, eq(flow.id, processVariantRevisionFlow.flowId))
    .innerJoin(flowNode, eq(flowNode.flowId, flow.id))
    .where(
      and(
        eq(processVariantRevisionFlow.organizationId, organizationId),
        eq(processVariantRevisionFlow.processVariantRevisionId, revisionId),
      ),
    )
    .orderBy(asc(flowNode.sortOrder), asc(flowNode.title));

  return nodes.map((node, index) => ({
    parentIndex: null,
    level: "COMPONENT" as const,
    code: node.title,
    name: node.title,
    description: node.description,
    processStepId: null,
    flowNodeId: node.id,
    itemId: null,
    processWorkElementId: null,
    sortOrder: index,
  }));
}
