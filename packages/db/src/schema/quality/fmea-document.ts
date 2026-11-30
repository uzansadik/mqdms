import { sql } from "drizzle-orm";
import {
  date,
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
import { process } from "../mes/process";
import { fmeaDocumentStatus, fmeaEvaluationMethod, fmeaType } from "./enums";

/**
 * FMEA Belgesi.
 *
 * AIAG & VDA'nın yedi adımının çıktısını taşıyan ana kayıttır. FMEA
 * **bağımsız** bir kalite belgesidir: kendi yaşam döngüsü, kendi durumu ve
 * kendi sürümü vardır. Process kütüphanesinin bir parçası değildir.
 *
 * Analiz edilen proses **opsiyonel** bir referanstır (`processId`); FMEA
 * hiçbir proses kaydına bağımlı olmadan açılabilir, düzenlenebilir ve
 * yayınlanabilir.
 *
 * `PFMEA` / `DFMEA` / `SFMEA` tipleri aynı şemayı kullanır; yalnızca
 * *yapı analizi kaynağı* tipe göre değişir (bkz. `fmea_structure_element`).
 */
export const fmeaDocument = pgTable(
  "fmea_document",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),

    /** Analiz edilen proses; opsiyonel. */
    processId: uuid("process_id"),

    /** Kısa tanımlayıcı (ör. `PFMEA-GKK-METAL`). */
    code: text("code").notNull(),

    name: text("name").notNull(),

    description: text("description"),

    fmeaType: fmeaType("fmea_type").notNull().default("PFMEA"),

    status: fmeaDocumentStatus("status").notNull().default("DRAFT"),

    /** Kullanılan değerlendirme yöntemi. */
    evaluationMethod: fmeaEvaluationMethod("evaluation_method").notNull().default("BOTH"),

    /** Analiz kapsamı (AIAG–VDA adım 1). */
    scopeDescription: text("scope_description"),

    /** Analizden sorumlu kişi veya ekip. */
    responsibility: text("responsibility"),

    /** Hedef termin. */
    targetDate: date("target_date"),

    /**
     * Optimistic concurrency sürümü.
     *
     * Her içerik kaydında artar; eski bir ekrandan gelen mutation reddedilir.
     */
    version: integer("version").notNull().default(1),

    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    submittedById: text("submitted_by_id").references(() => user.id, { onDelete: "set null" }),

    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedById: text("approved_by_id").references(() => user.id, { onDelete: "set null" }),

    releasedAt: timestamp("released_at", { withTimezone: true }),
    releasedById: text("released_by_id").references(() => user.id, { onDelete: "set null" }),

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
  },
  (table) => [
    // Composite foreign key hedefi.
    unique("fmea_document_organization_id_id_unique").on(table.organizationId, table.id),

    // Aynı organizasyonda aynı belge kodu iki kez kullanılamaz.
    uniqueIndex("fmea_document_organization_id_code_lower_uidx").on(
      table.organizationId,
      sql`lower(${table.code})`,
    ),

    /*
     * Analiz edilen proses referansı **opsiyoneldir**; verildiğinde aynı
     * organizasyonda olmak zorundadır.
     */
    foreignKey({
      columns: [table.organizationId, table.processId],
      foreignColumns: [process.organizationId, process.id],
      name: "fmea_document_process_org_fk",
    }).onDelete("no action"),

    index("fmea_document_organization_id_idx").on(table.organizationId),
    index("fmea_document_process_id_idx").on(table.processId),
    index("fmea_document_fmea_type_idx").on(table.fmeaType),
    index("fmea_document_status_idx").on(table.status),
  ],
);
