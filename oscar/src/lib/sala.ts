// Salas fechadas: entrar pelo nome da equipe (e, se tiver, setor e unidade) + a senha da sala, sem link.
//
// O nome e a senha geram (PBKDF2) uma chave e um tópico só daquela sala. Lá fica guardado, cifrado,
// o link da equipe. Sem a senha certa não dá nem para achar a sala, e salas de equipes diferentes
// nunca se misturam: cada uma tem a sua chave e os seus tópicos.
//
// Também fica aqui a lista de salas salvas neste celular.
import * as A from "./armazenamento.ts";
import { deUtf8, hex, juntar, utf8, type Bytes } from "./b64.ts";
import { normalizarSenha, NS, tokenDoEndereco } from "./celula.ts";
import * as C from "./crypto.ts";
import { Relay, RELAYS_PADRAO } from "./relay.ts";

export interface IdentidadeSala {
  celula: string;
  setor: string;
  unidade: string;
}

export interface DadosSala extends IdentidadeSala {
  /** link (token) da equipe */
  token: string;
  criadoEm: number;
  /** salas temporárias (criadas com a senha geral): depois disso ninguém mais entra */
  expiraEm?: number;
}

/** O que fica na configuração da equipe para os aparelhos reenviarem a sala aos relays. */
export interface SalaCfg extends IdentidadeSala {
  topico: string;
  env: C.Cifrado;
}

export const ITERACOES_SALA = 300_000;
export const MIN_SENHA_SALA = 6;
const TOPICO_SALA = new RegExp(`^${NS}/sala/[0-9a-f]{32}$`);

function normalizarCampo(s: string, prefixo: string): string {
  let n = s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  if (n.startsWith(prefixo) && n.length > prefixo.length) n = n.slice(prefixo.length);
  return n;
}

/** "Equipe Suporte", "Setor 2", "Unidade Matriz" = "suporte|2|matriz" (maiúsculas, acentos e espaços não importam). */
export function identidadeNormalizada(i: IdentidadeSala): string {
  return [
    normalizarCampo(i.celula, "celula"),
    normalizarCampo(i.setor, "setor"),
    normalizarCampo(i.unidade, "unidade"),
  ].join("|");
}

export const identidadeValida = (i: IdentidadeSala): boolean => normalizarCampo(i.celula, "celula").length >= 2;
export const senhaSalaValida = (s: string): boolean => normalizarSenha(s).length >= MIN_SENHA_SALA;

export function limparIdentidade(i: IdentidadeSala): IdentidadeSala {
  const l = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 50);
  return { celula: l(i.celula), setor: l(i.setor), unidade: l(i.unidade) };
}

/** Texto de exibição: "Suporte · Setor 2 · Matriz". */
export function detalheDaSala(i: Partial<IdentidadeSala>): string {
  const setor = i.setor?.trim();
  const unidade = i.unidade?.trim();
  return [
    setor ? (/^setor\b/i.test(setor) ? setor : `Setor ${setor}`) : "",
    unidade ? (/^unidade\b/i.test(unidade) ? unidade : `Unidade ${unidade}`) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export async function chaveDaSala(i: IdentidadeSala, senha: string): Promise<{ topico: string; chave: CryptoKey }> {
  const base = await crypto.subtle.importKey("raw", utf8(normalizarSenha(senha)), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: utf8(`${NS}|sala|${identidadeNormalizada(i)}`),
        iterations: ITERACOES_SALA,
      },
      base,
      256,
    ),
  ) as Bytes;
  const id = hex(await C.sha256(juntar(bits, utf8("|topico")))).slice(0, 32);
  return { topico: `${NS}/sala/${id}`, chave: await C.hkdfAes(bits, utf8(id), "sala") };
}

export function selarSala(chave: CryptoKey, topico: string, dados: DadosSala): Promise<C.Cifrado> {
  return C.cifrar(chave, utf8(JSON.stringify(dados)), topico);
}

const cifradoValido = (x: unknown): x is C.Cifrado =>
  !!x &&
  typeof x === "object" &&
  typeof (x as C.Cifrado).iv === "string" &&
  typeof (x as C.Cifrado).ct === "string" &&
  (x as C.Cifrado).ct.length < 20_000;

