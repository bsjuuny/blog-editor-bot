-- CreateEnum
CREATE TYPE "Category" AS ENUM ('ECONOMY', 'SHOPPING');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('NEWS', 'IPO', 'STOCK', 'FX', 'PRODUCT', 'TREND', 'RSS', 'API', 'MANUAL');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('NAVER', 'TISTORY');

-- CreateEnum
CREATE TYPE "RecommendationType" AS ENUM ('VIEW_COUNT', 'MARKET_CORE', 'EVERGREEN', 'IPO', 'SHOPPING');

-- CreateEnum
CREATE TYPE "DraftStatus" AS ENUM ('DRAFT', 'SENT', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('SUCCESS', 'FAILURE', 'RUNNING');

-- CreateTable
CREATE TABLE "SourceItem" (
    "id" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "sourceType" "SourceType" NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publisher" TEXT,
    "publishedAt" TIMESTAMP(3),
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "summary" TEXT,
    "keywords" TEXT[],
    "relatedTickers" TEXT[],
    "relatedProducts" TEXT[],
    "rawMeta" JSONB,
    "importanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "blogFitScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IssueCluster" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" "Category" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IssueCluster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IssueClusterItem" (
    "id" TEXT NOT NULL,
    "clusterId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,

    CONSTRAINT "IssueClusterItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidate" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "label" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "purpose" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "angle" TEXT,
    "summaryLines" TEXT[],
    "clickReason" TEXT,
    "keywords" TEXT[],
    "recommended" BOOLEAN NOT NULL DEFAULT false,
    "recommendationType" "RecommendationType",
    "clusterId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Draft" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "hashtags" TEXT[],
    "disclaimer" TEXT,
    "platform" "Platform" NOT NULL,
    "status" "DraftStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Draft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelegramChat" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "username" TEXT,
    "firstName" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TelegramChat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RunLog" (
    "id" TEXT NOT NULL,
    "jobName" TEXT NOT NULL,
    "status" "RunStatus" NOT NULL,
    "message" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "RunLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SourceItem_url_key" ON "SourceItem"("url");

-- CreateIndex
CREATE INDEX "SourceItem_category_idx" ON "SourceItem"("category");

-- CreateIndex
CREATE INDEX "SourceItem_collectedAt_idx" ON "SourceItem"("collectedAt");

-- CreateIndex
CREATE INDEX "SourceItem_sourceType_idx" ON "SourceItem"("sourceType");

-- CreateIndex
CREATE UNIQUE INDEX "IssueClusterItem_clusterId_sourceId_key" ON "IssueClusterItem"("clusterId", "sourceId");

-- CreateIndex
CREATE INDEX "Candidate_date_idx" ON "Candidate"("date");

-- CreateIndex
CREATE INDEX "Candidate_platform_idx" ON "Candidate"("platform");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramChat_chatId_key" ON "TelegramChat"("chatId");

-- CreateIndex
CREATE INDEX "RunLog_jobName_idx" ON "RunLog"("jobName");

-- CreateIndex
CREATE INDEX "RunLog_startedAt_idx" ON "RunLog"("startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Setting_key_key" ON "Setting"("key");

-- AddForeignKey
ALTER TABLE "IssueClusterItem" ADD CONSTRAINT "IssueClusterItem_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "IssueCluster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IssueClusterItem" ADD CONSTRAINT "IssueClusterItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "SourceItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candidate" ADD CONSTRAINT "Candidate_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "IssueCluster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Draft" ADD CONSTRAINT "Draft_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
