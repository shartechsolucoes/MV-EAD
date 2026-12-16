// Importa ead_mv (somente leitura) para ead_mv_new. Repetível.
// Padrão: só acrescenta o que ainda não existe no banco novo, sem alterar nem apagar o que está lá.
// Se um ID do banco novo pertencer a outro registro, cancela tudo.
// Com --zerar: esvazia o banco novo e importa do começo.
require("dotenv/config");
const mysql = require("mysql2/promise");

const TARGET_DB = "ead_mv_new";
const FALLBACK_DATE = "2000-01-01 00:00:00";
const CHUNK = 1000;
const RESET = process.argv.includes("--zerar");

// Como reconhecer, no banco novo, um registro já importado (padrão: id).
const KEYS = {
  enrollment_requests: ["account_id", "course_id"],
  enrollments: ["account_id", "course_id"],
  certificates: ["account_id", "course_id"],
  attempt_answers: ["attempt_id", "question_id"],
};
// Tabelas em que os dois sistemas geram IDs: mesmo id com outra data de criação é outro registro.
const CHECK_DATE = new Set(["accounts", "images", "pages", "courses", "modules", "lessons", "questions", "answers", "attempts", "access_logs"]);
const stamp = (v) => `${v} 00:00:00`.slice(0, 19);

const text = (v) => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? null : s;
};
const date = (v) => (v && /^(19[7-9]\d|20\d\d)-/.test(v) ? v : null);
const positive = (v) => (Number(v) > 0 ? Number(v) : null);

