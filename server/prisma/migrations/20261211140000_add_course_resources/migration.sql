-- AlterTable
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "resources" JSONB NOT NULL DEFAULT '[]'::jsonb;
