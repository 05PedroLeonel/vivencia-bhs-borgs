// Para onde o site vai: abrir uma sala, voltar ao início, quais relays usar.
// Também liga o modo de armazenamento desta aba antes de qualquer leitura.
import * as A from "../lib/armazenamento";
import { abrirToken, tokenDoEndereco, type Celula } from "../lib/celula";
import { conferirLider, type ResultadoLider } from "../lib/lideres";
import { CELULA_PADRAO } from "../lib/padrao";
import { RELAYS_PADRAO } from "../lib/relay";

const LOCAL = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const PARAMS = new URLSearchParams(window.location.search);
// Em localhost dá para simular vários aparelhos no mesmo navegador (?perfil=2) e usar um relay local.
if (LOCAL && PARAMS.get("perfil")) A.definirPrefixo(`bhsoscar[${PARAMS.get("perfil")}]`);
A.iniciarModo();

export function relays(): string[] {
  const teste = LOCAL ? PARAMS.get("relay") : null;
  if (teste) {
    const lista = teste.split(",").filter((u) => /^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/mqtt$/.test(u));
    if (lista.length) return lista.slice(0, 2);
  }
  return RELAYS_PADRAO;
}

/**
 * Equipe do botão "Entrar como membro"; as senhas de organizador dela valem no "Sou organizador" da página inicial
 * e liberam o "Criar sala". Em localhost dá para testar com outra equipe: ?padrao=<token>.
 */
export function celulaPadrao(): { nome: string; token: string } | null {
  const teste = LOCAL ? PARAMS.get("padrao") : null;
  if (teste && tokenDoEndereco(`#c=${teste}`) === teste) return { nome: "Equipe de teste", token: teste };
  return CELULA_PADRAO;
}

/**
 * Confere a senha nos cofres da equipe padrão (senhas pessoais e senha geral). Não grava nada.
 * Usada no "Sou organizador" e no "Criar sala" da página inicial, e para avisar quem digita a senha pessoal
 * ou a geral no "Sou organizador" de uma sala criada (lá vale a senha de organizador da sala).
 */
export async function conferirNaPadrao(senha: string): Promise<{ celula: Celula | null; r: ResultadoLider }> {
  const padrao = celulaPadrao();
  if (!padrao) return { celula: null, r: { status: "sem-config" } };
  const celula = await abrirToken(padrao.token);
  return { celula, r: await conferirLider(celula, senha, relays(), document.baseURI) };
}

/** Esta sala é a equipe padrão? (Nela o painel abre com a senha pessoal; nas salas criadas, com a senha de organizador da sala.) */
export function ehCelulaPadrao(token: string): boolean {
  return celulaPadrao()?.token === token;
}

/** Abre uma sala. lembrar = false: nada fica neste celular depois que a aba fechar. */
export function irParaSala(token: string, lembrar: boolean): void {
  A.usarSessao(!lembrar);
  A.gravar("celula", token);
  history.replaceState(null, "", `${window.location.pathname}${window.location.search}#c=${token}`);
  window.location.reload();
}

/** Abre o telão (projetor) desta sala: só assiste, não entra como participante. */
export function abrirTelao(token: string): void {
  history.replaceState(null, "", `${window.location.pathname}${window.location.search}#c=${token}&telao=1`);
  window.location.reload();
}

/** Volta para o início (a sala continua na lista, se foi lembrada). */
export function irParaInicio(): void {
  A.apagar("celula");
  history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  window.location.reload();
}
