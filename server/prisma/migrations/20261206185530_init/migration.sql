-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(36) NOT NULL,
    `fullName` VARCHAR(100) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `role` ENUM('admin', 'voter') NOT NULL DEFAULT 'voter',
    `accountStatus` ENUM('active', 'suspended', 'pending') NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_role_accountStatus_idx`(`role`, `accountStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `elections` (
    `id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `description` TEXT NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `status` ENUM('draft', 'scheduled', 'active', 'completed', 'cancelled') NOT NULL DEFAULT 'draft',
    `createdBy` VARCHAR(36) NOT NULL,
    `resultsPublished` BOOLEAN NOT NULL DEFAULT false,
    `resultsPublishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `elections_status_startDate_idx`(`status`, `startDate`),
    INDEX `elections_createdBy_idx`(`createdBy`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `candidates` (
    `id` VARCHAR(36) NOT NULL,
    `electionId` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `partyOrAffiliation` VARCHAR(100) NOT NULL DEFAULT 'Independent',
    `profileImage` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `candidates_electionId_name_idx`(`electionId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voter_eligibilities` (
    `id` VARCHAR(36) NOT NULL,
    `electionId` VARCHAR(36) NOT NULL,
    `voterId` VARCHAR(36) NOT NULL,
    `eligibilityStatus` ENUM('pending', 'eligible', 'ineligible', 'revoked') NOT NULL DEFAULT 'eligible',
    `verifiedAt` DATETIME(3) NULL,

    INDEX `voter_eligibilities_voterId_eligibilityStatus_idx`(`voterId`, `eligibilityStatus`),
    UNIQUE INDEX `voter_eligibilities_electionId_voterId_key`(`electionId`, `voterId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voter_participations` (
    `id` VARCHAR(36) NOT NULL,
    `electionId` VARCHAR(36) NOT NULL,
    `voterId` VARCHAR(36) NOT NULL,
    `hasVoted` BOOLEAN NOT NULL DEFAULT false,
    `submittedAt` DATETIME(3) NULL,

    UNIQUE INDEX `voter_participations_electionId_voterId_key`(`electionId`, `voterId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ballots` (
    `id` VARCHAR(36) NOT NULL,
    `electionId` VARCHAR(36) NOT NULL,
    `candidateId` VARCHAR(36) NOT NULL,
    `sequenceNumber` INTEGER NOT NULL,
    `previousHash` VARCHAR(64) NOT NULL,
    `recordHash` VARCHAR(64) NOT NULL,
    `hashVersion` VARCHAR(32) NOT NULL DEFAULT 'SHA256-v1',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ballots_electionId_recordHash_idx`(`electionId`, `recordHash`),
    UNIQUE INDEX `ballots_electionId_sequenceNumber_key`(`electionId`, `sequenceNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `election_counters` (
    `id` VARCHAR(36) NOT NULL,
    `electionId` VARCHAR(36) NOT NULL,
    `lastSequence` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `election_counters_electionId_key`(`electionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `integrity_checkpoints` (
    `id` VARCHAR(36) NOT NULL,
    `electionId` VARCHAR(36) NOT NULL,
    `lastSequenceNumber` INTEGER NOT NULL,
    `latestRecordHash` VARCHAR(64) NOT NULL,
    `hashVersion` VARCHAR(32) NOT NULL DEFAULT 'SHA256-v1',
    `checkpointSource` ENUM('system', 'admin', 'cpp-verifier') NOT NULL DEFAULT 'system',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `integrity_checkpoints_electionId_lastSequenceNumber_idx`(`electionId`, `lastSequenceNumber`),
    INDEX `integrity_checkpoints_electionId_createdAt_idx`(`electionId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(36) NOT NULL,
    `actorId` VARCHAR(36) NULL,
    `eventType` ENUM('auth', 'admin', 'voting', 'integrity', 'system') NOT NULL DEFAULT 'system',
    `action` VARCHAR(100) NOT NULL,
    `entityType` VARCHAR(50) NOT NULL,
    `entityId` VARCHAR(36) NULL,
    `status` ENUM('success', 'failure') NOT NULL DEFAULT 'success',
    `details` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entityType_entityId_createdAt_idx`(`entityType`, `entityId`, `createdAt`),
    INDEX `audit_logs_actorId_createdAt_idx`(`actorId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `elections` ADD CONSTRAINT `elections_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `candidates` ADD CONSTRAINT `candidates_electionId_fkey` FOREIGN KEY (`electionId`) REFERENCES `elections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voter_eligibilities` ADD CONSTRAINT `voter_eligibilities_electionId_fkey` FOREIGN KEY (`electionId`) REFERENCES `elections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voter_eligibilities` ADD CONSTRAINT `voter_eligibilities_voterId_fkey` FOREIGN KEY (`voterId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voter_participations` ADD CONSTRAINT `voter_participations_electionId_fkey` FOREIGN KEY (`electionId`) REFERENCES `elections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `voter_participations` ADD CONSTRAINT `voter_participations_voterId_fkey` FOREIGN KEY (`voterId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ballots` ADD CONSTRAINT `ballots_electionId_fkey` FOREIGN KEY (`electionId`) REFERENCES `elections`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ballots` ADD CONSTRAINT `ballots_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `candidates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `election_counters` ADD CONSTRAINT `election_counters_electionId_fkey` FOREIGN KEY (`electionId`) REFERENCES `elections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `integrity_checkpoints` ADD CONSTRAINT `integrity_checkpoints_electionId_fkey` FOREIGN KEY (`electionId`) REFERENCES `elections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
