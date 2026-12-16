import { useEffect, useState, type FormEvent } from "react";
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import { FiBookOpen, FiBriefcase, FiCheckSquare, FiEye, FiEyeOff, FiGrid, FiKey, FiLock, FiLogOut, FiMessageCircle, FiSearch, FiUsers } from "react-icons/fi";
import { api, clearToken, getToken, setToken } from "./api";
import { Avatar } from "./Avatar";
import { useLoad } from "./useLoad";
import { CourseDetailPage, CoursesPage, LessonQuestionsPage } from "./pages/Content";
import { AccountsPage } from "./pages/Accounts";
import { CompaniesPage } from "./pages/Companies";
import { MessagesPage } from "./pages/Messages";
import { MyPasswordPage } from "./pages/MyPassword";
import { StudentGradesPage } from "./pages/StudentGradesPage";
import { SummaryPage } from "./pages/Summary";
import { RequestsPage, StudentDetailPage, StudentsPage } from "./pages/Students";

// Logo oficial, servida pelo site da Móveis de Valor.
const LOGO_URL = "https://www.moveisdevalor.com.br/assets/logo-moveis-de-valor.png";

function Login() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { token } = await api<{ token: string }>("/auth/login", "POST", { login: form.get("login"), password: form.get("password") });
      setToken(token);
      // A API é quem decide: conta que não é admin recebe 403 aqui.
      await api("/admin/reports/summary");
      navigate("/");
    } catch (err) {
      clearToken();
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="signin">
      <section className="signin-hero">
        <h2>Gerencie o EAD em um só lugar</h2>
        <p>Libere matrículas, organize cursos e acompanhe o desempenho dos alunos.</p>
      </section>

      <section className="signin-panel">
        <form className="signin-form" onSubmit={submit}>
          <div className="signin-logo"><img src={LOGO_URL} alt="Móveis de Valor" /><span className="brand-tag">EAD</span></div>
          <h1>Bem-vindo de volta</h1>
          <p className="signin-sub">Entre com sua conta de administrador</p>
          {error && <p className="alert" role="alert">{error}</p>}
          <input className="signin-input" name="login" placeholder="E-mail ou usuário" aria-label="E-mail ou usuário" autoComplete="username" required />
          <div className="signin-password">
            <input className="signin-input" name="password" type={showPassword ? "text" : "password"} placeholder="Senha" aria-label="Senha" autoComplete="current-password" required />
            <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
              {showPassword ? <FiEyeOff /> : <FiEye />}
            </button>
          </div>
          <button className="signin-submit" disabled={busy}>{busy ? "Entrando..." : "Entrar"}</button>
        </form>
      </section>
    </main>
  );
}

const navItems = [
  { to: "/", label: "Resumo", icon: FiGrid, end: true },
  { to: "/liberacoes", label: "Liberações", icon: FiCheckSquare },
  { to: "/mensagens", label: "Mensagens", icon: FiMessageCircle },
  { to: "/alunos", label: "Alunos", icon: FiUsers },
  { to: "/contas", label: "Contas", icon: FiKey },
  { to: "/empresas", label: "Empresas", icon: FiBriefcase },
  { to: "/cursos", label: "Cursos", icon: FiBookOpen },
];

function Shell() {
  const navigate = useNavigate();
  const { data } = useLoad<{ account: { name: string; imageId: number | null } }>(getToken() ? "/auth/me" : null);
  const inbox = useLoad<{ unread: number }>(getToken() ? `/admin/conversations?status=OPEN&page=1` : null);
  const unread = inbox.data?.unread ?? 0;
  const refreshUnread = inbox.reload;
  // Novas mensagens de alunos aparecem no menu sem recarregar a página.
  useEffect(() => {
    const timer = setInterval(() => void refreshUnread(), 60_000);
    return () => clearInterval(timer);
  }, [refreshUnread]);
  if (!getToken()) return <Navigate to="/login" replace />;

  const name = data?.account.name ?? "";

  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q")).trim();
    navigate(q ? `/alunos?q=${encodeURIComponent(q)}` : "/alunos");
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="sidebar-brand">
          <img src={LOGO_URL} alt="Móveis de Valor" />
          <span className="brand-tag">EAD</span>
        </NavLink>
        <nav className="sidebar-nav">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `sidebar-link${isActive ? " is-active" : ""}`}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {to === "/mensagens" && unread > 0 && <span className="nav-badge">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <Avatar name={name} imageId={data?.account.imageId} />
          <span className="topbar-userinfo">
            <span className="topbar-username">{name}</span>
            <span className="topbar-userrole">Administrador</span>
          </span>
          <Link className="topbar-logout is-key" to="/minha-senha" aria-label="Trocar minha senha" title="Trocar minha senha"><FiLock size={17} strokeWidth={1.8} /></Link>
          <button className="topbar-logout" aria-label="Sair" title="Sair" onClick={() => { clearToken(); navigate("/login"); }}>
            <FiLogOut size={17} strokeWidth={1.8} />
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <form className="top-search" role="search" onSubmit={search}>
            <FiSearch size={18} aria-hidden="true" />
            <input type="search" name="q" placeholder="Buscar alunos..." aria-label="Buscar alunos" />
          </form>
          <Link to="/mensagens" className="top-message" aria-label={unread ? `Mensagens, ${unread} não lidas` : "Mensagens"}>
            <FiMessageCircle size={20} />
            {unread > 0 && <span className="nav-badge">{unread}</span>}
          </Link>
        </header>
        <main className="content"><Outlet context={{ refreshUnread, name }} /></main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Shell />}>
          <Route index element={<SummaryPage />} />
          <Route path="liberacoes" element={<RequestsPage />} />
          <Route path="mensagens" element={<MessagesPage />} />
          <Route path="mensagens/:id" element={<MessagesPage />} />
          <Route path="alunos" element={<StudentsPage />} />
          <Route path="alunos/:id" element={<StudentDetailPage />} />
          <Route path="alunos/:id/notas" element={<StudentGradesPage />} />
          <Route path="contas" element={<AccountsPage />} />
          <Route path="empresas" element={<CompaniesPage />} />
          <Route path="minha-senha" element={<MyPasswordPage />} />
          <Route path="cursos" element={<CoursesPage />} />
          <Route path="cursos/:id" element={<CourseDetailPage />} />
          <Route path="aulas/:id/perguntas" element={<LessonQuestionsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
