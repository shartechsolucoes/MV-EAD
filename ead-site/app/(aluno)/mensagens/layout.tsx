import { InboxList, type InboxConversation } from "@/components/InboxList";
import { InboxShell } from "@/components/InboxShell";
import { load } from "@/lib/api";

// Caixa de entrada no estilo do Instagram: conversas à esquerda, conversa aberta à direita.
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const [{ conversations }, { account }] = await Promise.all([
    load<{ conversations: InboxConversation[] }>("/me/conversations"),
    load<{ account: { name: string } }>("/auth/me"),
  ]);

  return (
    <InboxShell side={<InboxList conversations={conversations} name={account.name.split(" ")[0]} />}>
      {children}
    </InboxShell>
  );
}
