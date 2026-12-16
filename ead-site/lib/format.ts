const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export const formatDateTime = (value: string | Date) => dateTime.format(new Date(value));

// Tempo curto: "agora", "5 min", "3 h", "2 d", "4 sem".
export function timeAgo(value: string | Date) {
  const min = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h`;
  if (min < 10080) return `${Math.floor(min / 1440)} d`;
  return `${Math.floor(min / 10080)} sem`;
}
