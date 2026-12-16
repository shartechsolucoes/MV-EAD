const ADMIN_TYPE = 1;
const TUTOR_TYPE = 4;

/** Selo de destaque para admin e coordenador (marca na ficha ou tipo Tutor). Aluno comum não mostra nada. */
export function RoleBadge({ accountTypeId, coordinator }: { accountTypeId: number; coordinator?: boolean }) {
  if (accountTypeId === ADMIN_TYPE) return <span className="role-badge is-admin">Admin</span>;
  if (coordinator || accountTypeId === TUTOR_TYPE) return <span className="role-badge is-coord">Coordenador</span>;
  return null;
}

// eslint-disable-next-line react-refresh/only-export-components
export const isStaff = (a: { accountTypeId: number; coordinator?: boolean }) => a.accountTypeId === ADMIN_TYPE || a.accountTypeId === TUTOR_TYPE || Boolean(a.coordinator);
