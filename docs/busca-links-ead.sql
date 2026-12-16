USE `ead_mv`;
SELECT 'banner_format.name' AS col, COUNT(*) AS n FROM `banner_format` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'slider.identifier' AS col, COUNT(*) AS n FROM `slider` WHERE `identifier` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'slider.name' AS col, COUNT(*) AS n FROM `slider` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'image.name' AS col, COUNT(*) AS n FROM `image` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'image.legend' AS col, COUNT(*) AS n FROM `image` WHERE `legend` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'banner_type.name' AS col, COUNT(*) AS n FROM `banner_type` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quis_answered.fc_value' AS col, COUNT(*) AS n FROM `quis_answered` WHERE `fc_value` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quis_answered.fc_user' AS col, COUNT(*) AS n FROM `quis_answered` WHERE `fc_user` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quiz_question.fc_title' AS col, COUNT(*) AS n FROM `quiz_question` WHERE `fc_title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quiz_question.fc_status' AS col, COUNT(*) AS n FROM `quiz_question` WHERE `fc_status` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quiz_question.fc_type' AS col, COUNT(*) AS n FROM `quiz_question` WHERE `fc_type` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'banner_stats.ip' AS col, COUNT(*) AS n FROM `banner_stats` WHERE `ip` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account_type.name' AS col, COUNT(*) AS n FROM `account_type` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course.title' AS col, COUNT(*) AS n FROM `course` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course.description' AS col, COUNT(*) AS n FROM `course` WHERE `description` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course.workload' AS col, COUNT(*) AS n FROM `course` WHERE `workload` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.name' AS col, COUNT(*) AS n FROM `config_mail` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.mailer' AS col, COUNT(*) AS n FROM `config_mail` WHERE `mailer` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.authenticate' AS col, COUNT(*) AS n FROM `config_mail` WHERE `authenticate` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.charset' AS col, COUNT(*) AS n FROM `config_mail` WHERE `charset` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.security' AS col, COUNT(*) AS n FROM `config_mail` WHERE `security` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.host' AS col, COUNT(*) AS n FROM `config_mail` WHERE `host` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.username' AS col, COUNT(*) AS n FROM `config_mail` WHERE `username` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.password' AS col, COUNT(*) AS n FROM `config_mail` WHERE `password` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.from_email' AS col, COUNT(*) AS n FROM `config_mail` WHERE `from_email` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_mail.from_name' AS col, COUNT(*) AS n FROM `config_mail` WHERE `from_name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'chat.usuario' AS col, COUNT(*) AS n FROM `chat` WHERE `usuario` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'chat.texto' AS col, COUNT(*) AS n FROM `chat` WHERE `texto` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config.name' AS col, COUNT(*) AS n FROM `config` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config.description' AS col, COUNT(*) AS n FROM `config` WHERE `description` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config.help_info' AS col, COUNT(*) AS n FROM `config` WHERE `help_info` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config.content' AS col, COUNT(*) AS n FROM `config` WHERE `content` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course_class.title' AS col, COUNT(*) AS n FROM `course_class` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course_class.description' AS col, COUNT(*) AS n FROM `course_class` WHERE `description` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course_class.additional' AS col, COUNT(*) AS n FROM `course_class` WHERE `additional` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'mensagem.fc_mensagem' AS col, COUNT(*) AS n FROM `mensagem` WHERE `fc_mensagem` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'mensagem.fc_status' AS col, COUNT(*) AS n FROM `mensagem` WHERE `fc_status` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'banner.title' AS col, COUNT(*) AS n FROM `banner` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'banner.link' AS col, COUNT(*) AS n FROM `banner` WHERE `link` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'banner.new_tab' AS col, COUNT(*) AS n FROM `banner` WHERE `new_tab` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'banner.content' AS col, COUNT(*) AS n FROM `banner` WHERE `content` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'post.title' AS col, COUNT(*) AS n FROM `post` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'post.content' AS col, COUNT(*) AS n FROM `post` WHERE `content` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'post.summary' AS col, COUNT(*) AS n FROM `post` WHERE `summary` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'post.tags' AS col, COUNT(*) AS n FROM `post` WHERE `tags` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'config_type.name' AS col, COUNT(*) AS n FROM `config_type` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'url_alias.query' AS col, COUNT(*) AS n FROM `url_alias` WHERE `query` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'url_alias.alias' AS col, COUNT(*) AS n FROM `url_alias` WHERE `alias` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'page.title' AS col, COUNT(*) AS n FROM `page` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'page.content' AS col, COUNT(*) AS n FROM `page` WHERE `content` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'page.type' AS col, COUNT(*) AS n FROM `page` WHERE `type` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'page.fixed' AS col, COUNT(*) AS n FROM `page` WHERE `fixed` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'slider_item.title' AS col, COUNT(*) AS n FROM `slider_item` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'slider_item.link' AS col, COUNT(*) AS n FROM `slider_item` WHERE `link` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'slider_item.text' AS col, COUNT(*) AS n FROM `slider_item` WHERE `text` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.username' AS col, COUNT(*) AS n FROM `account` WHERE `username` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.password' AS col, COUNT(*) AS n FROM `account` WHERE `password` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.name' AS col, COUNT(*) AS n FROM `account` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.cpf' AS col, COUNT(*) AS n FROM `account` WHERE `cpf` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.email' AS col, COUNT(*) AS n FROM `account` WHERE `email` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.phone' AS col, COUNT(*) AS n FROM `account` WHERE `phone` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.cell' AS col, COUNT(*) AS n FROM `account` WHERE `cell` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.address' AS col, COUNT(*) AS n FROM `account` WHERE `address` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.district' AS col, COUNT(*) AS n FROM `account` WHERE `district` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.cep' AS col, COUNT(*) AS n FROM `account` WHERE `cep` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.complement' AS col, COUNT(*) AS n FROM `account` WHERE `complement` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.city' AS col, COUNT(*) AS n FROM `account` WHERE `city` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.state_id' AS col, COUNT(*) AS n FROM `account` WHERE `state_id` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.loja' AS col, COUNT(*) AS n FROM `account` WHERE `loja` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'account.find' AS col, COUNT(*) AS n FROM `account` WHERE `find` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'category.name' AS col, COUNT(*) AS n FROM `category` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'category.description' AS col, COUNT(*) AS n FROM `category` WHERE `description` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'seo.query' AS col, COUNT(*) AS n FROM `seo` WHERE `query` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'seo.title' AS col, COUNT(*) AS n FROM `seo` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'seo.description' AS col, COUNT(*) AS n FROM `seo` WHERE `description` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'seo.keywords' AS col, COUNT(*) AS n FROM `seo` WHERE `keywords` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'seo.robots' AS col, COUNT(*) AS n FROM `seo` WHERE `robots` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'state.state_id' AS col, COUNT(*) AS n FROM `state` WHERE `state_id` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'state.name' AS col, COUNT(*) AS n FROM `state` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'register.cod' AS col, COUNT(*) AS n FROM `register` WHERE `cod` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course_module.title' AS col, COUNT(*) AS n FROM `course_module` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'course_module.description' AS col, COUNT(*) AS n FROM `course_module` WHERE `description` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'log.page' AS col, COUNT(*) AS n FROM `log` WHERE `page` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quiz_answer.fc_title' AS col, COUNT(*) AS n FROM `quiz_answer` WHERE `fc_title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'quiz_answer.fc_status' AS col, COUNT(*) AS n FROM `quiz_answer` WHERE `fc_status` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'static_block.name' AS col, COUNT(*) AS n FROM `static_block` WHERE `name` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'static_block.title' AS col, COUNT(*) AS n FROM `static_block` WHERE `title` LIKE '%moveisdevalor.com.br/ead%'
UNION ALL
SELECT 'static_block.content' AS col, COUNT(*) AS n FROM `static_block` WHERE `content` LIKE '%moveisdevalor.com.br/ead%' ORDER BY n DESC;
