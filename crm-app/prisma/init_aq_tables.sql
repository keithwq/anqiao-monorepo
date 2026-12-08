-- CreateTable
CREATE TABLE `aq_users` (
    `id` VARCHAR(191) NOT NULL,
    `username` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'SALES',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `aq_users_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_customers` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `normalizedName` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'INTEGRATOR',
    `stage` VARCHAR(191) NOT NULL DEFAULT 'POTENTIAL',
    `source` VARCHAR(191) NOT NULL DEFAULT 'MANUAL',
    `region` VARCHAR(191) NULL,
    `regions` JSON NOT NULL,
    `tags` JSON NOT NULL,
    `notes` TEXT NULL,
    `watchEnabled` BOOLEAN NOT NULL DEFAULT true,
    `scanIntervalDays` INTEGER NOT NULL DEFAULT 3,
    `scanStatus` VARCHAR(191) NOT NULL DEFAULT 'IDLE',
    `lastScannedAt` DATETIME(3) NULL,
    `lastScanMessage` TEXT NULL,
    `hasUnreadAlert` BOOLEAN NOT NULL DEFAULT false,
    `aiBrief` JSON NULL,
    `aiBriefUpdatedAt` DATETIME(3) NULL,
    `ownerId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `aq_customers_normalizedName_key`(`normalizedName`),
    INDEX `aq_customers_role_stage_idx`(`role`, `stage`),
    INDEX `aq_customers_watchEnabled_lastScannedAt_idx`(`watchEnabled`, `lastScannedAt`),
    INDEX `aq_customers_hasUnreadAlert_idx`(`hasUnreadAlert`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_customer_aliases` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `rawName` VARCHAR(191) NOT NULL,
    `normalizedName` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `aq_customer_aliases_normalizedName_key`(`normalizedName`),
    INDEX `aq_customer_aliases_customerId_idx`(`customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_tender_notices` (
    `id` VARCHAR(191) NOT NULL,
    `urlHash` VARCHAR(191) NOT NULL,
    `url` TEXT NOT NULL,
    `title` VARCHAR(500) NOT NULL,
    `noticeType` VARCHAR(191) NOT NULL DEFAULT 'OTHER',
    `sourceId` VARCHAR(191) NULL,
    `sourceName` VARCHAR(191) NULL,
    `region` VARCHAR(191) NULL,
    `publishDate` DATETIME(3) NULL,
    `content` MEDIUMTEXT NULL,
    `attachments` JSON NOT NULL,
    `attachmentText` MEDIUMTEXT NULL,
    `attachStatus` VARCHAR(191) NOT NULL DEFAULT 'NONE',
    `purchaser` VARCHAR(255) NULL,
    `winner` VARCHAR(255) NULL,
    `amount` VARCHAR(120) NULL,
    `amountWan` DOUBLE NULL,
    `matchedKeywords` JSON NOT NULL,
    `matchScore` INTEGER NOT NULL DEFAULT 0,
    `matchStars` INTEGER NOT NULL DEFAULT 1,
    `isNoise` BOOLEAN NOT NULL DEFAULT false,
    `hasContact` BOOLEAN NOT NULL DEFAULT false,
    `aiBrief` JSON NULL,
    `aiBriefStatus` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `salesStatus` VARCHAR(191) NOT NULL DEFAULT 'NEW',
    `salesNotes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `aq_tender_notices_urlHash_key`(`urlHash`),
    INDEX `aq_tender_notices_publishDate_idx`(`publishDate`),
    INDEX `aq_tender_notices_isNoise_matchStars_publishDate_idx`(`isNoise`, `matchStars`, `publishDate`),
    INDEX `aq_tender_notices_noticeType_publishDate_idx`(`noticeType`, `publishDate`),
    INDEX `aq_tender_notices_aiBriefStatus_idx`(`aiBriefStatus`),
    INDEX `aq_tender_notices_salesStatus_idx`(`salesStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_customer_tender_links` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `tenderId` VARCHAR(191) NOT NULL,
    `relationRole` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `aq_customer_tender_links_tenderId_idx`(`tenderId`),
    UNIQUE INDEX `aq_customer_tender_links_customerId_tenderId_relationRole_key`(`customerId`, `tenderId`, `relationRole`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_daily_briefings` (
    `id` VARCHAR(191) NOT NULL,
    `briefDate` VARCHAR(191) NOT NULL,
    `headline` VARCHAR(300) NOT NULL,
    `summaryText` TEXT NOT NULL,
    `stats` JSON NOT NULL,
    `topTenderIds` JSON NOT NULL,
    `customerAlerts` JSON NOT NULL,
    `generatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `aq_daily_briefings_briefDate_key`(`briefDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_contacts` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `tenderId` VARCHAR(191) NULL,
    `type` VARCHAR(191) NOT NULL,
    `value` VARCHAR(255) NOT NULL,
    `name` VARCHAR(120) NULL,
    `roleLabel` VARCHAR(120) NULL,
    `source` VARCHAR(191) NOT NULL DEFAULT 'AUTO',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `aq_contacts_customerId_idx`(`customerId`),
    INDEX `aq_contacts_tenderId_idx`(`tenderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_followup_logs` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `tenderId` VARCHAR(191) NULL,
    `authorId` VARCHAR(191) NULL,
    `channel` VARCHAR(191) NOT NULL DEFAULT 'NOTE',
    `content` TEXT NOT NULL,
    `nextFollowupAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `aq_followup_logs_customerId_createdAt_idx`(`customerId`, `createdAt`),
    INDEX `aq_followup_logs_tenderId_createdAt_idx`(`tenderId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_opportunities` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `tenderId` VARCHAR(191) NULL,
    `ownerId` VARCHAR(191) NULL,
    `title` VARCHAR(300) NOT NULL,
    `stage` VARCHAR(191) NOT NULL DEFAULT 'LEAD',
    `estimatedAmountWan` DOUBLE NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `aq_opportunities_stage_idx`(`stage`),
    INDEX `aq_opportunities_customerId_idx`(`customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_data_sources` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `adapterType` VARCHAR(191) NOT NULL,
    `region` VARCHAR(191) NOT NULL,
    `tier` INTEGER NOT NULL DEFAULT 1,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `config` JSON NOT NULL,
    `lastRunAt` DATETIME(3) NULL,
    `lastStatus` VARCHAR(191) NULL,
    `lastCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `aq_data_sources_code_key`(`code`),
    INDEX `aq_data_sources_enabled_tier_idx`(`enabled`, `tier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_crawl_jobs` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'QUEUED',
    `priority` INTEGER NOT NULL DEFAULT 50,
    `dedupeKey` VARCHAR(180) NULL,
    `payload` JSON NOT NULL,
    `result` JSON NULL,
    `errorText` TEXT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 3,
    `scheduledFor` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `aq_crawl_jobs_status_priority_scheduledFor_idx`(`status`, `priority`, `scheduledFor`),
    INDEX `aq_crawl_jobs_dedupeKey_status_idx`(`dedupeKey`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aq_system_settings` (
    `key` VARCHAR(191) NOT NULL,
    `value` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `aq_customers` ADD CONSTRAINT `aq_customers_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `aq_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_customer_aliases` ADD CONSTRAINT `aq_customer_aliases_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `aq_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_customer_tender_links` ADD CONSTRAINT `aq_customer_tender_links_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `aq_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_customer_tender_links` ADD CONSTRAINT `aq_customer_tender_links_tenderId_fkey` FOREIGN KEY (`tenderId`) REFERENCES `aq_tender_notices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_contacts` ADD CONSTRAINT `aq_contacts_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `aq_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_contacts` ADD CONSTRAINT `aq_contacts_tenderId_fkey` FOREIGN KEY (`tenderId`) REFERENCES `aq_tender_notices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_followup_logs` ADD CONSTRAINT `aq_followup_logs_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `aq_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_followup_logs` ADD CONSTRAINT `aq_followup_logs_tenderId_fkey` FOREIGN KEY (`tenderId`) REFERENCES `aq_tender_notices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_followup_logs` ADD CONSTRAINT `aq_followup_logs_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `aq_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_opportunities` ADD CONSTRAINT `aq_opportunities_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `aq_customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_opportunities` ADD CONSTRAINT `aq_opportunities_tenderId_fkey` FOREIGN KEY (`tenderId`) REFERENCES `aq_tender_notices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `aq_opportunities` ADD CONSTRAINT `aq_opportunities_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `aq_users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