export async function abrirSala(chave: CryptoKey, topico: string, env: unknown): Promise<DadosSala | null> {
  if (!cifradoValido(env)) return null;
  try {
    const d = JSON.parse(deUtf8(await C.decifrar(chave, env, topico))) as Partial<DadosSala>;
    if (typeof d.token !== "string" || tokenDoEndereco(`#c=${d.token}`) !== d.token) return null;
    const texto = (s: unknown) => (typeof s === "string" ? s.slice(0, 50) : "");
    return {
      token: d.token,
      celula: texto(d.celula),
      setor: texto(d.setor),
      unidade: texto(d.unidade),
      criadoEm: typeof d.criadoEm === "number" ? d.criadoEm : 0,
      ...(typeof d.expiraEm === "number" && Number.isFinite(d.expiraEm) ? { expiraEm: d.expiraEm } : {}),
    };
  } catch {
    return null;
  }
}

export function salaCfgValida(s: unknown): s is SalaCfg {
  return (
    !!s &&
    typeof s === "object" &&
    typeof (s as SalaCfg).topico === "string" &&
    TOPICO_SALA.test((s as SalaCfg).topico) &&
    cifradoValido((s as SalaCfg).env)
  );
}

export type ResultadoBusca =
  { status: "achou"; dados: DadosSala } | { status: "expirou" } | { status: "nao-achou" } | { status: "sem-conexao" };

/** Procura a sala nos relays: a mensagem fica retida, então chega logo depois de conectar. */
export function buscarSala(
  topico: string,
  chave: CryptoKey,
  urls: string[] = RELAYS_PADRAO,
  opcoes: { espera?: number; limite?: number } = {},
): Promise<ResultadoBusca> {
  const espera = opcoes.espera ?? 4_500;
  const limite = opcoes.limite ?? 15_000;
  return new Promise((resolve) => {
    let feito = false;
    let timerEspera: ReturnType<typeof setTimeout> | undefined;
    const fim = (r: ResultadoBusca) => {
      if (feito) return;
      feito = true;
      clearTimeout(timerEspera);
      clearTimeout(timerLimite);
      relay.fechar();
      resolve(r);
    };
    const relay = new Relay(urls, {
      mensagem: (t, carga) => {
        if (t !== topico || !carga.length) return;
        let env: unknown;
        try {
          env = JSON.parse(deUtf8(carga));
        } catch {
          return;
        }
        void abrirSala(chave, topico, env).then((dados) => {
          if (dados)
            fim(dados.expiraEm && dados.expiraEm < Date.now() ? { status: "expirou" } : { status: "achou", dados });
        });
      },
      status: () => {},
      conectou: () => {
        if (!timerEspera) timerEspera = setTimeout(() => fim({ status: "nao-achou" }), espera);
      },
    });
    relay.inscrever([topico]);
    const timerLimite = setTimeout(() => fim({ status: timerEspera ? "nao-achou" : "sem-conexao" }), limite);
  });
}

// ---------------------------------------------------------------------------
// Salas salvas neste celular (só quando a pessoa escolhe "lembrar neste celular")

export interface SalaSalva {
  id: string;
  token: string;
  nome: string;
  detalhe: string;
  t: number;
  /** salas temporárias somem da lista (e deste celular) quando vencem */
  expiraEm?: number;
}

const CHAVE_SALAS = "salas";

export function salasSalvas(): SalaSalva[] {
  const l = A.ler<SalaSalva[]>(CHAVE_SALAS, true);
  const todas = Array.isArray(l) ? l.filter((s) => s && typeof s.id === "string" && typeof s.token === "string") : [];
  const vencidas = todas.filter((s) => typeof s.expiraEm === "number" && s.expiraEm < Date.now());
  if (vencidas.length) {
    for (const v of vencidas) A.apagarComeco(`c.${v.id}.`);
    A.gravar(
      CHAVE_SALAS,
      todas.filter((s) => !vencidas.includes(s)),
      true,
    );
  }
  return todas.filter((s) => !vencidas.includes(s)).sort((a, b) => b.t - a.t);
}

export function lembrarSala(s: Omit<SalaSalva, "t">): void {
  if (A.emModoSessao()) return;
  const outras = salasSalvas().filter((x) => x.id !== s.id);
  A.gravar(CHAVE_SALAS, [{ ...s, t: Date.now() }, ...outras].slice(0, 12), true);
}

/** Tira a sala da lista e apaga deste celular tudo o que era dela (jogador, cópias, acesso de organizador). */
export function esquecerSala(id: string): void {
  A.gravar(
    CHAVE_SALAS,
    salasSalvas().filter((x) => x.id !== id),
    true,
  );
  A.apagarComeco(`c.${id}.`);
}
