import { PlanejadosArt } from "@/components/PlanejadosArt";
import type { ArtName } from "@/lib/hotsite";

const LABELS: Record<Exclude<ArtName, "planejados">, string> = {
  marceneiro: "Ilustração de uma bancada de marcenaria",
  gerente: "Ilustração de uma loja de móveis com gráfico de resultados",
  colchao: "Ilustração de uma cama com colchões e travesseiros",
  esg: "Ilustração de uma árvore, uma fábrica limpa e energia eólica",
};

function Marceneiro() {
  return (
    <>
      {/* Painel de ferramentas */}
      <rect x="70" y="40" width="500" height="210" rx="12" fill="#e9c38f" />
      <path d="M70 92h500M70 145h500M70 198h500" stroke="#d3a86d" strokeWidth="3" />
      <path d="M120 70h34v52h-34z" fill="#5468dc" /><path d="M132 122h10v86h-10z" fill="#8a4f24" />
      <path d="M196 74h84v26h-84z" fill="#6f7c86" /><path d="M280 76l26 10-26 12z" fill="#6f7c86" /><path d="M226 100h18v112h-18z" fill="#e4586c" />
      <path d="M342 92h150l26 46H342z" fill="#dfe6ea" /><path d="M342 138l11 12 11-12 11 12 11-12 11 12 11-12 11 12 11-12 11 12 11-12 11 12 11-12 11 12 11-12 11 12 11-12z" fill="#b9c4ca" />
      <path d="M318 84h44v66h-44a12 12 0 0 1-12-12V96a12 12 0 0 1 12-12z" fill="#f6a14a" /><rect x="322" y="104" width="22" height="28" rx="10" fill="#e9c38f" />
      <path d="M392 176h130v22H392z" fill="#ffe94d" /><path d="M404 176v10M418 176v14M432 176v10M446 176v14M460 176v10M474 176v14M488 176v10M502 176v14" stroke="#5f4a12" strokeWidth="3" />
      {/* Bancada */}
      <rect x="20" y="300" width="600" height="32" rx="6" fill="#c9803f" /><path d="M20 316h600" stroke="#a96530" strokeWidth="3" />
      <path d="M50 332h46v128H50zM544 332h46v128h-46z" fill="#a96530" /><rect x="96" y="392" width="448" height="26" fill="#8a4f24" />
      <rect x="330" y="332" width="190" height="60" rx="4" fill="#d4905a" /><path d="M400 362h50" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      {/* Peças sobre a bancada */}
      <path d="M60 278h170v22H60z" fill="#f0d3a6" /><path d="M76 256h170v22H76z" fill="#e0b87d" /><path d="M66 234h170v22H66z" fill="#f0d3a6" />
      <path d="M300 300v-34q0-12 12-12h82q22 0 30 46z" fill="#3f8c92" /><path d="M330 254v-22q16-16 32 0v22" fill="#2f7379" /><path d="M300 290h126" stroke="#2f7379" strokeWidth="4" />
      <path d="M470 300v-46h62v46z" fill="#7a52c4" /><path d="M484 254l-4-50M500 254v-62M516 254l6-46" stroke="#ffe94d" strokeWidth="8" strokeLinecap="round" />
      <path d="M262 300q-8-18 8-18t8-12q10-6 12 6t-8 24z" fill="#f6dcb4" />
      <path d="M130 460v-30h130v30zM150 430v-12h130v42" fill="#e0b87d" />
    </>
  );
}

function Gerente() {
  return (
    <>
      {/* Fachada */}
      <rect x="40" y="120" width="400" height="340" fill="#f4efe6" />
      <rect x="40" y="120" width="400" height="56" fill="#5468dc" /><path d="M150 148h180" stroke="#fff" strokeWidth="12" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d={`M${40 + i * 50} 176h50v34a25 25 0 0 1-50 0z`} fill={i % 2 ? "#fff" : "#e4586c"} />)}
      <rect x="64" y="256" width="214" height="172" rx="6" fill="#bfe3e4" />
      <rect x="306" y="256" width="104" height="204" rx="6" fill="#7a52c4" /><rect x="320" y="272" width="76" height="100" rx="4" fill="#cfe9ea" /><path d="M324 396v26" stroke="#ffe94d" strokeWidth="7" strokeLinecap="round" />
      {/* Sofá e luminária na vitrine */}
      <path d="M92 366q0-30 30-30h92q30 0 30 30v36H92z" fill="#f6a14a" /><path d="M78 376q0-14 14-14t14 14v12h124v-12q0-14 14-14t14 14v40H78z" fill="#dd7c33" /><path d="M92 416v12M244 416v12" stroke="#5f3d1a" strokeWidth="7" />
      <path d="M172 256v24" stroke="#3c4a66" strokeWidth="3" /><path d="M148 302a24 24 0 0 1 48 0z" fill="#ffe94d" />
      <path d="M40 428h400v32H40z" fill="#d8cdbb" /><rect x="306" y="428" width="104" height="32" fill="#7a52c4" />
      {/* Gráfico de resultados */}
      <path d="M460 360h44v100h-44z" fill="#d4709a" /><path d="M516 290h44v170h-44z" fill="#3f8c92" /><path d="M572 210h44v250h-44z" fill="#f6a14a" />
      <path d="M468 300l54-62 34 22 48-96" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" /><path d="M580 162l34-20 2 40z" fill="#fff" />
      {/* Troféu */}
      <path d="M204 40h72v22a36 36 0 0 1-72 0z" fill="#ffe94d" /><path d="M204 48h-18q0 30 24 32M276 48h18q0 30-24 32" fill="none" stroke="#e0b52a" strokeWidth="8" /><path d="M232 94h16v14h22v12h-60v-12h22z" fill="#e0b52a" />
      <path d="M480 460v-18h118v18z" fill="#1f2b4a" opacity=".14" />
    </>
  );
}

