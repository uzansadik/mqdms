"use client";

import { useI18n } from "@mqdms/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@mqdms/ui/components/alert-dialog";
import { Button } from "@mqdms/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mqdms/ui/components/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@mqdms/ui/components/table";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { archiveProcessStepAction } from "../actions";
import { ProcessStepForm, type ProcessStepOption } from "./process-step-form";

/** Proses adımı satırı. */
export type ProcessStepRow = {
  id: string;
  operationNumber: string;
  name: string;
  description: string | null;
  processVariantId: string | null;
};

type ProcessStepPanelProps = {
  /** Adımların ait olduğu proses. */
  process: ProcessStepOption;
  steps: ProcessStepRow[];
  /** Seçilebilecek proses varyantları; opsiyonel. */
  variants?: ProcessStepOption[];
  /** Düzenleme yetkisi. */
  editable: boolean;
};

/**
 * Proses adımları paneli.
 *
 * Adımlar bir ana prosesin operasyonlarıdır (`OP10`, `OP20` …) ve proses
 * FMEA'sının sistem yapısını oluşturur.
 */
export function ProcessStepPanel({
  process,
  steps,
  variants = [],
  editable,
}: ProcessStepPanelProps) {
  const { t } = useI18n();
  const router = useRouter();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProcessStepRow | null>(null);

  async function remove() {
    if (!pendingDelete) {
      return;
    }

    const result = await archiveProcessStepAction(pendingDelete.id);

    if (!result.success) {
      toast.error(result.error);

      return;
    }

    toast.success(t("common.delete"));
    setPendingDelete(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium">{t("processSteps.title")}</h2>

          <p className="text-sm text-muted-foreground">{t("processSteps.description")}</p>
        </div>

        {editable ? (
          <Button onClick={() => setIsFormOpen(true)}>
            <Plus />

            {t("processSteps.add")}
          </Button>
        ) : null}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("processSteps.columns.operationNumber")}</TableHead>

              <TableHead>{t("processSteps.columns.name")}</TableHead>

              <TableHead>{t("processSteps.columns.variant")}</TableHead>

              {editable ? <TableHead /> : null}
            </TableRow>
          </TableHeader>

          <TableBody>
            {steps.map((step) => (
              <TableRow key={step.id}>
                <TableCell className="font-medium">{step.operationNumber}</TableCell>

                <TableCell>{step.name}</TableCell>

                <TableCell>
                  {step.processVariantId
                    ? (variants.find((variant) => variant.id === step.processVariantId)?.code ??
                      step.processVariantId)
                    : "-"}
                </TableCell>

                {editable ? (
                  <TableCell>
                    <Button
                      aria-label={t("fmea.actions.delete")}
                      onClick={() => setPendingDelete(step)}
                      size="icon"
                      variant="ghost"
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog onOpenChange={setIsFormOpen} open={isFormOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("processSteps.add")}</DialogTitle>

            <DialogDescription>{t("processSteps.description")}</DialogDescription>
          </DialogHeader>

          <ProcessStepForm
            onCancel={() => setIsFormOpen(false)}
            onSaved={() => {
              setIsFormOpen(false);
              router.refresh();
            }}
            processes={[process]}
            variants={variants}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog
        onOpenChange={(open) => !open && setPendingDelete(null)}
        open={Boolean(pendingDelete)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("fmea.actions.delete")}</AlertDialogTitle>

            <AlertDialogDescription>
              {pendingDelete?.operationNumber} — {pendingDelete?.name}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>

            <AlertDialogAction onClick={() => void remove()} variant="destructive">
              {t("fmea.actions.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
