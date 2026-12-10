// Amigo oculto e amigolate: inscrição com lista de desejos, sorteio secreto (cada um vê só quem
// tirou, no próprio celular) e a revelação no telão, um por vez.
import { Eye, EyeOff, Gift, Lock, LockOpen, MonitorPlay, PartyPopper, Play, Plus, RotateCcw, Shuffle, SkipForward } from "lucide-react";
import { useEffect, useState } from "react";
import * as Acoes from "../lib/acoes";
import { embaralhar, quemTirou, type Amigo as TAmigo, type Membro, type TipoAmigo } from "../lib/vivencia";
import { Cabecalho, Confirmar, Personagem, primeiroNome, useAvisar, Vazio } from "../ui/comum";
import { ZerarPagina } from "../ui/zerar";
import { useAmigo, useEu, useMembros, useMotor, useOrganizador, usePalco, useVersaoDocs } from "../ui/contexto";
import { confete, tocar, vibrar } from "../ui/efeitos";

const nomeDo = (a: TAmigo) => (a.tipo === "amigolate" ? "Amigolate" : "Amigo oculto");
const rotuloDesejos = (a: TAmigo) => (a.tipo === "amigolate" ? "Chocolates que você gosta" : "Ideias de presente");

export function Amigo({ voltar }: { voltar: () => void }) {
  const org = useOrganizador();
  const a = useAmigo();
  return (
    <div className="pagina">
      <Cabecalho titulo={a.evento ? nomeDo(a) : "Amigo oculto"} sub="Sorteio secreto: cada um vê só quem tirou" voltar={voltar} />
      {org ? <OrganizarAmigo /> : <AmigoMembro />}
      {org && a.evento && <ZerarAmigo nome={nomeDo(a)} />}
    </div>
  );
}

function ZerarAmigo({ nome }: { nome: string }) {
  const m = useMotor();
  return (
    <ZerarPagina
      rotulo={`Zerar ${nome.toLowerCase()}`}
      titulo={`Zerar ${nome.toLowerCase()}?`}
      explica="Apaga este evento: as inscrições, as listas de desejos e o sorteio. Depois dá para criar um novo."
      feito={`${nome} zerado.`}
      aoZerar={() => Acoes.zerarAmigo(m)}
    />
  );
}

function InfoEvento({ a }: { a: TAmigo }) {
  if (!a.valor && !a.data && !a.obs) return null;
  return (
    <div className="info-evento">
      {a.valor && (
        <span>
          <small>Valor</small>
          <b>{a.valor}</b>
        </span>
      )}
      {a.data && (
        <span>
          <small>Quando</small>
          <b>{a.data}</b>
        </span>
      )}
      {a.obs && <p>{a.obs}</p>}
    </div>
  );
}

