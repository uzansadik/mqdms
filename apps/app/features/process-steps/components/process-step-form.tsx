"use client";

import { useI18n } from "@mqdms/i18n";
import { Button } from "@mqdms/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@mqdms/ui/components/field";
import { Input } from "@mqdms/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@mqdms/ui/components/native-select";
import { Textarea } from "@mqdms/ui/components/textarea";
import { useState } from "react";
import { toast } from "sonner";

import { createProcessStepAction } from "../actions";
import { normalizeOperationNumber } from "../schema";

/** Seçim listesi öğesi. */
export type ProcessStepOption = {
  id: string;
  code: string;
  name: string;
};

/** Proses adımı formu. */
export type ProcessStepFormProps = {
  /** Seçilebilecek ana prosesler. */
  processes: ProcessStepOption[];
  /** Seçilebilecek proses varyantları; opsiyonel. */
  variants?: ProcessStepOption[];
  /** Düzenleme modunda adım. */
  step?: {
    id: string;
    processId: string;
    processVariantId: string | null;
    operationNumber: string;
    name: string;
    description: string | null;
    status: "ACTIVE" | "INACTIVE";
  };
  /** Kaydedildiğinde çağrılır; oluşturulan adımın id'si ve temel alanları verilir. */
  onSaved?: (stepId: string, step: { operationNumber: string; name: string }) => void;
  /** İptal düğmesi gösterilsin mi? */
  showCancel?: boolean;
  onCancel?: () => void;
};

/**
 * Proses adımı formu.
 *
 * Operasyon numarası yazılırken normalleştirilir: `10`, `op 10` veya `OP10`
 * girdileri `OP10` olarak saklanır.
 */
export function ProcessStepForm({
  processes,
  variants = [],
  step,
  onSaved,
  showCancel,
  onCancel,
}: ProcessStepFormProps) {
  const { t } = useI18n();

  const [processId, setProcessId] = useState(step?.processId ?? "");
  const [processVariantId, setProcessVariantId] = useState(step?.processVariantId ?? "");
  const [operationNumber, setOperationNumber] = useState(step?.operationNumber ?? "");
  const [name, setName] = useState(step?.name ?? "");
  const [description, setDescription] = useState(step?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function submit() {
    setIsPending(true);
    setError(null);

    const result = await createProcessStepAction({
      processId,
      processVariantId,
      operationNumber,
      name,
      description,
      status: "ACTIVE",
    });

    setIsPending(false);

    if (!result.success) {
      setError(result.error);

      return;
    }

    toast.success(t("common.save"));
    onSaved?.(result.stepId, { operationNumber, name });
  }

  return (
    <div className="space-y-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="step-process">{t("processSteps.form.process.label")}</FieldLabel>

          <NativeSelect
            id="step-process"
            onChange={(event) => setProcessId(event.target.value)}
            value={processId}
          >
            <NativeSelectOption value="">-</NativeSelectOption>

            {processes.map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.code} — {option.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>

        {variants.length > 0 ? (
          <Field>
            <FieldLabel htmlFor="step-variant">{t("processSteps.form.variant.label")}</FieldLabel>

            <NativeSelect
              id="step-variant"
              onChange={(event) => setProcessVariantId(event.target.value)}
              value={processVariantId}
            >
              <NativeSelectOption value="">-</NativeSelectOption>

              {variants.map((option) => (
                <NativeSelectOption key={option.id} value={option.id}>
                  {option.code} — {option.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="step-operation">
              {t("processSteps.form.operationNumber.label")}
            </FieldLabel>

            <Input
              id="step-operation"
              onBlur={(event) => {
                const normalized = normalizeOperationNumber(event.target.value);

                setOperationNumber(normalized);
              }}
              onChange={(event) => setOperationNumber(event.target.value)}
              placeholder={t("processSteps.form.operationNumber.placeholder")}
              value={operationNumber}
            />

            <p className="text-xs text-muted-foreground">
              {t("processSteps.form.operationNumber.hint")}
            </p>
          </Field>

          <Field>
            <FieldLabel htmlFor="step-name">{t("processSteps.form.name.label")}</FieldLabel>

            <Input id="step-name" onChange={(event) => setName(event.target.value)} value={name} />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="step-description">
            {t("processSteps.form.description.label")}
          </FieldLabel>

          <Textarea
            id="step-description"
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            value={description}
          />
        </Field>

        {error ? <FieldError errors={[{ message: error }]} /> : null}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        {showCancel ? (
          <Button onClick={onCancel} type="button" variant="outline">
            {t("common.cancel")}
          </Button>
        ) : null}

        <Button disabled={isPending} onClick={() => void submit()} type="button">
          {t("common.save")}
        </Button>
      </div>
    </div>
  );
}
