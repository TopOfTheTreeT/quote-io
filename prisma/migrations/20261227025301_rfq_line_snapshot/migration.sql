-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RfqLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rfqId" TEXT NOT NULL,
    "bomLineId" TEXT,
    "included" BOOLEAN NOT NULL DEFAULT true,
    "sectionPath" TEXT NOT NULL DEFAULT '',
    "tag" TEXT,
    "manufacturer" TEXT NOT NULL DEFAULT '',
    "mpn" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "quantity" REAL NOT NULL DEFAULT 1,
    "uom" TEXT NOT NULL DEFAULT 'ea',
    "catalogId" TEXT,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "unitPrice" REAL,
    "leadTimeDays" INTEGER,
    "notes" TEXT,
    "approvalStatus" TEXT,
    CONSTRAINT "RfqLine_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "Rfq" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RfqLine_bomLineId_fkey" FOREIGN KEY ("bomLineId") REFERENCES "BomLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_RfqLine" ("bomLineId", "id", "included", "rfqId") SELECT "bomLineId", "id", "included", "rfqId" FROM "RfqLine";
DROP TABLE "RfqLine";
ALTER TABLE "new_RfqLine" RENAME TO "RfqLine";
CREATE UNIQUE INDEX "RfqLine_rfqId_bomLineId_key" ON "RfqLine"("rfqId", "bomLineId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
