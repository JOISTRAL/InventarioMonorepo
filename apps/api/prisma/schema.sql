-- =========================================
-- ==============  Enums  ==================
-- =========================================

-- Role
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'Role') THEN
    CREATE TYPE "Role" AS ENUM ('ADMIN', 'OPERADOR');
  END IF;
END $$;

-- MoveType (asegurar valores)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MoveType') THEN
    CREATE TYPE "MoveType" AS ENUM ('IN', 'OUT', 'ADJUST', 'DELETE_ITEM');
  ELSE
    -- añadir valores faltantes sin fallar
    BEGIN
      ALTER TYPE "MoveType" ADD VALUE IF NOT EXISTS 'DELETE_ITEM';
    EXCEPTION WHEN duplicate_object THEN
      -- ignorar si ya existe
      NULL;
    END;
  END IF;
END $$;

-- DeletionStatus
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DeletionStatus') THEN
    CREATE TYPE "DeletionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
  END IF;
END $$;

-- =========================================
-- ==============  Tables  =================
-- =========================================

-- Users (igual que antes para compatibilidad)
CREATE TABLE IF NOT EXISTS "User" (
  "id"         TEXT PRIMARY KEY,
  "username"   TEXT NOT NULL UNIQUE,
  "hash"       TEXT NOT NULL,
  "role"       "Role" NOT NULL,
  "active"     BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Locations (solo admin puede gestionarlas en app)
CREATE TABLE IF NOT EXISTS "Location" (
  "id"         TEXT PRIMARY KEY,
  "name"       TEXT NOT NULL UNIQUE,
  "isActive"   BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Items (nuevo: barcode único, location obligatoria, hasStock/inUse)
CREATE TABLE IF NOT EXISTS "Item" (
  "id"          TEXT PRIMARY KEY,
  "name"        TEXT NOT NULL,
  "barcode"     TEXT NOT NULL UNIQUE,
  "hasStock"    BOOLEAN NOT NULL DEFAULT FALSE,
  "quantity"    INTEGER NOT NULL DEFAULT 1, -- si hasStock=false la lógica mantiene 1
  "inUse"       BOOLEAN,                    -- solo se usa cuando hasStock=false
  "locationId"  TEXT NOT NULL,
  "createdById" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Item_locationId_fkey"
    FOREIGN KEY ("locationId") REFERENCES "Location" ("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Movements (ahora permite snapshot y deja historial si se borra el Item)
CREATE TABLE IF NOT EXISTS "Movement" (
  "id"          TEXT PRIMARY KEY,
  "itemId"      TEXT,
  "itemName"    TEXT,        -- snapshot opcional
  "itemBarcode" TEXT,        -- snapshot opcional
  "type"        "MoveType" NOT NULL,
  "qty"         INTEGER NOT NULL,
  "note"        TEXT,
  "userId"      TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Movement_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "Item" ("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Movement_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User" ("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- DeletionRequests (operador solicita, admin decide)
CREATE TABLE IF NOT EXISTS "DeletionRequest" (
  "id"          TEXT PRIMARY KEY,
  "itemId"      TEXT NOT NULL,
  "requestedBy" TEXT NOT NULL,
  "reason"      TEXT,
  "status"      "DeletionStatus" NOT NULL DEFAULT 'PENDING',
  "decidedBy"   TEXT,
  "decidedAt"   TIMESTAMP(3),
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeletionRequest_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "Item" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

-- AuditLog (igual que antes)
CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id"         TEXT PRIMARY KEY,
  "userId"     TEXT,
  "action"     TEXT NOT NULL,
  "entity"     TEXT NOT NULL,
  "entityId"   TEXT,
  "diff"       JSONB,
  "ip"         TEXT,
  "device"     TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User" ("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- =========================================
-- ==============  Índices  ================
-- =========================================

-- Movements: consultas por item y recientes
CREATE INDEX IF NOT EXISTS "Movement_itemId_createdAt_idx"
  ON "Movement" ("itemId", "createdAt" DESC);

-- Movements: búsquedas por usuario
CREATE INDEX IF NOT EXISTS "Movement_userId_createdAt_idx"
  ON "Movement" ("userId", "createdAt" DESC);

-- AuditLog: por entidad y fecha
CREATE INDEX IF NOT EXISTS "AuditLog_entity_entityId_createdAt_idx"
  ON "AuditLog" ("entity", "entityId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AuditLog_userId_createdAt_idx"
  ON "AuditLog" ("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx"
  ON "AuditLog" ("createdAt" DESC);

-- Items: por ubicación y fecha
CREATE INDEX IF NOT EXISTS "Item_locationId_idx"
  ON "Item" ("locationId");
CREATE INDEX IF NOT EXISTS "Item_createdAt_idx"
  ON "Item" ("createdAt" DESC);

-- DeletionRequest: por estado y fecha
CREATE INDEX IF NOT EXISTS "DeletionRequest_status_createdAt_idx"
  ON "DeletionRequest" ("status", "createdAt" DESC);

-- =========================================
-- ====== Trigger updatedAt (Item/Location)
-- =========================================

DO $t$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'set_updated_at') THEN
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW."updatedAt" = CURRENT_TIMESTAMP;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  END IF;
END $t$;

-- Trigger en Item
DO $t$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_item_updated_at'
  ) THEN
    CREATE TRIGGER trg_item_updated_at
      BEFORE UPDATE ON "Item"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $t$;

-- Trigger en Location
DO $t$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_location_updated_at'
  ) THEN
    CREATE TRIGGER trg_location_updated_at
      BEFORE UPDATE ON "Location"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $t$;

-- =========================================
-- ====== (OPCIONAL) Migración sku→barcode =
-- =========================================
-- Si vienes de un esquema viejo que tenía "Item.sku", ejecuta este bloque una vez:
DO $m$
DECLARE
  has_sku BOOLEAN;
  has_barcode BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Item' AND column_name = 'sku'
  ) INTO has_sku;

  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Item' AND column_name = 'barcode'
  ) INTO has_barcode;

  IF has_sku AND NOT has_barcode THEN
    -- 1) agregar barcode
    EXECUTE 'ALTER TABLE "Item" ADD COLUMN "barcode" TEXT';
    -- 2) copiar valores
    EXECUTE 'UPDATE "Item" SET "barcode" = "sku" WHERE "barcode" IS NULL';
    -- 3) asegurar unicidad
    EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS "Item_barcode_key" ON "Item" ("barcode")';
    -- 4) (opcional) eliminar índice único de sku si existe
    --    No todos los nombres de índice coincidirán; intenta comunes:
    BEGIN EXECUTE 'DROP INDEX IF EXISTS "Item_sku_key"'; EXCEPTION WHEN undefined_object THEN NULL; END;
    BEGIN EXECUTE 'DROP INDEX IF EXISTS "Item_sku_idx"';  EXCEPTION WHEN undefined_object THEN NULL; END;
    -- 5) (opcional) eliminar columna sku
    EXECUTE 'ALTER TABLE "Item" DROP COLUMN "sku"';
  END IF;
END
$m$;
