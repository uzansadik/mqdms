import { requirePermission } from "@/features/auth/session";
import { listProcessOptions } from "@/features/master-processes/repository";
import {
  type ActionPriorityRow,
  DEFAULT_ACTION_PRIORITY_MATRIX,
  DEFAULT_RISK_CLASS_MATRIX,
  type RiskClassRow,
} from "./rating";
import {
  type FmeaDocumentFilters,
  getFmeaDocument,
  listActionPriorityMatrix,
  listActions,
  listControls,
  listFailureCauses,
  listFailureModes,
  listFmeaDocuments,
  listFunctions,
  listRiskClassMatrix,
  listSpecialCharacteristics,
  listStructureElements,
} from "./repository";

/**
 * FMEA sayfalarının koruma ve veri katmanı.
 */

/** FMEA modülüne erişim zorunluluğu. */
export async function requireFmeaAccess(action = "read"): Promise<void> {
  await requirePermission("fmea", action);
}

/**
 * FMEA dizini.
 *
 * FMEA'lar bağımsız belgelerdir; liste modülün kendi giriş noktasıdır.
 */
export async function getFmeaIndexData(organizationId: string, filters: FmeaDocumentFilters = {}) {
  const documents = await listFmeaDocuments(organizationId, filters);

  return { documents };
}

/**
 * Belgenin tüm içeriği.
 *
 * Yapı, fonksiyon, hata analizi, kontroller, aksiyonlar ve özel
 * karakteristikler tek seferde okunur; belge başına sorgu yapmak (N+1)
 * sayfayı yavaşlatıyordu.
 */
export async function getFmeaDocumentDetailData(organizationId: string, documentId: string) {
  const document = await getFmeaDocument(organizationId, documentId);

  if (!document) {
    return null;
  }

  const [
    structureElements,
    functions,
    failureModes,
    failureCauses,
    controls,
    actions,
    specialCharacteristics,
    actionPriorityMatrix,
    riskClassMatrix,
    processes,
  ] = await Promise.all([
    listStructureElements(organizationId, documentId),
    listFunctions(organizationId, documentId),
    listFailureModes(organizationId, documentId),
    listFailureCauses(organizationId, documentId),
    listControls(organizationId, documentId),
    listActions(organizationId, documentId),
    listSpecialCharacteristics(organizationId, documentId),
    listActionPriorityMatrix(organizationId),
    listRiskClassMatrix(organizationId),
    listProcessOptions(organizationId),
  ]);

  return {
    document,
    processes,
    structureElements,
    functions,
    failureModes,
    failureCauses,
    controls,
    actions,
    specialCharacteristics,
    actionPriorityMatrix: actionPriorityMatrix ?? DEFAULT_ACTION_PRIORITY_MATRIX,
    riskClassMatrix: riskClassMatrix ?? DEFAULT_RISK_CLASS_MATRIX,
  };
}

/** Değerlendirme matrisleri; boşsa varsayılan kullanılır. */
export async function getFmeaMatricesData(organizationId: string): Promise<{
  actionPriorityMatrix: readonly ActionPriorityRow[];
  riskClassMatrix: readonly RiskClassRow[];
}> {
  const [actionPriorityMatrix, riskClassMatrix] = await Promise.all([
    listActionPriorityMatrix(organizationId),
    listRiskClassMatrix(organizationId),
  ]);

  return {
    actionPriorityMatrix: actionPriorityMatrix ?? DEFAULT_ACTION_PRIORITY_MATRIX,
    riskClassMatrix: riskClassMatrix ?? DEFAULT_RISK_CLASS_MATRIX,
  };
}
