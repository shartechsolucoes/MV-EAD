-- O cadastro espelha a imagem da hero por padrão.
ALTER TABLE `hotsites` ALTER COLUMN `image_flip` SET DEFAULT true;
UPDATE `hotsites` SET `image_flip` = true;
