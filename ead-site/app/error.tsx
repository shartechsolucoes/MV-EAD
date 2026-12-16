"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="auth">
      <div className="card">
        <h1>Não foi possível carregar</h1>
        <p>Tente novamente em alguns instantes.</p>
        <button className="button" onClick={reset}>Tentar de novo</button>
      </div>
    </main>
  );
}
