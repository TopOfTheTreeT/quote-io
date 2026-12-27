-- CreateTable
CREATE TABLE "RfqIoPoint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rfqId" TEXT NOT NULL,
    "sectionPath" TEXT NOT NULL DEFAULT '',
    "tag" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "dataType" TEXT,
    "description" TEXT,
    "deviceAssigned" BOOLEAN NOT NULL DEFAULT false,
    "deviceTag" TEXT,
    "deviceMpn" TEXT,
    "channelRef" TEXT,
    "notes" TEXT,
    CONSTRAINT "RfqIoPoint_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "Rfq" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Rfq" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "configurationId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "quoteByDate" DATETIME,
    "scopeNotes" TEXT,
    "incoterms" TEXT,
    "ioMode" TEXT NOT NULL DEFAULT 'NONE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ioSnapshotted" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Rfq_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Rfq_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "Configuration" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rfq_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rfq_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Rfq" ("configurationId", "createdAt", "id", "incoterms", "ioMode", "projectId", "quoteByDate", "requestedById", "scopeNotes", "vendorId") SELECT "configurationId", "createdAt", "id", "incoterms", "ioMode", "projectId", "quoteByDate", "requestedById", "scopeNotes", "vendorId" FROM "Rfq";
DROP TABLE "Rfq";
ALTER TABLE "new_Rfq" RENAME TO "Rfq";
CREATE INDEX "Rfq_projectId_idx" ON "Rfq"("projectId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "RfqIoPoint_rfqId_idx" ON "RfqIoPoint"("rfqId");
