import { getTranslations } from "@mqdms/i18n/server";

import { canAccess, requireAuthContext } from "@/features/auth/session";
import { FmeaDocumentPanel } from "@/features/fmea/components/fmea-document-panel";
import { getFmeaIndexData, requireFmeaAccess } from "@/features/fmea/server";
import { listProcessOptions } from "@/features/master-processes/repository";

type PageProps = {
  searchParams: Promise<{
    type?: string;
    status?: string;
    processId?: string;
    q?: string;
  }>;
};

/**
 * FMEA dizini.
 *
 * FMEA **bağımsız** bir kalite belgesidir: modülün kendi giriş noktası
 * burasıdır. Belge oluşturmak için bir process revision'a gitmek gerekmez.
 */
export default async function FmeaIndexPage({ searchParams }: PageProps) {
  const context = await requireAuthContext();

  await requireFmeaAccess("read");

  const params = await searchParams;

  const [data, canCreate, processes] = await Promise.all([
    getFmeaIndexData(context.organizationId, {
      fmeaType: params.type as "PFMEA" | "DFMEA" | "SFMEA" | undefined,
      status: params.status as "DRAFT" | "IN_REVIEW" | "APPROVED" | "RELEASED" | undefined,
      processId: params.processId,
      query: params.q,
    }),
    canAccess(context, "fmea", "create"),
    listProcessOptions(context.organizationId),
  ]);

  const t = await getTranslations();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("fmea.title")}</h1>

        <p className="mt-1 text-sm text-muted-foreground">{t("fmea.description")}</p>
      </div>

      <FmeaDocumentPanel
        canCreate={canCreate}
        detailHrefBase="/fmea"
        processes={processes.map((process) => ({
          id: process.id,
          code: process.code,
          name: process.name,
        }))}
        documents={data.documents.map((document) => ({
          id: document.id,
          code: document.code,
          name: document.name,
          fmeaType: document.fmeaType,
          status: document.status,
          evaluationMethod: document.evaluationMethod,
        }))}
      />
    </div>
  );
}
