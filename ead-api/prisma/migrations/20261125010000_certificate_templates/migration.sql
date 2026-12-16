-- AlterTable
ALTER TABLE `certificates` ADD COLUMN `issued_at` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `certificate_templates` (
    `course_id` INTEGER UNSIGNED NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `title` VARCHAR(80) NOT NULL,
    `intro` VARCHAR(160) NOT NULL,
    `body` VARCHAR(500) NOT NULL,
    `color` CHAR(7) NOT NULL,
    `sign1_name` VARCHAR(80) NULL,
    `sign1_role` VARCHAR(80) NULL,
    `sign2_name` VARCHAR(80) NULL,
    `sign2_role` VARCHAR(80) NULL,
    `background_file` VARCHAR(60) NULL,
    `logo_file` VARCHAR(60) NULL,
    `sign1_file` VARCHAR(60) NULL,
    `sign2_file` VARCHAR(60) NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`course_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `certificate_templates` ADD CONSTRAINT `certificate_templates_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
