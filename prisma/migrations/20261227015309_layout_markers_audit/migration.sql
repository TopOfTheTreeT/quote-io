-- CreateTable
CREATE TABLE "LayoutRevision" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "filename" TEXT NOT NULL,
    "originalPath" TEXT NOT NULL,
    "glbPath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "units" TEXT,
    "error" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "uploadedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LayoutRevision_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LayoutRevision_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SectionMarker" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "layoutRevisionId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "x" REAL NOT NULL,
    "y" REAL NOT NULL,
    "z" REAL NOT NULL,
    "normalX" REAL,
    "normalY" REAL,
    "normalZ" REAL,
    "placedById" TEXT NOT NULL,
    "placedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SectionMarker_layoutRevisionId_fkey" FOREIGN KEY ("layoutRevisionId") REFERENCES "LayoutRevision" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SectionMarker_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SectionMarker_placedById_fkey" FOREIGN KEY ("placedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "detail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "LayoutRevision_projectId_isActive_idx" ON "LayoutRevision"("projectId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "LayoutRevision_projectId_revision_key" ON "LayoutRevision"("projectId", "revision");

-- CreateIndex
CREATE INDEX "SectionMarker_layoutRevisionId_idx" ON "SectionMarker"("layoutRevisionId");

-- CreateIndex
CREATE INDEX "SectionMarker_sectionId_idx" ON "SectionMarker"("sectionId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
