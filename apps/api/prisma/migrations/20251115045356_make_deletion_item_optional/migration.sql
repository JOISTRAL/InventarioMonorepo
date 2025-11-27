-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DeletionRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemId" TEXT,
    "requestedBy" TEXT NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedBy" TEXT,
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeletionRequest_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DeletionRequest" ("createdAt", "decidedAt", "decidedBy", "id", "itemId", "reason", "requestedBy", "status") SELECT "createdAt", "decidedAt", "decidedBy", "id", "itemId", "reason", "requestedBy", "status" FROM "DeletionRequest";
DROP TABLE "DeletionRequest";
ALTER TABLE "new_DeletionRequest" RENAME TO "DeletionRequest";
CREATE INDEX "DeletionRequest_status_createdAt_idx" ON "DeletionRequest"("status", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
