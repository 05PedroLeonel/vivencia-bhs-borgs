// Pessoas: quem entrou pelo celular e quem os organizadores adicionaram (sem celular, com foto).
// Quem não tem celular concorre, mas não vota.
import { Camera, Pencil, Search, Smartphone, Trash2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import * as Acoes from "../lib/acoes";
import { LIMITES } from "../lib/oscar";
import type { Participante } from "../lib/visao";
import { EscolherFoto } from "../telas/Entrada";
import { Retrato } from "../ui/cerimonia";
import { Confirmar, CORES_PERSONAGEM, estilo, Folha, useAvisar, Vazio } from "../ui/comum";
import { useEu, useMotor, useParticipantes, useVersao } from "../ui/contexto";
import { tocar } from "../ui/efeitos";

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function Participantes() {
  const m = useMotor();
  useVersao();
  const pessoas = useParticipantes();
  const eu = useEu();
  const avisar = useAvisar();
  const [busca, setBusca] = useState("");
  const [editar, setEditar] = useState<Participante | "nova" | null>(null);
  const [remover, setRemover] = useState<Participante | null>(null);
  const [entrar, setEntrar] = useState(false);
  const semFoto = pessoas.filter((p) => !p.foto).length;
  const extras = pessoas.filter((p) => p.extra).length;
  const q = semAcento(busca);
  const lista = q ? pessoas.filter((p) => semAcento(p.nome).includes(q)) : pessoas;

  return (
    <div className="participantes">
      <div className="topo-aba">
        <div>
          <h2 className="titulo-aba">Pessoas</h2>
          <p className="dica">
            {pessoas.length} {pessoas.length === 1 ? "pessoa" : "pessoas"}
            {extras > 0 && `, ${extras} sem celular`}
            {semFoto > 0 && `, ${semFoto} sem foto`}.
          </p>
        </div>
        <button className="botao primario pequeno" onClick={() => setEditar("nova")}>
          <UserPlus size={16} /> Adicionar pessoa sem celular
        </button>
      </div>

      {!eu && (
        <div className="aviso-caixa">
          <p>Organizador também concorre e vota. Entre com seu nome e foto: o seu voto aparece na aba Ao vivo.</p>
          <button className="botao contorno pequeno" onClick={() => setEntrar(true)}>
            <UserPlus size={16} /> Entrar também como participante
          </button>
        </div>
      )}

      {pessoas.length > 12 && (
        <label className="votacao-busca">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(ev) => setBusca(ev.target.value)}
            placeholder="Procurar pelo nome"
          />
        </label>
      )}

      {pessoas.length === 0 ? (
        <Vazio
          icone={<Users size={32} />}
          titulo="Ninguém chegou ainda"
          texto="Mostre o QR Code do telão ou mande o link da sala (em Ajustes) para o pessoal entrar."
        />
      ) : (
        <ul className="lista-pessoas">
          {lista.map((p) => (
            <li key={p.id}>
              <span className="pessoa-retrato">
                <Retrato p={p} tamanho={48} />
                {!p.extra && m.estaOnline(p.id) && <span className="ponto-online" aria-label="online agora" />}
              </span>
              <div className="pessoa-textos">
                <strong>
                  {p.nome}
                  {eu?.id === p.id && <small> (você)</small>}
                </strong>
                <span>
                  {p.extra ? (
                    "Sem celular: concorre, mas não vota"
                  ) : (
                    <>
                      <Smartphone size={13} /> Entrou pelo celular
                    </>
                  )}
                  {!p.foto && (
                    <>
                      {", "}
                      <Camera size={13} /> sem foto
                    </>
                  )}
                </span>
              </div>
              <div className="pessoa-acoes">
                {p.extra && (
                  <button className="botao-icone" aria-label={`Editar ${p.nome}`} onClick={() => setEditar(p)}>
                    <Pencil size={18} />
                  </button>
                )}
                <button
                  className="botao-icone perigo-texto"
                  aria-label={`Remover ${p.nome}`}
                  onClick={() => setRemover(p)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {semFoto > 0 && (
        <p className="dica">
          Quem entrou pelo celular coloca a própria foto. Para quem não tem celular, toque no lápis.
        </p>
      )}

      <EditarPessoa
        alvo={editar}
        aoFechar={() => setEditar(null)}
        aoSalvar={(nome, cor, foto) => {
          if (editar === "nova") {
            Acoes.adicionarPessoa(m, nome, cor, foto);
            avisar({ texto: `${nome} foi adicionado(a).`, tipo: "ok" });
          } else if (editar) {
            Acoes.editarPessoa(m, editar.id, nome, cor, foto);
            avisar({ texto: "Pessoa salva.", tipo: "ok" });
          }
          tocar("ok");
          setEditar(null);
        }}
      />
      <EditarPessoa
        alvo={entrar ? "eu" : null}
        aoFechar={() => setEntrar(false)}
        aoSalvar={(nome, cor, foto) => {
          setEntrar(false);
          void m
            .criarJogador(nome, cor, foto, true)
            .then(() => {
              tocar("ok");
              avisar({ texto: "Pronto: você também concorre e vota.", tipo: "ok" });
            })
            .catch(() => avisar({ texto: "Não consegui criar o seu participante. Tente de novo.", tipo: "erro" }));
        }}
      />
      <Confirmar
        aberto={!!remover}
        titulo={`Remover ${remover?.nome ?? ""}?`}
        texto={
          <p>
            {remover?.extra
              ? "A pessoa sai da lista de quem pode ser indicado."
              : "A pessoa sai da sala: não vota mais e some da lista de quem pode ser indicado. Os prêmios que ela já ganhou continuam no mural."}
          </p>
        }
        confirmar="Remover"
        perigo
        aoConfirmar={() => {
          if (remover) {
            if (remover.extra) Acoes.removerPessoa(m, remover.id);
            else m.removerJogador(remover.id);
          }
          setRemover(null);
          avisar({ texto: "Pessoa removida.", tipo: "ok" });
        }}
        aoCancelar={() => setRemover(null)}
      />
    </div>
  );
}

function EditarPessoa({
  alvo,
  aoFechar,
  aoSalvar,
}: {
  alvo: Participante | "nova" | "eu" | null;
  aoFechar: () => void;
  aoSalvar: (nome: string, cor: string, foto: string | null) => void;
}) {
  const atual = alvo && alvo !== "nova" && alvo !== "eu" ? alvo : null;
  const proprio = alvo === "eu";
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState(CORES_PERSONAGEM[1]);
  const [foto, setFoto] = useState<string | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const chave = alvo === "nova" || alvo === "eu" ? alvo : (atual?.id ?? null);
  if (chave !== aberto) {
    setAberto(chave);
    setNome(atual?.nome ?? "");
    setCor(atual?.cor ?? CORES_PERSONAGEM[1]);
    setFoto(atual?.foto ?? null);
  }
  const limpo = nome.replace(/\s+/g, " ").trim();
  return (
    <Folha
      aberta={!!alvo}
      aoFechar={aoFechar}
      titulo={proprio ? "Entrar como participante" : atual ? "Editar pessoa" : "Adicionar pessoa"}
    >
      <form
        className="form-pessoa"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (limpo.length >= 2) aoSalvar(limpo, cor, foto);
        }}
      >
        <h2 className="folha-titulo">
          {proprio ? "Você como participante" : atual ? "Editar pessoa" : "Pessoa sem celular"}
        </h2>
        <p className="dica">
          {proprio
            ? "Você aparece no telão, pode ser indicado e vota pela aba Ao vivo deste celular."
            : "Ela pode ser indicada e ganhar, com foto no telão. Só não vota."}
        </p>
        <div className="form-pessoa-retrato">
          <Retrato p={{ id: "previa", nome: limpo || "?", cor, foto, extra: true, criadoEm: 0 }} tamanho={110} />
          <EscolherFoto foto={foto} aoMudar={setFoto} />
        </div>
        <label className="campo">
          <span>Nome</span>
          <input
            value={nome}
            onChange={(ev) => setNome(ev.target.value)}
            maxLength={LIMITES.nome}
            placeholder="Nome e sobrenome"
          />
        </label>
        {!foto && (
          <fieldset className="campo">
            <legend>Cor (aparece quando não tem foto)</legend>
            <div className="cores-lista">
              {CORES_PERSONAGEM.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`cor ${cor === c ? "ativa" : ""}`}
                  style={estilo({ "--c": c })}
                  aria-label={`Cor ${c}`}
                  aria-pressed={cor === c}
                  onClick={() => setCor(c)}
                />
              ))}
            </div>
          </fieldset>
        )}
        <button className="botao primario largo" disabled={limpo.length < 2}>
          {proprio ? "Entrar" : atual ? "Salvar" : "Adicionar"}
        </button>
      </form>
    </Folha>
  );
}
