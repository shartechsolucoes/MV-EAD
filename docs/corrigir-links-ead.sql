USE `ead_mv`;

-- 1) BACKUP (rode primeiro; se a tabela _bak_links já existir, pare e avise)
CREATE TABLE course_class_bak_links AS SELECT * FROM course_class;
CREATE TABLE quiz_question_bak_links AS SELECT * FROM quiz_question;
CREATE TABLE course_bak_links AS SELECT * FROM course;
CREATE TABLE page_bak_links AS SELECT * FROM page;
CREATE TABLE config_bak_links AS SELECT * FROM config;

-- 2) CORREÇÃO: [http|https]://[www.]moveisdevalor.com.br/ead/ -> [http|https]://ead.moveisdevalor.com.br/
UPDATE course_class SET
  additional  = REPLACE(REPLACE(REPLACE(REPLACE(additional,  'http://www.moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://www.moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'), 'http://moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'),
  description = REPLACE(REPLACE(REPLACE(REPLACE(description, 'http://www.moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://www.moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'), 'http://moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/');

UPDATE quiz_question SET fc_title = REPLACE(REPLACE(REPLACE(REPLACE(fc_title, 'http://www.moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://www.moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'), 'http://moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/');

UPDATE course SET description = REPLACE(REPLACE(REPLACE(REPLACE(description, 'http://www.moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://www.moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'), 'http://moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/');

UPDATE page SET content = REPLACE(REPLACE(REPLACE(REPLACE(content, 'http://www.moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://www.moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'), 'http://moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/');

UPDATE config SET content = REPLACE(REPLACE(REPLACE(REPLACE(content, 'http://www.moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://www.moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/'), 'http://moveisdevalor.com.br/ead/', 'http://ead.moveisdevalor.com.br/'), 'https://moveisdevalor.com.br/ead/', 'https://ead.moveisdevalor.com.br/');

-- 3) Conferência: deve vir tudo 0. Se sobrar algo, é variação sem barra final ou outro formato.
SELECT 'course_class.additional' AS col, COUNT(*) AS n FROM course_class WHERE additional LIKE '%moveisdevalor.com.br/ead%'
UNION ALL SELECT 'course_class.description', COUNT(*) FROM course_class WHERE description LIKE '%moveisdevalor.com.br/ead%'
UNION ALL SELECT 'quiz_question.fc_title', COUNT(*) FROM quiz_question WHERE fc_title LIKE '%moveisdevalor.com.br/ead%'
UNION ALL SELECT 'course.description', COUNT(*) FROM course WHERE description LIKE '%moveisdevalor.com.br/ead%'
UNION ALL SELECT 'page.content', COUNT(*) FROM page WHERE content LIKE '%moveisdevalor.com.br/ead%'
UNION ALL SELECT 'config.content', COUNT(*) FROM config WHERE content LIKE '%moveisdevalor.com.br/ead%';
