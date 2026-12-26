CREATE TABLE "private_uploads" (
	"key" varchar PRIMARY KEY NOT NULL,
	"scope" varchar NOT NULL,
	"uploader" varchar,
	"revoked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "private_uploads" ENABLE ROW LEVEL SECURITY;