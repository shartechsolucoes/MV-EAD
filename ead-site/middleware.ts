import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/api-url";

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|img/|hotsite-img/|favicon.ico).*)"],
};

const REFRESH_MS = 60_000;
let domains = new Map<string, number>();
let checkedAt = 0;

// Domínios cadastrados no painel, relidos a cada minuto. Se a API falhar, mantém os últimos.
async function courseOf(host: string) {
  if (Date.now() - checkedAt > REFRESH_MS) {
    checkedAt = Date.now();
    try {
      const res = await fetch(`${API_URL}/hotsites/domains`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const json = (await res.json()) as { domains: { domain: string; courseId: number }[] };
        domains = new Map(json.domains.map((d) => [d.domain, d.courseId]));
      } else checkedAt = 0;
    } catch {
      checkedAt = 0;
    }
  }
  return domains.get(host);
}

const clean = (host: string) => host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");

/** Domínio de hotsite: a raiz mostra o curso; qualquer outra página vai para o domínio do EAD. */
export async function middleware(req: NextRequest) {
  const host = clean(req.headers.get("host") ?? "");
  const ead = process.env.EAD_URL;
  // O próprio EAD nunca vira hotsite, mesmo que alguém cadastre o domínio dele por engano.
  if (ead && clean(new URL(ead).host) === host) return NextResponse.next();

  const id = await courseOf(host);
  if (!id) return NextResponse.next();
  if (req.nextUrl.pathname === "/") return NextResponse.rewrite(new URL(`/hotsite/${id}`, req.url));
  if (!ead) return NextResponse.next();
  return NextResponse.redirect(new URL(req.nextUrl.pathname + req.nextUrl.search, ead));
}
