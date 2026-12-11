/** Guarda o token de convite entre o link recebido e o login (inclusive Google). */
const CHAVE = "qm-convite";

function disponivel(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function guardarConviteDaUrl(): void {
  if (!disponivel()) return;
  const token = new URLSearchParams(window.location.search).get("convite");
  if (token && /^[A-Za-z0-9]{16,128}$/.test(token)) window.localStorage.setItem(CHAVE, token);
}

export function lerConvite(): string | null {
  if (!disponivel()) return null;
  return window.localStorage.getItem(CHAVE);
}

export function limparConvite(): void {
  if (!disponivel()) return;
  window.localStorage.removeItem(CHAVE);
}
