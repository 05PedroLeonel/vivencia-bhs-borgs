// Como mostrar o resultado de uma pergunta (barras, textos, nuvem, nota) e o ranking do quiz.
// Usado no celular de quem participa, no de quem organiza e no telão.
import { Check, Crown, Medal } from "lucide-react";
import { useMemo } from "react";
import type { Motor } from "../lib/motor";
import {
  pontosQuiz,
  respostaDe,
  resultadoDe,
  type Membro,
  type Pergunta,
  type Resposta,
  type Resultado,
  type Reuniao,
  type Vivo,
} from "../lib/vivencia";
import { estilo, Personagem } from "../ui/comum";
import { useMembros, useMotor, useVersaoDocs } from "../ui/contexto";

export const LETRAS = ["A", "B", "C", "D", "E", "F"];

/** Respostas de todo mundo numa pergunta (só quem organiza consegue ler). */
export function useRespostas(sessao: string | null, perguntaId: string | null): Array<{ membro: Membro; r: Resposta | null }> {
  const m = useMotor();
  const v = useVersaoDocs();
  const membros = useMembros();
  return useMemo(
    () => (sessao && perguntaId ? membros.map((membro) => ({ membro, r: respostaDe(m.doc(m.t.priv(membro.pid)), sessao, perguntaId) })) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m, v, membros, sessao, perguntaId],
  );
}

export function useResultadoAoVivo(p: Pergunta | null, sessao: string | null, certa?: number): Resultado | null {
  const respostas = useRespostas(sessao, p?.id ?? null);
  return useMemo(() => (p ? resultadoDe(p, respostas.map((x) => x.r), certa) : null), [p, respostas, certa]);
}

/** Pontos do quiz de cada pessoa na sessão (perguntas de quiz já abertas). */
export function calcularRanking(m: Motor, membros: Membro[], reuniao: Reuniao, vivo: Vivo, gab: Record<string, number>): Vivo["ranking"] {
  if (!vivo.sessao) return [];
  const quizzes = reuniao.perguntas.filter((p) => p.tipo === "quiz" && vivo.aberturas.has(p.id));
  if (!quizzes.length) return [];
  const linhas: Vivo["ranking"] = [];
  for (const x of membros) {
    const priv = m.doc(m.t.priv(x.pid));
    let pts = 0;
    let respondeu = false;
    for (const p of quizzes) {
      const r = respostaDe(priv, vivo.sessao, p.id);
      if (r) respondeu = true;
      pts += pontosQuiz(p, r, gab[p.id], vivo.aberturas.get(p.id) ?? 0);
    }
    if (respondeu) linhas.push({ pid: x.pid, nome: x.nome, pts });
  }
  return linhas.sort((a, b) => b.pts - a.pts || a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 30);
}

