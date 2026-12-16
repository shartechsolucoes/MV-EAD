import { RichText } from "@/components/RichText";
import { load } from "@/lib/api";

const TERMS_PAGE_ID = 6;

export const metadata = { title: "Termo de uso | EAD Móveis de Valor" };

export default async function TermsPage() {
  const { page } = await load<{ page: { title: string; content: string | null } }>(`/pages/${TERMS_PAGE_ID}`);

  return (
    <main className="container">
      <div className="card">
        <h1>Termo de uso</h1>
        <RichText html={page.content} />
      </div>
    </main>
  );
}
