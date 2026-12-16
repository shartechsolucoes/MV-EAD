import { formatPhone, maskPhone } from "./phone";
import { useLoad } from "./useLoad";

const KEYS = ["birthday", "cpf", "phone", "cell", "cep", "address", "addressNumber", "complement", "district", "city", "stateId", "store", "referralSource"] as const;
type Key = (typeof KEYS)[number];
export type Profile = Record<Key, string | null> & { sex: number | null };

const REFERRAL: Record<string, string> = { S: "Site", E: "E-mail", T: "Telefone", A: "Amigo" };

// Campos vazios viram null.
// eslint-disable-next-line react-refresh/only-export-components
export function profileBody(f: FormData) {
  return { sex: Number(f.get("sex")) || null, ...Object.fromEntries(KEYS.map((k) => [k, String(f.get(k) ?? "").trim() || null])) };
}

// Empresas já cadastradas, como sugestão: o campo é texto livre.
export function StoreList({ id }: { id: string }) {
  const { data } = useLoad<{ stores: string[] }>("/admin/stores");
  return <datalist id={id}>{data?.stores.map((s) => <option key={s} value={s} />)}</datalist>;
}

export function ProfileFields({ value }: { value?: Profile }) {
  const { data, error } = useLoad<{ states: { id: string; name: string }[] }>("/admin/states");
  const states = data?.states ?? [];
  const referral = value?.referralSource ?? "";
  const text = (label: string, name: Key, max: number) => (
    <label className="field"><span>{label}</span><input name={name} maxLength={max} defaultValue={value?.[name] ?? ""} /></label>
  );
  // Máscara (35) 99999-9999 enquanto digita; o valor antigo aparece já formatado.
  const phoneInput = (label: string, name: "phone" | "cell") => (
    <label className="field">
      <span>{label}</span>
      <input name={name} type="tel" inputMode="numeric" maxLength={15} placeholder="(00) 00000-0000" defaultValue={maskPhone(formatPhone(value?.[name] ?? ""))} onInput={(e) => { e.currentTarget.value = maskPhone(e.currentTarget.value); }} />
    </label>
  );
  return (
    <>
      <div className="columns">
        {text("CPF", "cpf", 16)}
        <label className="field"><span>Nascimento</span><input name="birthday" type="date" defaultValue={value?.birthday?.slice(0, 10) ?? ""} /></label>
        <label className="field">
          <span>Sexo</span>
          <select name="sex" defaultValue={value?.sex ?? ""}>
            <option value="">Não informado</option>
            <option value="1">Feminino</option>
            <option value="2">Masculino</option>
          </select>
        </label>
        {phoneInput("Telefone", "phone")}
        {phoneInput("Celular", "cell")}
        <label className="field"><span>Empresa / loja</span><input name="store" maxLength={200} list="profile-stores" defaultValue={value?.store ?? ""} /></label>
        <StoreList id="profile-stores" />
        <label className="field">
          <span>Como nos conheceu</span>
          <select name="referralSource" defaultValue={referral}>
            <option value="">Não informado</option>
            {Object.entries(REFERRAL).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            {referral && !REFERRAL[referral] && <option value={referral}>{referral}</option>}
          </select>
        </label>
      </div>
      <h3>Endereço</h3>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="columns">
        {text("CEP", "cep", 12)}
        {text("Endereço", "address", 200)}
        {text("Número", "addressNumber", 10)}
        {text("Complemento", "complement", 200)}
        {text("Bairro", "district", 200)}
        {text("Cidade", "city", 50)}
        <label className="field">
          <span>Estado</span>
          {/* Enquanto a lista carrega, mantém o estado atual para não ser apagado ao salvar. */}
          <select key={states.length} name="stateId" defaultValue={value?.stateId ?? ""}>
            <option value="">Não informado</option>
            {value?.stateId && !states.some((s) => s.id === value.stateId) && <option value={value.stateId}>{value.stateId}</option>}
            {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      </div>
    </>
  );
}