export function ResultadoView({ pergunta, resultado, grande }: { pergunta: Pergunta; resultado: Resultado; grande?: boolean }) {
  const p = pergunta;
  if ((p.tipo === "escolha" || p.tipo === "varias" || p.tipo === "quiz") && resultado.contagem) {
    const max = Math.max(1, ...resultado.contagem);
    const total = p.tipo === "varias" ? Math.max(1, resultado.total) : Math.max(1, resultado.contagem.reduce((a, b) => a + b, 0));
    return (
      <ul className={`barras ${grande ? "grande" : ""}`}>
        {p.opcoes.map((o, i) => {
          const n = resultado.contagem?.[i] ?? 0;
          const certa = resultado.certa === i;
          const errada = resultado.certa !== undefined && !certa;
          return (
            <li key={i} className={`${certa ? "certa" : ""} ${errada ? "apagada" : ""}`} style={estilo({ "--p": n / max })}>
              <span className="barra-letra">{certa ? <Check size={grande ? 28 : 16} strokeWidth={3} /> : LETRAS[i]}</span>
              <span className="barra-texto">{o}</span>
              <span className="barra-n">
                {n}
                <small>{Math.round((n / total) * 100)}%</small>
              </span>
            </li>
          );
        })}
      </ul>
    );
  }
  if (p.tipo === "texto") {
    const textos = resultado.textos ?? [];
    // No telão cabem 12; o resto fica no celular de quem organiza.
    const mostrar = grande ? textos.slice(0, 12) : textos;
    return textos.length ? (
      <>
        <ul className={`textos ${grande ? "grande" : ""}`}>
          {mostrar.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
        {textos.length > mostrar.length && (
          <p className="telao-texto">e mais {textos.length - mostrar.length} no celular de quem organiza</p>
        )}
      </>
    ) : (
      <p className="dica centro">Ninguém escreveu ainda.</p>
    );
  }
  if (p.tipo === "nuvem") {
    const palavras = resultado.palavras ?? [];
    if (!palavras.length) return <p className="dica centro">As palavras aparecem aqui.</p>;
    const max = palavras[0][1];
    // Ordem "no meio as maiores": alterna lados para a nuvem ficar redonda.
    const ordem: Array<[string, number]> = [];
    palavras.forEach((w, i) => (i % 2 ? ordem.push(w) : ordem.unshift(w)));
    return (
      <div className={`nuvem ${grande ? "grande" : ""}`}>
        {ordem.map(([w, n], i) => (
          <span key={w} className={`nuvem-palavra tom-${i % 4}`} style={estilo({ "--peso": 0.35 + 0.65 * (n / max) })} title={`${n}`}>
            {w}
          </span>
        ))}
      </div>
    );
  }
  if (p.tipo === "nota") {
    const notas = resultado.notas ?? [0, 0, 0, 0, 0];
    const max = Math.max(1, ...notas);
    return (
      <div className={`resultado-nota ${grande ? "grande" : ""}`}>
        <div className="nota-media">
          <strong>{(resultado.media ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
          <span>média de {resultado.total}</span>
        </div>
        <ul className="nota-colunas">
          {notas.map((n, i) => (
            <li key={i} style={estilo({ "--p": n / max })}>
              <span className="nota-coluna" />
              <b>{i + 1}</b>
              <small>{n}</small>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return null;
}

export function Ranking({ ranking, destaque, grande }: { ranking: Vivo["ranking"]; destaque?: string | null; grande?: boolean }) {
  const membros = useMembros();
  if (!ranking.length) return <p className="dica centro">Ainda sem pontos.</p>;
  return (
    <ol className={`ranking ${grande ? "grande" : ""}`}>
      {ranking.slice(0, grande ? 8 : 10).map((r, i) => {
        const x = membros.find((y) => y.pid === r.pid);
        return (
          <li key={r.pid} className={r.pid === destaque ? "voce" : ""}>
            <span className="ranking-pos">{i + 1}</span>
            <Personagem nome={x?.nome ?? r.nome} cor={x?.cor ?? "#1CE766"} foto={x?.foto} tamanho={grande ? 52 : 32} />
            <span className="ranking-nome">{x?.nome ?? r.nome}</span>
            <b>{r.pts.toLocaleString("pt-BR")}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** Pódio dos três primeiros (telão e fim da reunião). */
export function Podio({ ranking }: { ranking: Vivo["ranking"] }) {
  const membros = useMembros();
  const tres = ranking.slice(0, 3);
  const ordem = [tres[1], tres[0], tres[2]].filter(Boolean);
  return (
    <div className="podio">
      {ordem.map((r) => {
        const pos = ranking.indexOf(r) + 1;
        const x = membros.find((y) => y.pid === r.pid);
        return (
          <div key={r.pid} className={`podio-lugar lugar-${pos}`}>
            {pos === 1 ? <Crown className="podio-coroa" /> : <Medal className="podio-medalha" />}
            <Personagem nome={x?.nome ?? r.nome} cor={x?.cor ?? "#1CE766"} foto={x?.foto} tamanho={pos === 1 ? 110 : 84} />
            <strong>{x?.nome ?? r.nome}</strong>
            <span>{r.pts.toLocaleString("pt-BR")} pts</span>
            <div className="podio-degrau">{pos}º</div>
          </div>
        );
      })}
    </div>
  );
}
