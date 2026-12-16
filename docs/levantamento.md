# Levantamento — EAD Móveis de Valor (etapa 1, parcial)

Data: 2026-11-03. Fonte: leitura via SSH (somente leitura) e access_log de 14/05/2026 a hoje.

## Senha
`Account::password()` = `strrev(md5($senha))` (MD5 hex invertido, sem salt).
Na ead-api: no login, comparar `md5(senha).reverse()`; se bater, regravar em bcrypt.

Observação: existe `class/Account.php.bak-20261103` — `Account.php` foi alterado hoje
(insert grava `sexo = 0` quando vazio e `birthday = '0000-00-00'`), contorno para as colunas NOT NULL.

## Estrutura
- Páginas do aluno: `index`, `login`, `register`, `cadastro`, `password`, `account`, `confirm`,
  `course`, `course-module`, `course-class`, `question`, `quiz`, `question-grade`, `mensagem`, `pagamento`, `logout`.
- Endpoints: `form/` (login, register, register_esg, account, password, question, mensagem, contact, newsletter-confirm, advertise),
  `ajax/` (student, image, newsletter).
- Classes: Account, Course, CourseModule, CourseClass, CourseStudent, Register, Question, Quiz, Video, Player, Mensagem, Log, Post, Category, Banner, Slider, Newsletter, MailChimp.
- Painéis: `admin/` (cursos, módulos, aulas) e `dashboard/` (alunos, matrículas).
- Fora de escopo/antigos: `admin2`, `dashboard_2`, `dashboard2`, `core3`, `new/`, `*-ant.php`, `*-teste.php`, `index-test.php`, `edson-inputs.html`, `paypal/`, `cms/`.

## Uso real (respostas 200/302, sem ruído de bots)
| Hits | Rota |
|---|---|
| 23840 | GET /login.php |
| 15399 / 3605 | GET / POST / |
| 702 | GET /course-module.php |
| 557 / 339 | /register (GET/POST) |
| 545 / 422 | /login (GET/POST) |
| 372 | GET /password |
| 282 / 250 | /dashboard/, /dashboard/login.php |
| 256 / 254 | /admin/login.php, /admin/ |
| 248 / 113 | POST /form/login.php, /form/register.php |
| 193 / 81 | /account (POST/GET) |
| 171 | GET /upload/image.php |
| 71 / 68 / 53 | admin course-class, course-module |
| 70 / 70 | question.php, form/question.php |
| 56 / 48 | dashboard/student.php, dashboard/form/student.php |

`new/` ainda recebe acessos (332 GET /new/login.php) — confirmar se é usado.
Grande volume de scanners (`/.env`, `wp-*`): o novo site deve devolver 404 rápido.

## Banco (`ead-api/prisma/schema.prisma`, gerado por `prisma db pull`)
41 tabelas. Principais:
- Alunos: `account` (`password` varchar(60), ampliada em 2026-11-06 para o bcrypt; regravação em bcrypt deve ficar desligada por configuração até o PHP sair, para manter o fallback; `sexo`, `birthday`, `cpf`, `cell`, `number`, `district`, `cep`, `complement`, `loja`, `find` são NOT NULL), `account_type`, `account_additional`.
- Cursos: `course` → `course_module` (`id_course`) → `course_class` (`id_module`).
- Matrícula: `register` (`cod`, `status`) e `course_student`. Falta definir o papel de cada uma.
- Progresso e notas: `class_attempt`, `quiz_account`, `quiz_answer`, `quiz_question`, `quis_answered`.
- Certificado: `account_certified`.

Sem chave primária (o Prisma Client não as acessa, ficam com `@@ignore`): `course_module`, `account_certified` e cinco `*_bak_links`.
As duas primeiras são essenciais. Sem mudar o schema, a API terá de usá-las com `$queryRaw` parametrizado.

Não há chaves estrangeiras entre as tabelas de curso e matrícula listadas acima; a integridade fica por conta da aplicação.

## Fluxos (pela leitura do código; não testados em execução)

### Matrícula
1. Cadastro (`form/register.php`, `op=I`): cria `account` e `register` com `status = 2` (aguardando) e `cod = register_id`.
2. Aluno já cadastrado (`op=RE`, botão "Solicitar acesso"): cria `register` com `status = 2`.
3. Liberação (`Course::addStudent`): cria ou atualiza `course_student` e põe `register.status = 0`.
4. Acesso ao curso (`CourseStudent::studentAccess`): existe `course_student` com `status = 0`.
5. Revogação (`dell`): `course_student.status = 1`. `delr` apaga a linha de `register`.

Portanto: `register` é a solicitação e `course_student` é o acesso, com `id_student` como aluno. `course_student.account_id` não é usado nesses fluxos.

Comportamentos a confirmar antes de reproduzir:
- A primeira liberação insere `course_student.status = '1'`, que significa sem acesso. Só a segunda chamada grava `0`.
- A liberação atualiza `register` de todos os cursos do aluno, sem filtrar por curso.
- `addCertified` e a revogação usam os mesmos valores 0/1 com sentidos diferentes por tabela.

### Aulas e progresso
- Curso → módulos com `status = 1`, ordenados por título → aulas por `orden, title`.
- Avaliação: aula com `quiz_question.fc_status = 'A'`. Tentativa em `class_attempt` (`status` 0 = aberta, 1 = concluída), limite de 3 concluídas na tela; vale a maior `grade`.
- Respostas em `quiz_account` (`attempt_id`, `question_id`, `answer_id`); nota por `quiz_answer.fc_nota`.
- Média do módulo = soma das notas / aulas com `average != 0`. O módulo seguinte fica bloqueado (vermelho) se `module.average >= média` — inclui o empate, confirmar se é intencional.
- `Course::getProgress`: (aulas concluídas + aulas com `average = 0`) / total de aulas.
- O limite de 3 tentativas só aparece no link da tela; confirmar se `question.php` também o aplica.

