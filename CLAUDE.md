# Projeto: EAD Móveis de Valor — reescrita em Node/Next.js

## Objetivo
Recriar o site ead.moveisdevalor.com.br (hoje em PHP 5.6 + MySQL) em 3 partes separadas:
- **ead-api**: API em Node.js (Express ou Fastify + Prisma + MySQL)
- **ead-dash**: painel administrativo (Vite + React + TypeScript)
- **ead-site**: área do aluno (Next.js + TypeScript)

Este projeto é independente: não reaproveitar nem alterar os projetos MVSite, api.mv e dash.

## Sistema atual (somente leitura, não alterar)
- Servidor: `root@139.177.201.204`, chave `~/.ssh/mv_diag`
- Pasta: `/www/wwwroot/ead.moveisdevalor.com.br` (PHP 5.6 no Apache, porta 8290, atrás do nginx)
- Banco MySQL: `ead_mv`. As credenciais ficam na pasta `config/` do site: nunca copiar nem exibir.
- Ler o código pelo SSH, um arquivo de cada vez. Não baixar o projeto inteiro.
- Partes principais:
  - `core/` (Loader, Page, DataBase)
  - `class/` (Account etc.)
  - `form/` e `ajax/` (endpoints)
  - páginas `register.php`, `cadastro.php`, `course*.php`, `account.php`, `confirm.php`
  - painel em `admin/` e `dashboard/`
- Pastas duplicadas ou antigas (avaliar antes de migrar): `admin2`, `dashboard_2`, `dashboard2`, `core3`, `*-ant.php`, `*-teste.php`.
- Problemas já conhecidos:
  - o MySQL está em modo estrito, e o PHP só funciona com `SET SESSION sql_mode=''` na conexão;
  - colunas NOT NULL sem valor padrão (`sexo`, `birthday`);
  - SQL montado por concatenação (risco de SQL injection);
  - os IDs são gerados com `max(id)+1`.

## Etapas
1. **Levantamento**
   - Obter a estrutura do `ead_mv`: `prisma db pull` usando credenciais num `.env` local (nunca versionado), ou um `mysqldump --no-data`.
   - Mapear as páginas e endpoints realmente usados, cruzando com o access_log do Apache (`/www/wwwlogs/ead.moveisdevalor.com.br-access_log`).
   - Descobrir como `Account::password()` gera o hash da senha.
   - Entregar um documento com tabelas, telas e fluxos.
2. **ead-api**
   - Prisma apontando para o banco novo `ead_mv_new` (utf8mb4, FKs, autoincremento), importado do `ead_mv` por script repetível; o `ead_mv` fica só para leitura.
   - Módulos: auth (login, cadastro, recuperação de senha), alunos, cursos, módulos/aulas, matrículas (`register`), progresso e certificado.
   - Senhas: aceitar o hash antigo no login e regravar em bcrypt no banco novo.
   - Validação com zod, consultas parametrizadas e IDs gerados de forma segura (sem `max+1` concorrente).
3. **ead-site (Next.js)**
   - Telas: cadastro, login, esqueci a senha, termo de uso, meus cursos, curso, módulo/aula, conta.
   - Consome a ead-api.
4. **ead-dash (Vite)**
   - Telas: login de admin, alunos (liberar matrícula, editar), cursos, módulos/aulas, relatórios.
5. **Transição**
   - Publicar em subdomínios de teste primeiro (ex.: `ead-novo.` e `ead-api.`, a definir).
   - Testar com uma importação dos dados reais no banco novo.
   - Corte único, sem fallback: congelar o PHP, fazer a importação final, conferir contagens e trocar o nginx. O `ead_mv` e o PHP ficam intactos, mas o que for gravado no banco novo não volta para eles.

## Regras
- Mudanças no schema do `ead_mv` só com confirmação: o banco de produção está em uso. Aplicar migrations no banco novo também só com confirmação depois do corte.
- Nunca enviar `.env`, `node_modules/`, `.next/`.
- Deploy no mesmo servidor, como projeto Node no aaPanel (sem pm2), em portas novas livres (conferir com `ss -ltnp`).
- Respostas diretas e objetivas, sem soluções grandes demais.