function Participantes({ lista }: { lista: Membro[] }) {
  if (!lista.length) return <p className="dica">Ninguém entrou ainda.</p>;
  return (
    <ul className="rostos">
      {lista.map((x) => (
        <li key={x.pid} title={x.nome}>
          <Personagem nome={x.nome} cor={x.cor} foto={x.foto} tamanho={40} />
          <span>{primeiroNome(x.nome)}</span>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ membro

function AmigoMembro() {
  const m = useMotor();
  useVersaoDocs();
  const a = useAmigo();
  const eu = useEu();
  const membros = useMembros();
  const participantes = membros.filter((x) => x.amigo.participa);
  if (!a.evento) return <Vazio titulo="Nenhum amigo oculto agora" texto="Quando quem organiza abrir, você entra por aqui." />;
  const tirouPid = eu && a.sorteio ? quemTirou(m.doc(m.t.lider(eu.pid)), a.sorteio.rodada) : null;
  const tirou = tirouPid ? (membros.find((x) => x.pid === tirouPid) ?? null) : null;
  return (
    <>
      <InfoEvento a={a} />
      {a.sorteio ? (
        tirou ? (
          <QuemTirei membro={tirou} a={a} />
        ) : eu?.amigo.participa ? (
          <div className="cartao centro">
            <p className="dica">O sorteio foi feito. O seu resultado está chegando…</p>
          </div>
        ) : (
          <div className="cartao centro">
            <p className="dica">O sorteio foi feito com {a.sorteio.n} pessoas e você não estava na lista.</p>
          </div>
        )
      ) : a.aberto ? (
        <Inscricao a={a} />
      ) : (
        <div className="cartao centro">
          <p className="dica">As inscrições estão fechadas. O sorteio sai daqui a pouco.</p>
        </div>
      )}
      {a.revelar && a.revelar.i > 0 && <Revelados a={a} membros={membros} />}
      <section className="secao">
        <h2>Participando ({participantes.length})</h2>
        <Participantes lista={participantes} />
      </section>
    </>
  );
}

function Inscricao({ a }: { a: TAmigo }) {
  const m = useMotor();
  const eu = useEu();
  const avisar = useAvisar();
  const [desejos, setDesejos] = useState<string[]>(() => {
    const d = [...(eu?.amigo.desejos ?? [])];
    while (d.length < 3) d.push("");
    return d;
  });
  const participa = !!eu?.amigo.participa;
  const salvar = (entrar: boolean) => {
    Acoes.participarAmigo(m, entrar, desejos);
    tocar(entrar ? "conquista" : "toque");
    if (entrar) vibrar([30, 40, 60]);
    avisar({ texto: entrar ? (participa ? "Lista atualizada." : "Você está dentro!") : "Você saiu do sorteio.", tipo: "ok" });
  };
  return (
    <section className={`cartao inscricao ${participa ? "dentro" : ""}`}>
      <h2>{participa ? "Você está participando" : "Quer participar?"}</h2>
      <p className="dica">{rotuloDesejos(a)} (opcional): ajuda quem te tirar.</p>
      {desejos.map((d, i) => (
        <input
          key={i}
          value={d}
          maxLength={80}
          placeholder={a.tipo === "amigolate" ? ["Ex.: chocolate meio amargo", "Ex.: bombom de morango", "Ex.: barra com amendoim"][i] : ["Ex.: livro", "Ex.: caneca", "Ex.: algo de café"][i]}
          aria-label={`${rotuloDesejos(a)} ${i + 1}`}
          onChange={(e) => setDesejos(desejos.map((x, j) => (j === i ? e.target.value : x)))}
        />
      ))}
      <button className="botao primario largo" onClick={() => salvar(true)}>
        <Gift size={18} /> {participa ? "Salvar minha lista" : "Quero participar"}
      </button>
      {participa && (
        <button className="botao fantasma pequeno" onClick={() => salvar(false)}>
          Sair do sorteio
        </button>
      )}
    </section>
  );
}

function QuemTirei({ membro, a }: { membro: Membro; a: TAmigo }) {
  const [ver, setVer] = useState(false);
  useEffect(() => {
    if (!ver) return;
    const t = setTimeout(() => setVer(false), 15_000);
    return () => clearTimeout(t);
  }, [ver]);
  return (
    <section className={`cartao quem-tirei ${ver ? "aberto" : ""}`}>
      {ver ? (
        <>
          <p className="sobretitulo">Você tirou</p>
          <Personagem nome={membro.nome} cor={membro.cor} foto={membro.foto} tamanho={96} />
          <h2>{membro.nome}</h2>
          {membro.amigo.desejos.length > 0 && (
            <div className="desejos">
              <small>{a.tipo === "amigolate" ? "Chocolates que gosta" : "Ideias de presente"}</small>
              <ul>
                {membro.amigo.desejos.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          <button className="botao fantasma pequeno" onClick={() => setVer(false)}>
            <EyeOff size={16} /> Esconder
          </button>
        </>
      ) : (
        <>
          <Gift size={40} />
          <h2>Seu sorteio chegou</h2>
          <p className="dica">Confira longe dos curiosos. Some sozinho em 15 segundos.</p>
          <button
            className="botao primario largo"
            onClick={() => {
              setVer(true);
              tocar("conquista");
              vibrar(40);
            }}
          >
            <Eye size={18} /> Ver quem eu tirei
          </button>
        </>
      )}
    </section>
  );
}

/** Pares já revelados no telão (a ordem segue a roda: quem foi tirado revela o próximo). */
function paresRevelados(a: TAmigo): Array<[string, string]> {
  if (!a.revelar) return [];
  const o = a.revelar.ordem;
  const out: Array<[string, string]> = [];
  for (let k = 0; k < Math.min(a.revelar.i, o.length); k++) out.push([o[k], o[(k + 1) % o.length]]);
  return out;
}

function Revelados({ a, membros }: { a: TAmigo; membros: Membro[] }) {
  const nome = (pid: string) => membros.find((x) => x.pid === pid)?.nome ?? "?";
  return (
    <section className="secao">
      <h2>Revelados</h2>
      <ul className="pares">
        {paresRevelados(a).map(([de, para]) => (
          <li key={de}>
            <b>{nome(de)}</b> tirou <b>{nome(para)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ organizador

function OrganizarAmigo() {
  const m = useMotor();
  useVersaoDocs();
  const avisar = useAvisar();
  const a = useAmigo();
  const membros = useMembros();
  const palco = usePalco();
  const [confirmar, setConfirmar] = useState<null | "sortear" | "novo" | "revelar">(null);
  const [form, setForm] = useState<null | "novo" | "editar">(null);
  const participantes = membros.filter((x) => x.amigo.participa);
  const fora = membros.filter((x) => !x.amigo.participa);
  const noTelao = palco.m === "amigo";

  if (!a.evento || form) return <FormEvento a={a} novo={!a.evento || form === "novo"} aoTerminar={() => setForm(null)} />;

  const sortear = () => {
    try {
      const n = Acoes.sortearAmigo(
        m,
        participantes.map((x) => x.pid),
      );
      Acoes.mostrarNoTelao(m, "amigo");
      tocar("conquista");
      confete({ quantidade: 90 });
      avisar({ texto: `Sorteio feito com ${n} pessoas.`, tipo: "ok" });
    } catch {
      avisar({ texto: "Precisa de pelo menos 3 pessoas para sortear.", tipo: "erro" });
    }
  };

  const comecarRevelacao = () => {
    if (!a.sorteio) return;
    // Segue a roda do sorteio: começa em alguém e vai de quem tirou em quem foi tirado.
    const tirou = new Map<string, string>();
    for (const x of membros) {
      const p = quemTirou(m.doc(m.t.lider(x.pid)), a.sorteio.rodada);
      if (p) tirou.set(x.pid, p);
    }
    if (tirou.size < 3) return avisar({ texto: "Ainda não recebi o sorteio de todo mundo. Tente de novo em instantes.", tipo: "erro" });
    const inicio = embaralhar([...tirou.keys()])[0];
    const ordem: string[] = [];
    let p: string | undefined = inicio;
    while (p && !ordem.includes(p) && ordem.length < 200) {
      ordem.push(p);
      p = tirou.get(p);
    }
    Acoes.comecarRevelacao(m, ordem);
    Acoes.mostrarNoTelao(m, "amigo");
    tocar("nivel");
  };

  const r = a.revelar && a.sorteio && a.revelar.rodada === a.sorteio.rodada ? a.revelar : null;
  const nome = (pid: string) => membros.find((x) => x.pid === pid)?.nome ?? "?";

  return (
    <>
      <section className="cartao">
        <div className="secao-topo">
          <h2>{nomeDo(a)}</h2>
          <button className={`botao pequeno ${noTelao ? "contorno" : "primario"}`} disabled={noTelao} onClick={() => Acoes.mostrarNoTelao(m, "amigo")}>
            <MonitorPlay size={16} /> {noTelao ? "No telão" : "Telão"}
          </button>
        </div>
        <InfoEvento a={a} />
        <div className="linha-botoes">
          <button className="botao fantasma pequeno" onClick={() => setForm("editar")}>
            Editar valor e data
          </button>
          {!a.sorteio &&
            (a.aberto ? (
              <button className="botao fantasma pequeno" onClick={() => Acoes.salvarAmigo(m, { aberto: false })}>
                <Lock size={16} /> Fechar inscrições
              </button>
            ) : (
              <button className="botao fantasma pequeno" onClick={() => Acoes.salvarAmigo(m, { aberto: true })}>
                <LockOpen size={16} /> Reabrir inscrições
              </button>
            ))}
        </div>
      </section>

      <section className="secao">
        <div className="secao-topo">
          <h2>Participando ({participantes.length})</h2>
          <span className={`estado ${a.sorteio ? "ok" : a.aberto ? "aberto" : ""}`}>
            {a.sorteio ? "Sorteado" : a.aberto ? "Inscrições abertas" : "Inscrições fechadas"}
          </span>
        </div>
        <Participantes lista={participantes} />
        {fora.length > 0 && !a.sorteio && (
          <p className="dica pequena">Ainda não entraram: {fora.map((x) => primeiroNome(x.nome)).join(", ")}.</p>
        )}
      </section>

      {!a.sorteio ? (
        <button className="botao primario largo" disabled={participantes.length < 3} onClick={() => setConfirmar("sortear")}>
          <Shuffle size={18} /> Sortear agora{participantes.length < 3 ? " (mínimo 3 pessoas)" : ""}
        </button>
      ) : (
        <section className="cartao">
          <h2>Sorteio feito com {a.sorteio.n} pessoas</h2>
          <p className="dica">Cada pessoa vê só quem tirou, no próprio celular. Nem o telão mostra até você começar a revelação.</p>
          {r ? (
            <div className="revelacao-controle">
              <p>
                {r.i === 0
                  ? `Quem começa: ${nome(r.ordem[0])}`
                  : r.i >= r.ordem.length
                    ? "Todo mundo foi revelado!"
                    : `${nome(r.ordem[r.i - 1])} tirou ${nome(r.ordem[r.i % r.ordem.length])} · ${r.i} de ${r.ordem.length}`}
              </p>
              <div className="linha-botoes">
                {r.i < r.ordem.length ? (
                  <button
                    className="botao primario"
                    onClick={() => {
                      Acoes.passoRevelacao(m, r.i + 1);
                      tocar("passo");
                    }}
                  >
                    <SkipForward size={18} /> {r.i === 0 ? "Revelar o primeiro" : "Revelar o próximo"}
                  </button>
                ) : (
                  <span className="estado ok">
                    <PartyPopper size={16} /> Fim da revelação
                  </span>
                )}
                {r.i > 0 && (
                  <button className="botao fantasma pequeno" onClick={() => Acoes.passoRevelacao(m, r.i - 1)}>
                    Voltar um
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button className="botao primario largo" onClick={() => setConfirmar("revelar")}>
              <Play size={18} /> Começar a revelação no telão
            </button>
          )}
          <div className="linha-botoes">
            <button className="botao fantasma pequeno" onClick={() => setConfirmar("sortear")}>
              <RotateCcw size={16} /> Sortear de novo
            </button>
            <button className="botao fantasma pequeno" onClick={() => setConfirmar("novo")}>
              <Plus size={16} /> Novo amigo oculto
            </button>
          </div>
        </section>
      )}

      <Confirmar
        aberto={confirmar === "sortear"}
        titulo={a.sorteio ? "Sortear de novo?" : `Sortear entre ${participantes.length} pessoas?`}
        texto={
          <p>
            {a.sorteio ? "O sorteio anterior deixa de valer e cada um recebe um novo nome." : "As inscrições fecham e cada pessoa recebe no celular quem tirou."}
          </p>
        }
        confirmar="Sortear"
        aoConfirmar={() => {
          setConfirmar(null);
          sortear();
        }}
        aoCancelar={() => setConfirmar(null)}
      />
      <Confirmar
        aberto={confirmar === "revelar"}
        titulo="Começar a revelação?"
        texto={<p>O telão mostra quem tirou quem, um por vez, quando você tocar em “Revelar”. Use na hora da troca de presentes.</p>}
        confirmar="Começar"
        aoConfirmar={() => {
          setConfirmar(null);
          comecarRevelacao();
        }}
        aoCancelar={() => setConfirmar(null)}
      />
      <Confirmar
        aberto={confirmar === "novo"}
        titulo="Começar outro amigo oculto?"
        texto={<p>Este termina: as inscrições e o sorteio somem e todo mundo se inscreve de novo.</p>}
        confirmar="Começar outro"
        perigo
        aoConfirmar={() => {
          setConfirmar(null);
          setForm("novo");
        }}
        aoCancelar={() => setConfirmar(null)}
      />
    </>
  );
}

function FormEvento({ a, novo, aoTerminar }: { a: TAmigo; novo: boolean; aoTerminar: () => void }) {
  const m = useMotor();
  const avisar = useAvisar();
  const [tipo, setTipo] = useState<TipoAmigo>(a.evento ? a.tipo : "oculto");
  const [valorTxt, setValorTxt] = useState(novo ? "" : a.valor);
  const [data, setData] = useState(novo ? "" : a.data);
  const [obs, setObs] = useState(novo ? "" : a.obs);
  return (
    <form
      className="cartao"
      onSubmit={(e) => {
        e.preventDefault();
        if (!novo) {
          Acoes.salvarAmigo(m, { tipo, valor: valorTxt, data, obs });
          avisar({ texto: "Salvo.", tipo: "ok" });
        } else {
          Acoes.novoAmigo(m, { tipo, valor: valorTxt, data, obs });
          Acoes.mostrarNoTelao(m, "amigo");
          tocar("nivel");
          avisar({ texto: "Inscrições abertas!", tipo: "ok" });
        }
        aoTerminar();
      }}
    >
      <h2>{novo ? "Novo amigo oculto" : "Editar"}</h2>
      <div className="segmentos" role="radiogroup" aria-label="Tipo">
        {(["oculto", "amigolate"] as TipoAmigo[]).map((t) => (
          <button type="button" key={t} role="radio" aria-checked={tipo === t} className={tipo === t ? "ativo" : ""} onClick={() => setTipo(t)}>
            {t === "oculto" ? "Amigo oculto" : "Amigolate"}
          </button>
        ))}
      </div>
      <label className="campo">
        <span>Valor combinado</span>
        <input value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} maxLength={40} placeholder="Ex.: até R$ 50" />
      </label>
      <label className="campo">
        <span>Quando é a troca</span>
        <input value={data} onChange={(e) => setData(e.target.value)} maxLength={40} placeholder="Ex.: 19/12, na confraternização" />
      </label>
      <label className="campo">
        <span>Recado (opcional)</span>
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} maxLength={200} rows={2} placeholder="Ex.: nada de presente de piada" />
      </label>
      <div className="linha-botoes">
        {a.evento && (
          <button type="button" className="botao fantasma" onClick={aoTerminar}>
            Cancelar
          </button>
        )}
        <button className="botao primario">{novo ? "Abrir inscrições" : "Salvar"}</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ telão

export function TelaoAmigo() {
  const a = useAmigo();
  const membros = useMembros();
  const participantes = membros.filter((x) => x.amigo.participa);
  const achar = (pid: string) => membros.find((x) => x.pid === pid);
  const r = a.revelar && a.sorteio && a.revelar.rodada === a.sorteio.rodada ? a.revelar : null;

  useEffect(() => {
    if (r && r.i > 0) {
      tocar(r.i >= r.ordem.length ? "conquista" : "nivel");
      if (r.i >= r.ordem.length) confete({ quantidade: 160 });
    }
  }, [r?.i, r]);

  if (!a.evento)
    return (
      <div className="telao-cena">
        <p className="telao-sobre">Amigo oculto</p>
        <h1 className="telao-titulo">Em breve</h1>
      </div>
    );

  if (r) {
    const n = r.ordem.length;
    if (r.i === 0) {
      const primeiro = achar(r.ordem[0]);
      return (
        <div className="telao-cena">
          <p className="telao-sobre">{nomeDo(a)}</p>
          <h1 className="telao-titulo">Hora da revelação</h1>
          {primeiro && (
            <div className="telao-par">
              <div className="telao-pessoa">
                <Personagem nome={primeiro.nome} cor={primeiro.cor} foto={primeiro.foto} tamanho={160} />
                <strong>{primeiro.nome}</strong>
              </div>
              <p className="telao-texto">começa!</p>
            </div>
          )}
        </div>
      );
    }
    if (r.i >= n) {
      return (
        <div className="telao-cena">
          <p className="telao-sobre">{nomeDo(a)}</p>
          <h1 className="telao-titulo">Todo mundo revelado!</h1>
          <ul className="telao-rostos">
            {r.ordem.map((pid) => {
              const x = achar(pid);
              return x ? (
                <li key={pid}>
                  <Personagem nome={x.nome} cor={x.cor} foto={x.foto} tamanho={72} />
                </li>
              ) : null;
            })}
          </ul>
        </div>
      );
    }
    const de = achar(r.ordem[r.i - 1]);
    const para = achar(r.ordem[r.i % n]);
    return (
      <div className="telao-cena">
        <p className="telao-sobre">
          {nomeDo(a)} · {r.i} de {n}
        </p>
        <div className="telao-par" key={r.i}>
          {de && (
            <div className="telao-pessoa">
              <Personagem nome={de.nome} cor={de.cor} foto={de.foto} tamanho={150} />
              <strong>{de.nome}</strong>
            </div>
          )}
          <p className="telao-tirou">tirou</p>
          {para && (
            <div className="telao-pessoa revela">
              <Personagem nome={para.nome} cor={para.cor} foto={para.foto} tamanho={150} />
              <strong>{para.nome}</strong>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="telao-cena">
      <p className="telao-sobre">{nomeDo(a)}</p>
      <h1 className="telao-titulo">
        {a.sorteio ? "Sorteio feito! Veja no celular quem você tirou." : a.aberto ? "Inscrições abertas" : "Inscrições fechadas"}
      </h1>
      <div className="telao-info">
        {a.valor && <span>Valor: {a.valor}</span>}
        {a.data && <span>Troca: {a.data}</span>}
      </div>
      <ul className="telao-rostos">
        {participantes.map((x) => (
          <li key={x.pid}>
            <Personagem nome={x.nome} cor={x.cor} foto={x.foto} tamanho={84} />
            <span>{primeiroNome(x.nome)}</span>
          </li>
        ))}
      </ul>
      <p className="telao-texto">
        {participantes.length} {participantes.length === 1 ? "pessoa participando" : "pessoas participando"}
      </p>
    </div>
  );
}
