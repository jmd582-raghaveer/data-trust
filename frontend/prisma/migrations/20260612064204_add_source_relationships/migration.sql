-- CreateTable
CREATE TABLE "SourceRelationship" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "leftSourceId" TEXT NOT NULL,
    "leftTable" TEXT NOT NULL,
    "leftColumn" TEXT NOT NULL,
    "rightSourceId" TEXT NOT NULL,
    "rightTable" TEXT NOT NULL,
    "rightColumn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourceRelationship_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "SourceRelationship" ADD CONSTRAINT "SourceRelationship_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceRelationship" ADD CONSTRAINT "SourceRelationship_leftSourceId_fkey" FOREIGN KEY ("leftSourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceRelationship" ADD CONSTRAINT "SourceRelationship_rightSourceId_fkey" FOREIGN KEY ("rightSourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;
