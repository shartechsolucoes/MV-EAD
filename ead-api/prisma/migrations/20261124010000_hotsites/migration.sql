-- CreateTable
CREATE TABLE `hotsites` (
    `course_id` INTEGER UNSIGNED NOT NULL,
    `domain` VARCHAR(190) NULL,
    `summary` VARCHAR(400) NULL,
    `cta_label` VARCHAR(40) NULL,
    `art` VARCHAR(20) NULL,
    `image_name` VARCHAR(100) NULL,
    `show_price` BOOLEAN NOT NULL DEFAULT false,
    `show_certificate` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `hotsites_domain_key`(`domain`),
    PRIMARY KEY (`course_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `hotsites` ADD CONSTRAINT `hotsites_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Valores iniciais, antes fixos no código do site.
INSERT INTO `hotsites` (`course_id`, `art`, `summary`, `show_certificate`)
SELECT c.id, s.art, s.summary, s.cert FROM `courses` c JOIN (
    SELECT 1 AS id, 'marceneiro' AS art, 'Para profissionais da marcenaria que querem controlar custos e oferecer produtos e serviços com a máxima qualidade.' AS summary, true AS cert
    UNION ALL SELECT 2, 'planejados', 'Seis módulos com exemplos práticos do dia a dia de uma loja de móveis planejados.', true
    UNION ALL SELECT 3, 'gerente', 'Conteúdo exclusivo para gerentes de lojas de móveis: autodesenvolvimento, gestão de pessoas e gestão para resultados.', true
    UNION ALL SELECT 4, 'colchao', 'Aprenda a vender como um consultor expert em colchões e travesseiros.', true
    UNION ALL SELECT 5, 'colchao', 'Aulas abertas para você conhecer o curso Expert em Venda de Colchão.', false
    UNION ALL SELECT 6, 'esg', 'Integre práticas de ESG, o Pacto Global e os Objetivos de Desenvolvimento Sustentável ao negócio. Com Débora Irie e convidados.', true
) s ON s.id = c.id;

UPDATE `courses` SET `color` = CASE `id` WHEN 1 THEN '#9a5a2a' WHEN 2 THEN '#4f7a74' WHEN 3 THEN '#c2452d' WHEN 4 THEN '#a3214a' WHEN 5 THEN '#7c2f63' WHEN 6 THEN '#2f8050' END
WHERE `id` BETWEEN 1 AND 6 AND `color` IS NULL;
