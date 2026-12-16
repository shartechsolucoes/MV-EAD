"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { IconType } from "react-icons";
import { FiAward, FiBookOpen, FiCheckSquare, FiHelpCircle, FiPlayCircle, FiSmile, FiUser } from "react-icons/fi";

const OPEN_EVENT = "ead:guia";

const STEPS: { icon: IconType; title: string; text: string; target?: string }[] = [
  { icon: FiSmile, title: "Bem-vindo ao novo EAD", text: "O sistema mudou. Em poucos passos você aprende a usar. Seus cursos, notas e aulas feitas continuam aqui." },
  { icon: FiBookOpen, title: "Meus cursos", text: "No menu de cima (em destaque), Meus cursos mostra os cursos liberados para você, com o seu progresso. Clique em Continuar para voltar de onde parou. Em Catálogo você vê os outros cursos.", target: '.app-topnav a[href="/cursos"], .app-topnav a[href="/catalogo"]' },
  { icon: FiPlayCircle, title: "Aulas", text: "Abra o curso, escolha a aula e assista. Algumas aulas podem ficar bloqueadas até você atingir a média ou até a data de liberação." },
  { icon: FiCheckSquare, title: "Avaliações", text: "Depois da aula, faça a avaliação. Você tem 3 tentativas e vale a maior nota. Fazer a avaliação marca a aula como concluída." },
  { icon: FiAward, title: "Certificado", text: "Para receber o certificado é preciso alcançar a média do curso. Avaliação não feita conta como zero." },
  { icon: FiUser, title: "Minha conta", text: "No canto de cima (em destaque) ficam os seus dados: nome, foto e informações da conta.", target: ".app-user" },
  { icon: FiHelpCircle, title: "Precisa de ajuda?", text: "No menu lateral (em destaque) você encontra Mensagens, Ajuda, Trocar senha e Suporte. Este guia pode ser visto de novo na tela Ajuda.", target: ".rail .rail-group:first-child" },
];

type Box = { top: number; left: number; width: number; height: number };

/** Caixa que envolve os elementos do passo; null se não estiverem visíveis (ex.: menu escondido no celular). */
function measure(selector?: string): Box | null {
  if (!selector) return null;
  const rects = [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  if (!rects.length) return null;
  const pad = 6;
  const top = Math.min(...rects.map((r) => r.top)) - pad;
  const left = Math.min(...rects.map((r) => r.left)) - pad;
  return { top, left, width: Math.max(...rects.map((r) => r.right)) + pad - left, height: Math.max(...rects.map((r) => r.bottom)) + pad - top };
}

/** Guia mostrado no primeiro acesso. A marca de "já visto" fica neste navegador, por conta. */
export function WelcomeTour({ accountId, auto }: { accountId: number; auto: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const key = `ead-guia-visto-${accountId}`;
  const target = STEPS[step].target;

  // Destaca no menu o item do passo atual e acompanha mudanças de tamanho da tela.
  useLayoutEffect(() => {
    const update = () => setBox(dialog.current?.open ? measure(target) : null);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [target, step]);

  useEffect(() => {
    const open = () => {
      if (!dialog.current?.open) dialog.current?.showModal();
      setStep(0);
      setBox(measure(STEPS[0].target));
    };
    window.addEventListener(OPEN_EVENT, open);
    try {
      if (auto && !localStorage.getItem(key)) open();
    } catch {
      // Navegador sem armazenamento: o guia só abre pela tela Ajuda.
    }
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, [auto, key]);

  function seen() {
    if (!auto) return;
    try {
      localStorage.setItem(key, "1");
    } catch {}
  }

  const { icon: Icon, title, text } = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <dialog ref={dialog} className={box ? "tour has-spot" : "tour"} aria-labelledby="tour-title" onClose={() => { seen(); setBox(null); }}>
      {box && <span className="tour-spot" aria-hidden="true" style={box} />}
      <div className="tour-card">
      <span className="tour-icon" aria-hidden="true"><Icon size={30} /></span>
      <h2 id="tour-title">{title}</h2>
      <p aria-live="polite">{text}</p>
      <div className="tour-dots" aria-label={`Passo ${step + 1} de ${STEPS.length}`}>
        {STEPS.map((s, i) => <span key={s.title} className={i === step ? "is-on" : undefined} />)}
      </div>
      <div className="tour-actions">
        <button type="button" className="tour-skip" onClick={() => dialog.current?.close()}>Pular</button>
        {step > 0 && <button type="button" className="button tour-back" onClick={() => setStep(step - 1)}>Voltar</button>}
        <button type="button" className="button" onClick={() => (last ? dialog.current?.close() : setStep(step + 1))}>{last ? "Começar" : "Próximo"}</button>
      </div>
      </div>
    </dialog>
  );
}

export function OpenTourButton() {
  return <button type="button" className="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>Ver o guia de uso</button>;
}