### Certificado
Não encontrei geração de certificado nos arquivos lidos. `account_certified.certified` é só uma marca alternada pelo admin (0/1). A mensagem "Parabéns, você concluiu" está desativada com `if(1==2)`.
Falta confirmar como o certificado é entregue hoje (a mensagem antiga mandava pedir por e-mail).

### Regras fixas no código
- Curso 8: mostra a página 7 no topo. Curso 6: formulário de feedback e botão PayPal de R$ 699,00 ("Trilha de aprendizado ESG"), que não libera acesso automaticamente nesta tela.
- O envio de e-mail no cadastro está comentado, embora a mensagem prometa um e-mail.

## Segurança do sistema atual (pela leitura; não explorado)
- `core/Loader.php` cria variáveis a partir de `$_GET` e `$_POST`. `$_GET` não recebe nenhum tratamento, e os valores entram no SQL: SQL injection em rotas como `course-module.php?course=`.
- `form/register.php` não exige login: `op=E` remove e `op=A` edita qualquer conta, recebendo `typeId`, `status` e `password` do request. Possível troca de senha ou elevação a admin sem autenticação.
- `op=RE` recebe `id` por GET e `form/question.php` recebe `userId` do request: dá para agir em nome de outro aluno.

Na ead-api: o aluno vem sempre da sessão, nunca do request.

- `form/password.php` não valida `key`: basta enviar `email`, `password` e um `key` qualquer para trocar a senha de outra conta.
- `admin/form/*` e `dashboard/form/*` só verificam `isLogged()`; nenhum usa `hasAccess()`. Não vi checagem de tipo de usuário em `admin/form/student.php` nem nos logins dos painéis. Confirmar se um aluno logado consegue usar os formulários de admin.

## Avaliação e nota
1. `question.php` abre ou reaproveita a tentativa e mostra a próxima pergunta sem resposta, por `order, fc_title`.
2. `form/question.php` grava em `quiz_account`. Quando respostas = perguntas da aula, marca a tentativa com `status = 1`.
3. A nota é `10 / perguntas * acertos`, onde acerto é `fc_nota != 0`. Só é gravada em `question-grade.php`, ao abrir a tela de resultado, e recalculada a cada abertura.

Comportamentos a não copiar sem confirmar:
- Se o aluno não abrir o resultado, a tentativa fica concluída sem nota.
- `endQuestion` atualiza todas as tentativas do aluno naquela aula, não só a atual.
- `countAttempt <= 3` em `question.php` aceita uma 4ª tentativa por URL direta; a tela de curso bloqueia em 3.
- `attemptHasCompleted` conta perguntas inativas, mas `getQuestion` só mostra as ativas. Uma aula com pergunta inativa pode nunca concluir a tentativa.

Na ead-api: calcular e gravar a nota ao concluir a tentativa, em transação.

## Recuperação de senha
- `form/password.php` envia o link `password?key={account_id}-{hash da senha}`, sem validade, apontando para `www.moveisdevalor.com.br/ead/`. A tela troca a senha e envia e-mail de confirmação (templates `password` e `password-sucess`).
- Na ead-api: token aleatório com validade e uso único. Onde guardar exige tabela nova (mudança de schema, com confirmação) ou token assinado (JWT curto) que inclua parte do hash atual da senha, sem mudar o schema.

## Painéis
`admin/` e `dashboard/` se sobrepõem, e os dois estão em uso. Acessos reais desde maio/2026 (200/302):
- `admin/`: `course-class` (53 + 71 envios), `course-module` (68), `course` (32).
- `dashboard/`: `student` (67 + 56 envios), `register` (30), `account` (39), `course` (28), `report/report_note_new` (4).

Telas do ead-dash, nesta ordem: login; alunos e liberação (`student`, `register`); contas; cursos, módulos e aulas; quiz (perguntas e respostas); relatório de notas.

Sem uso no log, fora da primeira versão: `post`, `banner`, `slider`, `mvtv`, `revista`, `marketplace`, `feiras`, `newsletter`, `ecommerce` e os `report_*` antigos. As telas de quiz não aparecem entre as mais acessadas: confirmar se ainda há quem edite por elas.

## Pendente (decisões suas)
- ~~Como o certificado é entregue hoje.~~ Resposta: físico no sistema antigo. Desde 25/11/2026 o sistema novo também gera o PDF, com modelo por curso (`certificate_templates`), para o aluno marcado como certificado.
- Comportamentos a confirmar listados acima.
- Fluxos detalhados (matrícula, progresso, certificado) após ler `class/Register.php`, `CourseStudent.php`, `course-module.php`.

## Mensagens (novo)
- O `mensagem` do PHP tem só 3 registros (2016 a 2019) e não é importado. O sistema novo usa as tabelas `conversations` e `messages`: o aluno abre a conversa e a equipe responde pelo painel, com contador de não lidas dos dois lados.

## Limpar antes da importação final
- Contas de teste no `ead_mv_new`: `preview-aluno@example.test` (id 453, com matrícula e a conversa id 2) e `preview-admin@example.test` (id 481). A importação recria o banco, mas confira.
