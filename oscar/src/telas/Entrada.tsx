// Tela de entrada: a pessoa coloca a foto (é ela que aparece no telão) e o nome.
// Organizadores entram por "Sou organizador" (aqui, na barra do membro ou no perfil): na equipe padrão com a
// senha pessoal; nas salas criadas, com a senha pessoal de qualquer organizador da equipe (se a sala foi
// liberada para eles) ou com a senha de organizador da sala. Qualquer pessoa da sala que tenha a senha
// abre o painel, mesmo quem já entrou como membro.
import { Camera, KeyRound, LoaderCircle, LockKeyhole, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Estrela, Retrato } from "../ui/cerimonia";
import { CORES_PERSONAGEM, estilo, Modal, useAvisar } from "../ui/comum";
import { useMotor, useSala, useVersao } from "../ui/contexto";
import { tocar } from "../ui/efeitos";
import { Faixas, Marca, StatusConexao } from "../ui/marca";
import { comprimirImagem, OPCOES_FOTO } from "../ui/foto";
import { abrirTelao, celulaPadrao, conferirNaPadrao, ehCelulaPadrao } from "../ui/navegacao";
import { CamposSenhaLider, useSenhaLider, type ResultadoSenha } from "../ui/senhaLider";
import { Sobre } from "./Sobre";

export function Titulo({ celula }: { celula?: string }) {
  const nome = celula || celulaPadrao()?.nome || "Equipe";
  return (
    <div className="titulo-hero">
      <Estrela tamanho={26} className="titulo-estrela" />
      <h1>Oscar da {nome}</h1>
      <p>Coloque sua foto, vote pelo celular e veja os vencedores no telão.</p>
    </div>
  );
}

export function Entrada() {
  const [passo, setPasso] = useState<"criar" | "recuperar">("criar");
  const [senhaAberta, setSenhaAberta] = useState(false);
  const [sobre, setSobre] = useState(false);
  const { nome, detalhe } = useSala();
  const m = useMotor();
  return (
    <div className="entrada">
      <Faixas />
      <header className="entrada-topo">
        <Marca />
        <button className="botao contorno pequeno" onClick={() => setSenhaAberta(true)}>
          <KeyRound size={16} /> Sou organizador
        </button>
      </header>
      <main className="entrada-conteudo">
        <Titulo celula={nome} />
        {detalhe && <p className="selo-sala">{detalhe}</p>}
        {passo === "criar" ? (
          <CriarJogador recuperar={() => setPasso("recuperar")} souLider={() => setSenhaAberta(true)} />
        ) : (
          <Recuperar voltar={() => setPasso("criar")} />
        )}
      </main>
      <footer className="entrada-rodape">
        <StatusConexao />
        <button className="link" onClick={() => abrirTelao(m.celula.token)}>
          Este computador é o telão
        </button>
        <button className="link" onClick={() => setSobre(true)}>
          Sobre e privacidade
        </button>
      </footer>
      <LoginLider aberto={senhaAberta} aoFechar={() => setSenhaAberta(false)} />
      <Sobre aberto={sobre} aoFechar={() => setSobre(false)} />
    </div>
  );
}

/**
 * "Sou organizador" de dentro da sala: quem tem a senha abre o painel deste aparelho, seja quem for
 * (inclusive quem já entrou como membro: o personagem continua guardado).
 */
export function LoginLider({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const m = useMotor();
  useVersao();
  const pronta = m.temConfiguracao();
  const padrao = ehCelulaPadrao(m.celula.token);
  const liberada = !padrao && m.liberadaParaCelula();
  const s = useSenhaLider({
    conferir: async (senha): Promise<ResultadoSenha> => {
      const r = await m.entrarComoLider(senha);
      if (r !== "senha" || padrao) return r;
      // Numa sala criada, a senha pessoal de qualquer organizador da equipe também abre o painel
      // (pelo cofre da equipe). A senha geral não abre: só cria salas temporárias.
      try {
        const { celula, r: naPadrao } = await conferirNaPadrao(senha);
        if (naPadrao.status === "ok" && celula)
          return (await m.entrarComoLiderDaCelula({ celula, segredos: naPadrao.segredos })) ? "ok" : "pessoal";
        if (naPadrao.status === "geral") return "geral";
      } catch {
        /* sem como conferir agora: fica "não confere" */
      }
      return "senha";
    },
    aoAcertar: aoFechar,
    ...(padrao
      ? {}
      : {
          geral:
            "Essa é a senha geral: ela só cria salas temporárias, na página inicial. Para abrir o painel desta sala, use a sua senha pessoal de organizador ou a senha de organizador da sala.",
          pessoal:
            "Essa é a sua senha pessoal, mas esta sala ainda não foi liberada para os organizadores da equipe. Peça para quem está no painel tocar em “Liberar para os organizadores da equipe”, em Ajustes, ou use a senha de organizador da sala.",
        }),
  });
  const { limpar } = s;

  useEffect(() => {
    if (!aberto) limpar();
  }, [aberto, limpar]);

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Entrar como organizador" tremer={s.tremer}>
      <div className="login-lider">
        <div className="login-icone">
          <LockKeyhole size={28} />
        </div>
        <h2 className="modal-titulo">Área do organizador</h2>
        <p className="modal-texto">
          {padrao
            ? "Digite a sua senha de organizador para abrir o painel."
            : liberada
              ? "Digite a sua senha pessoal de organizador ou a senha de organizador desta sala para abrir o painel."
              : "Digite a senha de organizador desta sala para abrir o painel. Quem criou a sala passa essa senha para os outros organizadores."}
        </p>
        <CamposSenhaLider
          s={s}
          rotulo={padrao || liberada ? "Senha de organizador" : "Senha de organizador da sala"}
          bloqueado={!pronta}
          avisoBloqueado="Carregando a equipe…"
          botao={
            <>
              <KeyRound size={18} /> Entrar no painel
            </>
          }
        />
        <p className="dica pequena">
          Vários organizadores podem usar o painel ao mesmo tempo, cada um no seu celular.
          {m.eu ? " O seu personagem de membro continua guardado neste celular." : ""}
        </p>
        <p className="dica pequena">
          <ShieldCheck size={14} /> A senha não fica guardada no site: ela só abre as chaves dos organizadores neste aparelho.
          Espaços e maiúsculas não fazem diferença.
        </p>
      </div>
    </Modal>
  );
}