function Colchao() {
  return (
    <>
      {/* Cabeceira */}
      <path d="M30 460V160q0-60 60-60h130q60 0 60 60v300z" fill="#7a52c4" /><path d="M60 300V172q0-42 42-42h106q42 0 42 42v128z" fill="#9a77dd" />
      <circle cx="118" cy="176" r="6" fill="#5f3ba3" /><circle cx="192" cy="176" r="6" fill="#5f3ba3" /><circle cx="155" cy="216" r="6" fill="#5f3ba3" />
      {/* Colchões empilhados */}
      <rect x="60" y="404" width="550" height="46" rx="12" fill="#8a4f24" /><path d="M92 446v14M576 446v14" stroke="#5f3416" strokeWidth="16" />
      <rect x="56" y="340" width="556" height="68" rx="26" fill="#3f8c92" /><path d="M70 374h528" stroke="#bfe3e4" strokeWidth="5" strokeDasharray="14 12" />
      <rect x="56" y="270" width="556" height="74" rx="28" fill="#fff" /><path d="M72 307h524" stroke="#d4709a" strokeWidth="5" strokeDasharray="14 12" />
      {/* Manta */}
      <path d="M330 262h260q24 0 24 24v118q-142 26-284-4z" fill="#f6a14a" /><path d="M330 262h260q24 0 24 24v16q-150-22-284 0z" fill="#ffd9a8" /><path d="M390 330v66M460 332v74M530 332v72" stroke="#dd7c33" strokeWidth="5" strokeLinecap="round" />
      {/* Travesseiros */}
      <path d="M86 210q52-18 104 0q18 34 0 66q-52 14-104 0q-18-32 0-66z" fill="#f7b3bd" /><path d="M182 222q52-18 104 0q18 30 0 56q-52 14-104 0q-18-26 0-56z" fill="#8296f7" />
      {/* Lua, estrelas e luminária */}
      <path d="M470 60a62 62 0 1 0 54 92a50 50 0 1 1-54-92z" fill="#ffe94d" />
      <path d="M380 92l6 14 14 6-14 6-6 14-6-14-14-6 14-6zM570 70l5 12 12 5-12 5-5 12-5-12-12-5 12-5zM584 180l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" fill="#fff" />
    </>
  );
}

function Esg() {
  return (
    <>
      {/* Sol e turbinas */}
      <circle cx="520" cy="96" r="54" fill="#ffe94d" />
      {[[420, 130, 1], [560, 210, 0.7]].map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <path d="M-6 0h12l6 330h-24z" fill="#f4f7f5" /><path d="M0 0L-10-96Q4-100 8-4zM0 0l88 40q-4 14-92-30zM0 0l-78 56q-10-10 74-66z" fill="#fff" /><circle r="11" fill="#cfd8d3" />
        </g>
      ))}
      {/* Colinas */}
      <path d="M0 460v-60q140-70 300-20t340-30v110z" fill="#4fa57c" /><path d="M0 460v-30q200-50 360-10t280-16v56z" fill="#3f8c6a" />
      {/* Fábrica com painéis solares */}
      <path d="M300 420v-110l60-36v36l60-36v36l60-36v146z" fill="#f4efe6" /><path d="M300 310l60-36v36zM360 310l60-36v36zM420 310l60-36v36z" fill="#5468dc" /><path d="M318 301l30-9M378 301l30-9M438 301l30-9" stroke="#bcc7ff" strokeWidth="4" />
      <path d="M322 340h34v34h-34zM376 340h34v34h-34z" fill="#bfe3e4" /><path d="M430 346h34v74h-34z" fill="#dd7c33" />
      {/* Árvore */}
      <path d="M146 430l10-150-40-46 10-8 38 34 4-60h16l2 78 44-44 10 8-48 64 8 124z" fill="#8a4f24" />
      <circle cx="106" cy="170" r="66" fill="#4fa57c" /><circle cx="176" cy="106" r="80" fill="#5fbb8d" /><circle cx="248" cy="172" r="62" fill="#3f8c6a" /><circle cx="176" cy="190" r="56" fill="#4fa57c" />
      <circle cx="110" cy="158" r="13" fill="#e4586c" /><circle cx="176" cy="90" r="13" fill="#f6a14a" /><circle cx="236" cy="150" r="13" fill="#8296f7" /><circle cx="186" cy="178" r="13" fill="#d4709a" /><circle cx="140" cy="206" r="11" fill="#ffe94d" />
      {/* Folhas na base */}
      <path d="M40 440q-30-40 0-76q26 36 0 76zM66 442q0-46 42-60q8 42-42 60z" fill="#5fbb8d" /><path d="M560 450q-24-34 0-62q22 30 0 62zM580 452q2-36 36-48q6 36-36 48z" fill="#5fbb8d" />
    </>
  );
}

const SCENES = { marceneiro: Marceneiro, gerente: Gerente, colchao: Colchao, esg: Esg };

/** Ilustração do topo do hotsite. */
export function CourseArt({ name }: { name: ArtName }) {
  if (name === "planejados") return <PlanejadosArt />;
  const Scene = SCENES[name];
  return (
    <svg viewBox="0 0 640 460" preserveAspectRatio="xMidYMax meet" role="img" aria-label={LABELS[name]}>
      <Scene />
    </svg>
  );
}
