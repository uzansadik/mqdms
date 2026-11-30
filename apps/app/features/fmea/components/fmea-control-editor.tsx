"use client";

import { useI18n } from "@mqdms/i18n";
import { Button } from "@mqdms/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mqdms/ui/components/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@mqdms/ui/components/field";
import { NativeSelect, NativeSelectOption } from "@mqdms/ui/components/native-select";
import { Textarea } from "@mqdms/ui/components/textarea";
import { useState } from "react";
import { toast } from "sonner";

import { saveControlAction, updateFailureCauseAction } from "../actions";
import type { FailureTreeRow } from "../failure-tree";
import { type ControlEffectiveness, suggestDetection, suggestOccurrence } from "../rating";

/** Mevcut kontrol. */
export type FmeaControlValue = {
  description: string;
  effectiveness: ControlEffectiveness;
};

type FmeaControlEditorProps = {
  documentId: string;
  /** Üzerinde çalışılan hata nedeni satırı. */
  row: FailureTreeRow;
  /** Mevcut önleme kontrolü. */
  prevention: FmeaControlValue | null;
  /** Mevcut algılama kontrolü. */
  detection: FmeaControlValue | null;
  onDone: () => void;
};

const EFFECTIVENESS_VALUES: readonly ControlEffectiveness[] = [
  "VERY_GOOD",
  "GOOD",
  "MODERATE",
  "POOR",
  "VERY_POOR",
];

/**
 * Önleme ve algılama kontrolü düzenleyici.
 *
 * AIAG–VDA'da **O değeri önleme kontrolünden**, **D değeri algılama
 * kontrolünden** türetilir. Bu ekranda kontrolün etkinlik derecesi seçildiğinde
 * O ve D otomatik olarak güncellenir; kullanıcı isterse elle de düzeltebilir.
 */
export function FmeaControlEditor({
  documentId,
  row,
  prevention,
  detection,
  onDone,
}: FmeaControlEditorProps) {
  const { t } = useI18n();

  const [preventionDescription, setPreventionDescription] = useState(prevention?.description ?? "");
  const [preventionEffectiveness, setPreventionEffectiveness] = useState<ControlEffectiveness>(
    prevention?.effectiveness ?? "MODERATE",
  );

  const [detectionDescription, setDetectionDescription] = useState(detection?.description ?? "");
  const [detectionEffectiveness, setDetectionEffectiveness] = useState<ControlEffectiveness>(
    detection?.effectiveness ?? "MODERATE",
  );

  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function save() {
    setIsPending(true);
    setError(null);

    /*
     * Önleme kontrolü kaydedilir ve oluşma (O) değeri kontrolün etkinliğinden
     * türetilir.
     */
    if (preventionDescription.trim()) {
      const preventionResult = await saveControlAction(documentId, {
        failureCauseId: row.id,
        controlType: "PREVENTION",
        description: preventionDescription,
        effectiveness: preventionEffectiveness,
        processFunctionId: "",
      });

      if (!preventionResult.success) {
        setIsPending(false);
        setError(preventionResult.error);

        return;
      }
    }

    /*
     * Algılama kontrolü kaydedilir ve algılama (D) değeri kontrolün
     * etkinliğinden türetilir.
     */
    if (detectionDescription.trim()) {
      const detectionResult = await saveControlAction(documentId, {
        failureCauseId: row.id,
        controlType: "DETECTION",
        description: detectionDescription,
        effectiveness: detectionEffectiveness,
        processFunctionId: "",
      });

      if (!detectionResult.success) {
        setIsPending(false);
        setError(detectionResult.error);

        return;
      }
    }

    /*
     * Nedenin O ve D değerleri kontrol etkinliklerinden güncellenir.
     */
    const causeResult = await updateFailureCauseAction(row.id, {
      failureModeId: row.parentId ?? "",
      cause: row.cause ?? "",
      causeCategory: row.causeCategory ?? "OTHER",
      processWorkElementId: "",
      processFunctionId: "",
      occurrence: suggestOccurrence(preventionEffectiveness),
      detection: suggestDetection(detectionEffectiveness),
    });

    setIsPending(false);

    if (!causeResult.success) {
      setError(causeResult.error);

      return;
    }

    toast.success(t("common.save"));
    onDone();
  }

  return (
    <Dialog open>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("fmea.controls.title")}</DialogTitle>

          <DialogDescription>{row.mode ?? ""}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="control-prevention">
                {t("fmea.controls.type.PREVENTION")}
              </FieldLabel>

              <Textarea
                id="control-prevention"
                onChange={(event) => setPreventionDescription(event.target.value)}
                rows={2}
                value={preventionDescription}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="control-prevention-effectiveness">
                {t("fmea.controls.columns.effectiveness")}
              </FieldLabel>

              <NativeSelect
                id="control-prevention-effectiveness"
                onChange={(event) =>
                  setPreventionEffectiveness(event.target.value as ControlEffectiveness)
                }
                value={preventionEffectiveness}
              >
                {EFFECTIVENESS_VALUES.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {t(`fmea.effectiveness.${value}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              <p className="text-xs text-muted-foreground">
                {t("fmea.controls.autoHint", {
                  value: suggestOccurrence(preventionEffectiveness),
                })}
              </p>
            </Field>
          </FieldGroup>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="control-detection">
                {t("fmea.controls.type.DETECTION")}
              </FieldLabel>

              <Textarea
                id="control-detection"
                onChange={(event) => setDetectionDescription(event.target.value)}
                rows={2}
                value={detectionDescription}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="control-detection-effectiveness">
                {t("fmea.controls.columns.effectiveness")}
              </FieldLabel>

              <NativeSelect
                id="control-detection-effectiveness"
                onChange={(event) =>
                  setDetectionEffectiveness(event.target.value as ControlEffectiveness)
                }
                value={detectionEffectiveness}
              >
                {EFFECTIVENESS_VALUES.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {t(`fmea.effectiveness.${value}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              <p className="text-xs text-muted-foreground">
                {t("fmea.controls.autoHint", {
                  value: suggestDetection(detectionEffectiveness),
                })}
              </p>
            </Field>
          </FieldGroup>

          {error ? <FieldError errors={[{ message: error }]} /> : null}
        </div>

        <DialogFooter>
          <Button disabled={isPending} onClick={() => void save()}>
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
