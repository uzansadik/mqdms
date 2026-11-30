import {
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { organization, user } from "../initial/auth";
import { recordStatus } from "../inventory/enums";
import { process } from "./process";
import { processVariant } from "./process-variant";
import { processVariantRevision } from "./process-variant-revision";

/**
 * Process Step.
 *
 * Prose adımı: `OP10`, `OP20` … numaralandırılmış operasyon. AIAG–VDA PFMEA
 * yapı analizinde "system"in altındaki elemanlar bu adımlardır.
 *
 * Adım bir **master process**'e aittir; belirli bir varyantın uygulamasını
 * analiz ediyorsa `processVariantId` ile o varyanta bağlanır. Aynı operasyon
 * numarası farklı varyantlarda kullanılabilir ("OP10 – GKK Metal",
 * "OP10 – GKK Kimyasal"); bu yüzden numara tek başına kimlik değildir —
 * gerçek kimlik stabil UUID'dir.
 *
 * Proje kapsamı bilinçli olarak dışarıdadır: adım organizasyon seviyesinde
 * yaşar ve birden çok FMEA ile paylaşılabilir.
 */
export const processStep = pgTable(
  "process_step",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),

    /** Adımın ait olduğu ana proses. */
    processId: uuid("process_id").notNull(),

    /** Adımın uyguladığı proses varyantı; opsiyonel. */
    processVariantId: uuid("process_variant_id"),

    /** Adımın türetildiği varyant revision'ı; opsiyonel (izlenebilirlik). */
    sourceVariantRevisionId: uuid("source_variant_revision_id"),

    /** Operasyon numarası (ör. `OP10`). */
    operationNumber: text("operation_number").notNull(),

    /** Adım adı. */
    name: text("name").notNull(),

    description: text("description"),

    /** Varyantlar boyunca stabil teknik kimlik. */
    logicalId: text("logical_id").notNull(),

    /** Doğrudan türetildiği kaynak kaydın id'si. */
    derivedFromId: uuid("derived_from_id"),

    status: recordStatus("status").notNull().default("ACTIVE"),

    sortOrder: integer("sort_order").notNull().default(0),

    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),

    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    // Composite foreign key hedefi.
    unique("process_step_organization_id_id_unique").on(table.organizationId, table.id),

    // Stabil teknik kimlik organizasyon içinde tekildir.
    unique("process_step_organization_id_logical_id_unique").on(
      table.organizationId,
      table.logicalId,
    ),

    /*
     * Aynı operasyon numarası farklı varyantlarda kullanılabilir. Varyant
     * NULL iken Postgres NULL'ları ayrı saydığı için çakışma oluşmaz.
     */
    uniqueIndex("process_step_process_variant_operation_number_uidx").on(
      table.organizationId,
      table.processId,
      table.processVariantId,
      table.operationNumber,
    ),

    foreignKey({
      columns: [table.organizationId, table.processId],
      foreignColumns: [process.organizationId, process.id],
      name: "process_step_process_org_fk",
    }).onDelete("cascade"),

    foreignKey({
      columns: [table.organizationId, table.processVariantId],
      foreignColumns: [processVariant.organizationId, processVariant.id],
      name: "process_step_process_variant_org_fk",
    }).onDelete("no action"),

    foreignKey({
      columns: [table.organizationId, table.sourceVariantRevisionId],
      foreignColumns: [processVariantRevision.organizationId, processVariantRevision.id],
      name: "process_step_source_revision_org_fk",
    }).onDelete("no action"),

    foreignKey({
      columns: [table.organizationId, table.derivedFromId],
      foreignColumns: [table.organizationId, table.id],
      name: "process_step_derived_from_org_fk",
    }).onDelete("no action"),

    index("process_step_organization_id_idx").on(table.organizationId),
    index("process_step_process_id_idx").on(table.processId),
    index("process_step_process_variant_id_idx").on(table.processVariantId),
    index("process_step_status_idx").on(table.status),
    index("process_step_archived_at_idx").on(table.archivedAt),
  ],
);

/*
 * Process Step'in ters yönlü ilişkileri `mes/relations.ts` içinde tanımlıdır.
 */