/** Escolher (ou tirar) a foto do personagem. A foto é reduzida no celular antes de sair. */
export function EscolherFoto({ foto, aoMudar }: { foto: string | null; aoMudar: (f: string | null) => void }) {
  const avisar = useAvisar();
  const arquivo = useRef<HTMLInputElement>(null);
  const [lendo, setLendo] = useState(false);
  return (
    <div className="escolher-foto">
      <button
        type="button"
        className="botao contorno pequeno"
        disabled={lendo}
        onClick={() => arquivo.current?.click()}
      >
        {lendo ? <LoaderCircle className="girar" size={16} /> : <Camera size={16} />}{" "}
        {foto ? "Trocar foto" : "Colocar foto"}
      </button>
      {foto && (
        <button type="button" className="botao fantasma pequeno" onClick={() => aoMudar(null)}>
          <Trash2 size={16} /> Tirar foto
        </button>
      )}
      <input
        ref={arquivo}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setLendo(true);
          void comprimirImagem(f, OPCOES_FOTO)
            .then(aoMudar)
            .catch(() => avisar({ texto: "Não consegui usar essa foto. Tente outra.", tipo: "erro" }))
            .finally(() => setLendo(false));
        }}
      />
    </div>
  );
}

function CriarJogador({ recuperar, souLider }: { recuperar: () => void; souLider: () => void }) {
  const m = useMotor();
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState(CORES_PERSONAGEM[1]);
  const [foto, setFoto] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const limpo = nome.replace(/\s+/g, " ").trim();
  const pronto = limpo.length >= 2;
  return (
    <form
      className="cartao entrada-cartao surgir"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pronto || carregando) return;
        setCarregando(true);
        void m.criarJogador(limpo.slice(0, 32), cor, foto).then(() => tocar("ok"));
      }}
    >
      <div className="entrada-retrato">
        <Retrato p={{ id: "previa", nome: limpo || "?", cor, foto, extra: false, criadoEm: 0 }} tamanho={132} />
        <div>
          <p className="entrada-retrato-texto">Sua foto aparece no telão se você for indicado ou ganhar.</p>
          <EscolherFoto foto={foto} aoMudar={setFoto} />
        </div>
      </div>
      <label className="campo">
        <span>Seu nome</span>
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={32}
          autoComplete="name"
          placeholder="Como te chamam"
          required
        />
      </label>
      {!foto && (
        <fieldset className="cores">
          <legend>Cor (aparece enquanto você não coloca foto)</legend>
          <div className="cores-lista">
            {CORES_PERSONAGEM.map((c, i) => (
              <button
                type="button"
                key={c}
                className={`cor ${c === cor ? "ativa" : ""}`}
                style={estilo({ "--c": c })}
                aria-label={`Cor ${i + 1}`}
                aria-pressed={c === cor}
                onClick={() => {
                  tocar("toque");
                  setCor(c);
                }}
              />
            ))}
          </div>
        </fieldset>
      )}
      <button className="botao primario largo" disabled={!pronto || carregando}>
        {carregando ? <LoaderCircle className="girar" size={20} /> : null} Entrar na passarela
      </button>
      <button type="button" className="link" onClick={recuperar}>
        Já entrei em outro celular
      </button>
      <button type="button" className="link" onClick={souLider}>
        <KeyRound size={15} /> Sou organizador: abrir o painel
      </button>
    </form>
  );
}

function Recuperar({ voltar }: { voltar: () => void }) {
  const m = useMotor();
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  return (
    <form
      className="cartao entrada-cartao surgir"
      onSubmit={(e) => {
        e.preventDefault();
        setCarregando(true);
        void m.recuperarJogador(codigo).then((ok) => {
          setCarregando(false);
          if (ok) tocar("ok");
          else {
            tocar("erro");
            setErro("Esse código não funcionou. Copie de novo o código inteiro, no outro celular.");
          }
        });
      }}
    >
      <h2>Continuar no novo celular</h2>
      <p className="dica">
        No celular antigo, toque no seu personagem (no alto da tela) e copie o <strong>código de recuperação</strong>.
        Depois cole aqui.
      </p>
      <label className="campo">
        <span>Código de recuperação</span>
        <textarea value={codigo} onChange={(e) => setCodigo(e.target.value)} rows={4} placeholder="BHSOSCAR1.…" />
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button className="botao primario largo" disabled={!codigo.trim() || carregando}>
        Continuar
      </button>
      <button type="button" className="link" onClick={voltar}>
        Voltar
      </button>
    </form>
  );
}
