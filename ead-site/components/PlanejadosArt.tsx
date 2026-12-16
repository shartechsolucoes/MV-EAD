/** Ilustração do hotsite: uma cozinha planejada, apoiada na base do topo. */
export function PlanejadosArt() {
  return (
    <svg viewBox="0 0 640 460" className="hs-scene" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Ilustração de uma cozinha planejada">
      <defs>
        <linearGradient id="pa-v" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8f63d6" /><stop offset="1" stopColor="#5f3ba3" /></linearGradient>
        <linearGradient id="pa-p" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f7b3bd" /><stop offset="1" stopColor="#d97a9c" /></linearGradient>
        <linearGradient id="pa-o" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f6a14a" /><stop offset="1" stopColor="#d9742a" /></linearGradient>
        <linearGradient id="pa-t" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7cc2c4" /><stop offset="1" stopColor="#3f8c92" /></linearGradient>
        <linearGradient id="pa-b" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8296f7" /><stop offset="1" stopColor="#4c5fd4" /></linearGradient>
      </defs>
      {/* Parede de azulejos e janela */}
      <g fill="#fff" opacity=".3">
        {[0, 1, 2].flatMap((r) => Array.from({ length: 10 }, (_, c) => <rect key={`${r}-${c}`} x={158 + c * 45} y={203 + r * 28} width="41" height="24" rx="3" />))}
      </g>
      {/* Torre com forno */}
      <rect x="20" y="70" width="120" height="390" rx="8" fill="url(#pa-v)" />
      <rect x="32" y="84" width="96" height="104" rx="5" fill="#a57fe3" />
      <rect x="32" y="200" width="96" height="92" rx="8" fill="#2e2446" />
      <rect x="44" y="226" width="72" height="52" rx="6" fill="#f6a14a" opacity=".75" />
      <path d="M44 214h72" stroke="#d8c7f5" strokeWidth="5" strokeLinecap="round" />
      <rect x="32" y="304" width="96" height="142" rx="5" fill="#a57fe3" />
      <path d="M116 118v34M116 350v40" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      {/* Aéreos */}
      <rect x="156" y="70" width="112" height="120" rx="8" fill="url(#pa-p)" />
      <path d="M212 70v120" stroke="#c4658a" strokeWidth="3" />
      <path d="M202 150v22M222 150v22" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="276" y="70" width="104" height="70" rx="8" fill="url(#pa-o)" />
      <path d="M312 126h32" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="388" y="70" width="112" height="120" rx="8" fill="url(#pa-t)" />
      <rect x="400" y="84" width="88" height="92" rx="5" fill="#d7f0ec" opacity=".55" />
      <path d="M400 130h88" stroke="#2f7379" strokeWidth="4" />
      <path d="M414 128v-22h16v22M440 128v-30h10v30M460 128v-18h16v18M412 174v-26h22v26M446 174v-18h30v18" fill="#fff" opacity=".9" />
      {/* Vapor da panela */}
      <path d="M304 232c-8-10 8-16 0-28M328 232c-8-10 8-16 0-28" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".7" />
      {/* Objetos sobre os armários */}
      <path d="M168 70V34h20v36zM192 70V22h16v48zM212 70V42h22v28z" fill="#4c5fd4" />
      <path d="M192 22h16v48h-16z" fill="#f6a14a" /><path d="M212 42h22v28h-22z" fill="#e4586c" />
      <path d="M412 70l-6-30h44l-6 30z" fill="#f4efe6" /><circle cx="416" cy="30" r="14" fill="#3f8c6a" /><circle cx="440" cy="28" r="16" fill="#4fa57c" /><circle cx="428" cy="14" r="14" fill="#3f8c6a" />
      <rect x="44" y="40" width="72" height="30" rx="6" fill="#f7b3bd" /><path d="M56 55h48" stroke="#c4658a" strokeWidth="4" strokeLinecap="round" />
      {/* Profundidade: luz na lateral e sombra sob os aéreos */}
      <path d="M156 190h112v8H156zM388 190h112v8H388z" fill="#1f3a38" opacity=".25" />
      <path d="M20 70h8v390h-8z" fill="#fff" opacity=".22" />
      {/* Coifa */}
      <path d="M302 140h52l18 50h-88z" fill="#e9edf0" />
      <rect x="276" y="188" width="104" height="10" rx="4" fill="#c9d2d6" />
      {/* Luminária */}
      <path d="M570 0v96" stroke="#fff" strokeWidth="3" opacity=".8" />
      <path d="M530 136a40 40 0 0 1 80 0z" fill="#ffe94d" />
      <circle cx="570" cy="140" r="10" fill="#fff8c4" />
      {/* Tampo e objetos */}
      <rect x="148" y="286" width="472" height="18" rx="6" fill="#f4efe6" />
      <path d="M286 286v-34h62v34z" fill="#e4586c" />
      <path d="M280 252h74M317 252v-12" stroke="#b83c52" strokeWidth="7" strokeLinecap="round" />
      <path d="M440 286v-30a16 16 0 0 1 32 0v6" fill="none" stroke="#e9edf0" strokeWidth="8" strokeLinecap="round" />
      <path d="M562 246c-30-14-34-46-22-62 18 12 26 36 22 62zM562 246c-4-40 8-66 28-74 8 28-4 58-28 74z" fill="#3f8c6a" />
      <path d="M544 286l-8-40h52l-8 40z" fill="#d9742a" />
      {/* Balcões */}
      <rect x="156" y="304" width="112" height="156" fill="url(#pa-b)" />
      <path d="M156 352h112M156 404h112" stroke="#3b4bb5" strokeWidth="3" />
      <path d="M196 328h32M196 378h32M196 432h32" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="268" y="304" width="120" height="156" fill="url(#pa-p)" />
      <path d="M328 304v156" stroke="#c4658a" strokeWidth="3" />
      <path d="M316 330v28M340 330v28" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="388" y="304" width="112" height="156" fill="url(#pa-o)" />
      <path d="M444 304v156" stroke="#b85f1c" strokeWidth="3" />
      <path d="M432 330v28M456 330v28" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="500" y="304" width="112" height="156" fill="url(#pa-t)" />
      <path d="M500 382h112" stroke="#2f7379" strokeWidth="3" />
      <path d="M540 342h32M540 420h32" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M148 304h472v10H148z" fill="#1f2b4a" opacity=".2" />
    </svg>
  );
}
