CREATE TABLE "process_step" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"process_id" uuid NOT NULL,
	"process_variant_id" uuid,
	"source_variant_revision_id" uuid,
	"operation_number" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"logical_id" text NOT NULL,
	"derived_from_id" uuid,
	"status" "record_status" DEFAULT 'ACTIVE' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "process_step_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "process_step_organization_id_logical_id_unique" UNIQUE("organization_id","logical_id")
);
--> statement-breakpoint
ALTER TABLE "fmea_document" DROP CONSTRAINT "fmea_document_revision_id_fmea_type_unique";--> statement-breakpoint
ALTER TABLE "fmea_structure_element" DROP CONSTRAINT "fmea_structure_element_single_source_check";--> statement-breakpoint
ALTER TABLE "fmea_document" DROP CONSTRAINT "fmea_document_revision_org_fk";
--> statement-breakpoint
DROP INDEX "fmea_document_revision_id_idx";--> statement-breakpoint
ALTER TABLE "fmea_structure_element" ADD COLUMN "process_step_id" uuid;--> statement-breakpoint
ALTER TABLE "process_step" ADD CONSTRAINT "process_step_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step" ADD CONSTRAINT "process_step_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step" ADD CONSTRAINT "process_step_process_org_fk" FOREIGN KEY ("organization_id","process_id") REFERENCES "public"."process"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step" ADD CONSTRAINT "process_step_process_variant_org_fk" FOREIGN KEY ("organization_id","process_variant_id") REFERENCES "public"."process_variant"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step" ADD CONSTRAINT "process_step_source_revision_org_fk" FOREIGN KEY ("organization_id","source_variant_revision_id") REFERENCES "public"."process_variant_revision"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step" ADD CONSTRAINT "process_step_derived_from_org_fk" FOREIGN KEY ("organization_id","derived_from_id") REFERENCES "public"."process_step"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "process_step_process_variant_operation_number_uidx" ON "process_step" USING btree ("organization_id","process_id","process_variant_id","operation_number");--> statement-breakpoint
CREATE INDEX "process_step_organization_id_idx" ON "process_step" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "process_step_process_id_idx" ON "process_step" USING btree ("process_id");--> statement-breakpoint
CREATE INDEX "process_step_process_variant_id_idx" ON "process_step" USING btree ("process_variant_id");--> statement-breakpoint
CREATE INDEX "process_step_status_idx" ON "process_step" USING btree ("status");--> statement-breakpoint
CREATE INDEX "process_step_archived_at_idx" ON "process_step" USING btree ("archived_at");--> statement-breakpoint
ALTER TABLE "fmea_structure_element" ADD CONSTRAINT "fmea_structure_element_process_step_org_fk" FOREIGN KEY ("organization_id","process_step_id") REFERENCES "public"."process_step"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fmea_structure_element_process_step_id_idx" ON "fmea_structure_element" USING btree ("process_step_id");--> statement-breakpoint
ALTER TABLE "fmea_document" DROP COLUMN "process_variant_revision_id";--> statement-breakpoint
ALTER TABLE "fmea_structure_element" ADD CONSTRAINT "fmea_structure_element_single_source_check" CHECK ((("fmea_structure_element"."process_step_id" IS NOT NULL)::int + ("fmea_structure_element"."flow_node_id" IS NOT NULL)::int + ("fmea_structure_element"."item_id" IS NOT NULL)::int + ("fmea_structure_element"."process_work_element_id" IS NOT NULL)::int) <= 1);