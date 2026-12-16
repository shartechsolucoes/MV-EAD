-- CreateTable
CREATE TABLE `attempt_extras` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `account_id` INTEGER UNSIGNED NOT NULL,
    `lesson_id` INTEGER UNSIGNED NOT NULL,
    `extra` TINYINT UNSIGNED NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `attempt_extras_lesson_id_idx`(`lesson_id`),
    UNIQUE INDEX `attempt_extras_account_id_lesson_id_key`(`account_id`, `lesson_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `attempt_extras` ADD CONSTRAINT `attempt_extras_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `attempt_extras` ADD CONSTRAINT `attempt_extras_lesson_id_fkey` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
