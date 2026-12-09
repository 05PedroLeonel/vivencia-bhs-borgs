// Quem é organizador para o site: quem tem uma das senhas de organizador da equipe padrão
// (as mesmas do botão "Sou organizador"). Vale para o "Sou organizador" da página inicial e para o
// "Criar sala": só organizadores criam salas.
// A senha geral (ex.: a de "organizador central", que muita gente pode saber) também cria salas,
// mas só temporárias, e não abre o painel da equipe padrão.
//
// A conferência acontece no próprio aparelho: junta a configuração da equipe (gênese publicada no site,
// cópia deste celular e relays), confere a assinatura dos organizadores e tenta a senha nos cofres.
// Conferir não grava nada: quem só confere a senha para criar uma sala não vira organizador da equipe padrão.
// Sem servidor, isto é uma trava do site: barra o uso normal, não alguém que monte as mensagens à mão.
import * as A from "./armazenamento.ts";
import { b64u, deUtf8 } from "./b64.ts";
import {
  abrirAlgumCofre,
  abrirAlgumCofreGeral,
  chaveDaCelula,
  cofresDe,
  cofresGeraisDe,
  type Celula,
  type ChavesPublicasLider,
  type SegredosLider,
} from "./celula.ts";
import * as C from "./crypto.ts";
import { mesclar, valor, type Doc } from "./doc.ts";
import { abrirEnvelope, envelopeValido, verificarEnvelope } from "./envelope.ts";
import { Relay } from "./relay.ts";
import { topicos } from "./topicos.ts";

export type ResultadoLider =
  | { status: "ok"; segredos: SegredosLider; indice: number }
  | { status: "geral" }
  | { status: "senha" }
  | { status: "sem-config" };

/** Abre os envelopes de configuração que forem desta equipe e assinados pelos organizadores dela, e junta todos. */
export async function configuracaoDe(celula: Celula, envelopes: unknown[]): Promise<Doc | null> {
  const chave = await chaveDaCelula(celula);
  const topico = topicos(celula.base).cfg;
  let junto: Doc | null = null;
  for (const env of envelopes) {
    try {
      if (!envelopeValido(env)) continue;
      const doc = await abrirEnvelope(topico, env, chave);
      if (!doc) continue;
      const lk = valor<ChavesPublicasLider>(doc, "lkeys");
      if (!lk?.sig?.x || !lk.dh?.x) continue;
      if (b64u((await C.impressaoDigital(lk.sig)).slice(0, 16)) !== b64u(celula.fp)) continue;
      const ver = await C.importarAssinaturaPub(lk.sig);
      if (!ver || !(await verificarEnvelope(topico, env, ver))) continue;
      junto = junto ? mesclar(junto, doc).doc : doc;
    } catch {
      /* envelope estragado ou de outra equipe: ignora */
    }
  }
  return junto;
}

/** Tenta a senha nos cofres da configuração (uma senha por organizador). */
export async function senhaDeLider(celula: Celula, cfg: Doc | null, senha: string): Promise<ResultadoLider> {
  const cofres = cofresDe(cfg ?? undefined);
  const lk = valor<ChavesPublicasLider>(cfg ?? undefined, "lkeys");
  if (!cfg || !cofres.length || !lk) return { status: "sem-config" };
  const r = await abrirAlgumCofre(celula, cofres, senha, lk);
  if (r) return { status: "ok", segredos: r.segredos, indice: r.indice };
  return (await abrirAlgumCofreGeral(celula, cofresGeraisDe(cfg), senha)) ? { status: "geral" } : { status: "senha" };
}

/** Mensagens retidas de um tópico nos relays (no máximo uma por relay). */
function retidos(topico: string, urls: string[], espera = 1_200, limite = 4_000): Promise<unknown[]> {
  return new Promise((resolve) => {
    const achados: unknown[] = [];
    let feito = false;
    let timerEspera: ReturnType<typeof setTimeout> | undefined;
    const fim = () => {
      if (feito) return;
      feito = true;
      clearTimeout(timerEspera);
      clearTimeout(timerLimite);
      relay.fechar();
      resolve(achados);
    };
    const relay = new Relay(urls, {
      mensagem: (t, carga) => {
        if (t !== topico || !carga.length) return;
        try {
          achados.push(JSON.parse(deUtf8(carga)));
        } catch {
          return;
        }
        if (achados.length >= urls.length) fim();
      },
      status: () => {},
      conectou: () => {
        if (!timerEspera) timerEspera = setTimeout(fim, espera);
      },
    });
    relay.inscrever([topico]);
    const timerLimite = setTimeout(fim, limite);
  });
}

let memoria: { id: string; cfg: Doc; t: number } | null = null;

/** Configuração mais nova da equipe: gênese do site + cópia deste celular + relays. */
export async function configuracaoAtual(celula: Celula, urls: string[], base: string): Promise<Doc | null> {
  if (memoria && memoria.id === celula.id && Date.now() - memoria.t < 60_000) return memoria.cfg;
  const topico = topicos(celula.base).cfg;
  const [genese, dosRelays] = await Promise.all([
    fetch(new URL(`celulas/${celula.id}.json`, base), { cache: "no-cache" })
      .then((r) => (r.ok ? (r.json() as Promise<{ docs?: { cfg?: unknown } }>) : null))
      .then((g) => g?.docs?.cfg)
      .catch(() => undefined),
    retidos(topico, urls),
  ]);
  const local = A.ler<Record<string, { env?: unknown }>>(`c.${celula.id}.brutos`)?.[topico]?.env;
  const cfg = await configuracaoDe(celula, [genese, local, ...dosRelays]);
  if (cfg) memoria = { id: celula.id, cfg, t: Date.now() };
  return cfg;
}

/** A senha é de um organizador da equipe? Não muda nada neste aparelho. */
export async function conferirLider(
  celula: Celula,
  senha: string,
  urls: string[],
  base: string,
): Promise<ResultadoLider> {
  return senhaDeLider(celula, await configuracaoAtual(celula, urls, base), senha);
}
