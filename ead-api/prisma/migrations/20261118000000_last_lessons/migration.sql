-- CreateTable
CREATE TABLE `last_lessons` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `account_id` INTEGER UNSIGNED NOT NULL,
    `course_id` INTEGER UNSIGNED NOT NULL,
    `lesson_id` INTEGER UNSIGNED NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `last_lessons_course_id_idx`(`course_id`),
    INDEX `last_lessons_lesson_id_idx`(`lesson_id`),
    UNIQUE INDEX `last_lessons_account_id_course_id_key`(`account_id`, `course_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `last_lessons` ADD CONSTRAINT `last_lessons_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `last_lessons` ADD CONSTRAINT `last_lessons_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `last_lessons` ADD CONSTRAINT `last_lessons_lesson_id_fkey` FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