// Mesmo formato da API (src/phone.ts): (35) 99954-9011. Sem DDD válido, fica como veio.
function phone(v) {
  if (!v) return v;
  let d = v.replace(/\D/g, "").replace(/^0+/, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return v;
}

async function main() {
  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL_NEW) throw new Error("Defina DATABASE_URL e DATABASE_URL_NEW");

  const opts = { dateStrings: true, charset: "utf8mb4", multipleStatements: false };
  const src = await mysql.createConnection({ uri: process.env.DATABASE_URL, ...opts });
  const dst = await mysql.createConnection({ uri: process.env.DATABASE_URL_NEW, ...opts });

  const [[{ db: srcDb }]] = await src.query("SELECT DATABASE() db");
  const [[{ db: dstDb }]] = await dst.query("SELECT DATABASE() db");
  if (dstDb !== TARGET_DB || srcDb === dstDb) throw new Error(`Destino inesperado: ${dstDb} (origem ${srcDb})`);

  await src.query("SET SESSION TRANSACTION READ ONLY");
  await src.query("SET SESSION sql_mode=''");
  await dst.query("SET SESSION sql_mode='STRICT_ALL_TABLES,NO_AUTO_VALUE_ON_ZERO'");

  const read = async (sql) => (await src.query(sql))[0];
  const rejected = [];
  const reject = (table, id, reason, row) =>
    rejected.push([table, id == null ? null : String(id), reason, JSON.stringify(row)]);

  const conflicts = [];
  const missing = async (table, cols, rows) => {
    const key = KEYS[table] ?? ["id"];
    const checkDate = CHECK_DATE.has(table);
    const select = checkDate ? [...key, "created_at"] : key;
    const [current] = await dst.query(`SELECT ${select.join(",")} FROM ${table}`);
    const existing = new Map(current.map((r) => [key.map((c) => r[c]).join(":"), r]));
    return rows.filter((row) => {
      const id = key.map((c) => row[cols.indexOf(c)]).join(":");
      const found = existing.get(id);
      if (!found) return true;
      if (checkDate && stamp(found.created_at) !== stamp(row[cols.indexOf("created_at")])) conflicts.push(`${table} ${id}`);
      return false;
    });
  };

  const insert = async (table, cols, all) => {
    const rows = RESET || table === "import_rejections" ? all : await missing(table, cols, all);
    for (let i = 0; i < rows.length; i += CHUNK) {
      await dst.query(`INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(",")}) VALUES ?`, [rows.slice(i, i + CHUNK)]);
    }
    console.log(`${table}: ${rows.length}`);
    return rows;
  };

  const tables = ["last_lessons", "import_rejections", "access_logs", "attempt_answers", "attempts", "answers", "questions", "certificates",
    "enrollments", "enrollment_requests", "lessons", "modules", "courses", "password_resets", "pages", "images", "accounts", "states", "account_types"];
  let colors = [];
  let uploads = [];
  if (RESET) {
    // A cor do hotsite só existe no banco novo: guarda antes de esvaziar e devolve depois.
    [colors] = await dst.query("SELECT id, color FROM courses WHERE color IS NOT NULL");
    // Imagens enviadas pelo painel (capa do curso, foto do perfil) também só existem aqui; o arquivo fica no disco.
    [uploads] = await dst.query(`SELECT i.id, i.name, i.legend, i.active, i.account_id, i.created_at,
        (SELECT GROUP_CONCAT(id) FROM courses WHERE image_id = i.id) courses, (SELECT GROUP_CONCAT(id) FROM accounts WHERE image_id = i.id) accounts
      FROM images i WHERE i.legend IN ('Imagem do curso', 'Foto do perfil') AND i.active = 1`);
    await dst.query("SET FOREIGN_KEY_CHECKS=0");
    for (const t of tables) await dst.query(`TRUNCATE TABLE \`${t}\``);
    await dst.query("SET FOREIGN_KEY_CHECKS=1");
  }

  // Um erro no meio desfaz tudo o que foi inserido.
  await dst.beginTransaction();
  if (!RESET) await dst.query("DELETE FROM import_rejections");

  // Tipos e estados
  const types = await read("SELECT * FROM account_type");
  await insert("account_types", ["id", "name"], types.map((r) => [r.account_type_id, r.name]));
  const states = await read("SELECT * FROM state");
  await insert("states", ["id", "name"], states.map((r) => [r.state_id, r.name ?? r.state_id]));
  const typeIds = new Set(types.map((r) => Number(r.account_type_id)));
  const stateIds = new Set(states.map((r) => r.state_id));

  // Contas (a senha continua no hash antigo até o primeiro login)
  const accountRows = [];
  const emails = new Set();
  for (const r of await read("SELECT * FROM account ORDER BY account_id")) {
    const email = text(r.email)?.toLowerCase() ?? null;
    if (!typeIds.has(Number(r.account_type_id))) { reject("account", r.account_id, "tipo de conta inexistente", r); continue; }
    if (email && emails.has(email)) { reject("account", r.account_id, "email repetido", r); continue; }
    if (email) emails.add(email);
    accountRows.push([r.account_id, text(r.username) ?? email ?? `conta${r.account_id}`, email, r.password ?? "", r.account_type_id,
      text(r.name) ?? "", positive(r.sexo), date(r.birthday), text(r.cpf), phone(text(r.phone)), phone(text(r.cell)), text(r.address), positive(r.number) && String(r.number),
      text(r.district), text(r.cep), text(r.complement), text(r.city), stateIds.has(r.state_id) ? r.state_id : null, text(r.loja), text(r.find),
      Number(r.status) === 1, date(r.date_last_login), date(r.date_added) ?? FALLBACK_DATE, date(r.date_modified) ?? date(r.date_added) ?? FALLBACK_DATE]);
  }
  const newAccounts = await insert("accounts",["id", "username", "email", "password_hash", "account_type_id", "name", "sex", "birthday", "cpf", "phone", "cell", "address",
    "address_number", "district", "cep", "complement", "city", "state_id", "store", "referral_source", "active", "last_login_at", "created_at", "updated_at"], accountRows);
  const accountIds = new Set(accountRows.map((r) => Number(r[0])));
  const newAccountIds = new Set(newAccounts.map((r) => Number(r[0])));

  // Empresas: liga cada aluno sem empresa pela grafia do campo "loja". Grafia nova vira empresa nova;
  // as empresas e grafias cadastradas no painel não são apagadas, então a revisão do admin é mantida.
  const storeKey = (v) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const [aliasRows] = await dst.query("SELECT `key`, company_id FROM company_aliases");
  const aliases = new Map(aliasRows.map((r) => [r.key, r.company_id]));
  const [unlinked] = await dst.query("SELECT id, store FROM accounts WHERE company_id IS NULL AND store IS NOT NULL AND store <> ''");
  const byKey = new Map();
  for (const r of unlinked) {
    const key = storeKey(r.store).slice(0, 200);
    if (!key) continue;
    if (!byKey.has(key)) byKey.set(key, { names: new Map(), ids: [] });
    const g = byKey.get(key);
    g.ids.push(r.id);
    const name = r.store.trim().replace(/\s+/g, " ").slice(0, 200);
    g.names.set(name, (g.names.get(name) ?? 0) + 1);
  }
  let createdCompanies = 0;
  for (const [key, g] of byKey) {
    let companyId = aliases.get(key);
    if (!companyId) {
      // Nome mais usado entre as grafias; se já existir com esse nome, reaproveita.
      const name = [...g.names].sort((a, b) => b[1] - a[1])[0][0];
      const [found] = await dst.query("SELECT id FROM companies WHERE name = ?", [name]);
      if (found.length) companyId = found[0].id;
      else { companyId = (await dst.query("INSERT INTO companies (name) VALUES (?)", [name]))[0].insertId; createdCompanies++; }
      await dst.query("INSERT INTO company_aliases (`key`, company_id) VALUES (?, ?)", [key, companyId]);
      aliases.set(key, companyId);
    }
    await dst.query("UPDATE accounts SET company_id = ? WHERE id IN (?)", [companyId, g.ids]);
  }
  console.log(`empresas novas: ${createdCompanies}, alunos ligados: ${[...byKey.values()].reduce((n, g) => n + g.ids.length, 0)}`);

  // Imagens e páginas. A conta entra antes porque a imagem aponta para quem enviou; o avatar é ligado depois.
  const images = await read("SELECT * FROM image");
  const imageIds = new Set(images.map((r) => Number(r.image_id)));
  // Devolve as enviadas pelo painel com o mesmo id (é a pasta do arquivo), se o sistema antigo não tiver usado esse id.
  const kept = uploads.filter((u) => {
    if (!imageIds.has(Number(u.id))) return true;
    console.warn(`imagem ${u.id} (${u.legend}) não foi mantida: o id já existe no sistema antigo`);
    return false;
  });
  for (const u of kept) {
    await dst.query("INSERT INTO images (id, name, legend, active, account_id, created_at) VALUES (?, ?, ?, 1, ?, ?)",
      [u.id, u.name, u.legend, accountIds.has(Number(u.account_id)) ? u.account_id : null, u.created_at]);
    imageIds.add(Number(u.id));
  }
  const known = (id) => (accountIds.has(Number(id)) ? id : null);
  await insert("images", ["id", "name", "legend", "active", "account_id", "created_at"],
    images.map((r) => [r.image_id, r.name, r.legend, Number(r.status) === 1, known(r.account_id), date(r.date_added) ?? FALLBACK_DATE]));
  const imageRef = (table, id, value, row) => {
    const v = positive(value);
    if (v && !imageIds.has(v)) { reject(table, id, "imagem inexistente (campo limpo)", row); return null; }
    return v;
  };
  const accountsWithImage = await read("SELECT * FROM account WHERE image_id > 0");
  for (const r of accountsWithImage) {
    const v = imageRef("account", r.account_id, r.image_id, r);
    if (v && newAccountIds.has(Number(r.account_id))) await dst.query("UPDATE accounts SET image_id=? WHERE id=?", [v, r.account_id]);
  }
  const pages = await read("SELECT * FROM page");
  await insert("pages", ["id", "title", "content", "type", "fixed", "active", "account_id", "created_at", "updated_at"],
    pages.map((r) => [r.page_id, r.title, r.content, r.type, r.fixed, Number(r.status) === 1, known(r.account_id), date(r.date_added) ?? FALLBACK_DATE, date(r.date_modified) ?? date(r.date_added) ?? FALLBACK_DATE]));

  // Cursos, módulos e aulas
  const courses = await read("SELECT * FROM course");
  await insert("courses", ["id", "title", "description", "type", "average", "active", "teacher_id", "price", "image_id", "workload", "created_at", "updated_at"],
    courses.map((r) => [r.id_course, r.title, r.description, r.type, r.average, r.status === 1, positive(r.teacher_id), r.price, imageRef("course", r.id_course, r.image_id, r), r.workload,
      date(r.date_added) ?? FALLBACK_DATE, date(r.date_modified) ?? FALLBACK_DATE]));
  for (const c of colors) await dst.query("UPDATE courses SET color = ? WHERE id = ?", [c.color, c.id]);
  for (const u of kept) {
    if (u.courses) await dst.query("UPDATE courses SET image_id = ? WHERE id IN (?)", [u.id, u.courses.split(",").map(Number)]);
    if (u.accounts) await dst.query("UPDATE accounts SET image_id = ? WHERE id IN (?)", [u.id, u.accounts.split(",").map(Number)]);
  }
  if (RESET) console.log(`imagens do painel mantidas: ${kept.length}`);
  const courseIds = new Set(courses.map((r) => Number(r.id_course)));

  const moduleRows = [];
  for (const r of await read("SELECT * FROM course_module")) {
    if (!courseIds.has(Number(r.id_course))) { reject("course_module", r.id_module, "curso inexistente", r); continue; }
    moduleRows.push([r.id_module, r.id_course, r.title, r.description, r.status === 1, r.average, date(r.date_added) ?? FALLBACK_DATE, date(r.date_modified) ?? FALLBACK_DATE]);
  }
  await insert("modules", ["id", "course_id", "title", "description", "active", "average", "created_at", "updated_at"], moduleRows);
  const moduleIds = new Set(moduleRows.map((r) => Number(r[0])));

  // O PHP não filtra aulas por status, então todas continuam ativas.
  const lessonRows = [];
  for (const r of await read("SELECT * FROM course_class")) {
    if (!moduleIds.has(Number(r.id_module))) { reject("course_class", r.id_class, "módulo inexistente", r); continue; }
    lessonRows.push([r.id_class, r.id_module, r.title, r.description, true, r.average, r.orden, text(r.additional), imageRef("course_class", r.id_class, r.image_id, r),
      date(r.date_added) ?? FALLBACK_DATE, date(r.date_modified) ?? FALLBACK_DATE]);
  }
  await insert("lessons", ["id", "module_id", "title", "description", "active", "average", "sort_order", "material_url", "image_id", "created_at", "updated_at"], lessonRows);
  const lessonIds = new Set(lessonRows.map((r) => Number(r[0])));

  // Solicitações: uma por aluno e curso; aprovada prevalece, senão a mais antiga
  const requests = new Map();
  for (const r of await read("SELECT * FROM register ORDER BY date_added, register_id")) {
    if (!accountIds.has(Number(r.account_id))) { reject("register", r.register_id, "aluno inexistente", r); continue; }
    if (!courseIds.has(Number(r.course_id))) { reject("register", r.register_id, "curso inexistente", r); continue; }
    const key = `${Number(r.account_id)}:${Number(r.course_id)}`;
    const kept = requests.get(key);
    if (!kept) { requests.set(key, r); continue; }
    if (Number(r.status) === 0 && Number(kept.status) !== 0) { reject("register", kept.register_id, "solicitação repetida", kept); requests.set(key, r); }
    else reject("register", r.register_id, "solicitação repetida", r);
  }
  await insert("enrollment_requests", ["account_id", "course_id", "status", "created_at"],
    [...requests.values()].map((r) => [r.account_id, r.course_id, Number(r.status) === 0 ? "APPROVED" : "PENDING", date(r.date_added) ?? FALLBACK_DATE]));

  // Matrículas: status 0 é acesso liberado no PHP
  const enrollRows = [];
  for (const r of await read("SELECT * FROM course_student ORDER BY id")) {
    if (!accountIds.has(Number(r.id_student))) { reject("course_student", r.id, "aluno inexistente", r); continue; }
    if (!courseIds.has(Number(r.id_course))) { reject("course_student", r.id, "curso inexistente", r); continue; }
    enrollRows.push([r.id_student, r.id_course, r.status === 0, date(r.date_added) ?? FALLBACK_DATE]);
  }
  await insert("enrollments", ["account_id", "course_id", "active", "created_at"], enrollRows);

  const certRows = [];
  for (const r of await read("SELECT * FROM account_certified")) {
    if (!accountIds.has(Number(r.idAccount))) { reject("account_certified", r.id, "aluno inexistente", r); continue; }
    if (!courseIds.has(Number(r.idCourse))) { reject("account_certified", r.id, "curso inexistente", r); continue; }
    certRows.push([r.idAccount, r.idCourse, Number(r.certified) === 1, date(r.date_added) ?? FALLBACK_DATE]);
  }
  await insert("certificates", ["account_id", "course_id", "issued", "created_at"], certRows);

  // Avaliações
  const questionRows = [];
  for (const r of await read("SELECT * FROM quiz_question")) {
    if (!lessonIds.has(Number(r.id_class))) { reject("quiz_question", r.fn_question_id, "aula inexistente", r); continue; }
    questionRows.push([r.fn_question_id, r.id_class, r.fc_title ?? "", r.fc_type, r.fc_status === "A", r.order, date(r.fd_record) ?? FALLBACK_DATE, date(r.fd_update) ?? date(r.fd_record) ?? FALLBACK_DATE]);
  }
  await insert("questions", ["id", "lesson_id", "title", "type", "active", "sort_order", "created_at", "updated_at"], questionRows);
  const questionIds = new Set(questionRows.map((r) => Number(r[0])));

  const answerRows = [];
  const correct = new Map();
  for (const r of await read("SELECT * FROM quiz_answer")) {
    if (!questionIds.has(Number(r.fn_question_id))) { reject("quiz_answer", r.fn_answer_id, "pergunta inexistente", r); continue; }
    answerRows.push([r.fn_answer_id, r.fn_question_id, r.fc_title ?? "", Number(r.fc_nota ?? 0), r.fc_status === "A", date(r.fd_record) ?? FALLBACK_DATE, date(r.fd_update) ?? date(r.fd_record) ?? FALLBACK_DATE]);
    correct.set(Number(r.fn_answer_id), Number(r.fc_nota ?? 0) !== 0);
  }
  await insert("answers", ["id", "question_id", "title", "score", "active", "created_at", "updated_at"], answerRows);

  const attemptRows = [];
  for (const r of await read("SELECT * FROM class_attempt")) {
    if (!accountIds.has(Number(r.account_id))) { reject("class_attempt", r.id, "aluno inexistente", r); continue; }
    if (!lessonIds.has(Number(r.class_id))) { reject("class_attempt", r.id, "aula inexistente", r); continue; }
    attemptRows.push([r.id, r.class_id, r.account_id, r.grade, r.status === 1 ? "COMPLETED" : "OPEN", date(r.created_at) ?? FALLBACK_DATE, date(r.updated_at) ?? date(r.created_at) ?? FALLBACK_DATE]);
  }
  await insert("attempts", ["id", "lesson_id", "account_id", "grade", "status", "created_at", "updated_at"], attemptRows);
  const attemptIds = new Set(attemptRows.map((r) => Number(r[0])));

  // Respostas: fica a primeira de cada pergunta na tentativa
  const given = new Map();
  let changedOutcome = 0;
  for (const r of await read("SELECT * FROM quiz_account ORDER BY id")) {
    if (!attemptIds.has(r.attempt_id)) { reject("quiz_account", r.id, "tentativa inexistente", r); continue; }
    if (!questionIds.has(r.question_id)) { reject("quiz_account", r.id, "pergunta inexistente", r); continue; }
    if (!correct.has(r.answer_id)) { reject("quiz_account", r.id, "resposta inexistente", r); continue; }
    const key = `${r.attempt_id}:${r.question_id}`;
    const kept = given.get(key);
    if (kept) {
      if (correct.get(kept.answer_id) !== correct.get(r.answer_id)) changedOutcome++;
      reject("quiz_account", r.id, "resposta repetida", r);
      continue;
    }
    given.set(key, r);
  }
  await insert("attempt_answers", ["attempt_id", "question_id", "answer_id", "created_at"],
    [...given.values()].map((r) => [r.attempt_id, r.question_id, r.answer_id, date(r.created_at) ?? FALLBACK_DATE]));

  // Log: mantém o registro mesmo sem aluno
  const logs = await read("SELECT * FROM log ORDER BY id");
  await insert("access_logs", ["id", "account_id", "page", "course_id", "lesson_id", "created_at"],
    logs.map((r) => [r.id, accountIds.has(r.account_id) ? r.account_id : null, r.page, positive(r.course_id), positive(r.class_id), date(r.date_added) ?? FALLBACK_DATE]));

  await insert("import_rejections", ["source_table", "source_id", "reason", "payload"], rejected);

  if (conflicts.length) {
    await dst.rollback();
    throw new Error(`Importação cancelada, nada foi gravado. ${conflicts.length} ID(s) do banco novo são de outro registro: ${conflicts.slice(0, 20).join(", ")}`);
  }
  await dst.commit();

  const summary = {};
  for (const [table, , reason] of rejected) summary[`${table}: ${reason}`] = (summary[`${table}: ${reason}`] ?? 0) + 1;
  console.log("Rejeitados:", summary);
  console.log("Respostas repetidas com resultado diferente (certo/errado):", changedOutcome);

  await src.end();
  await dst.end();
}

main().catch((e) => {
  console.error(e.code ?? "", e.sqlMessage ?? e.message);
  process.exit(1);
});
