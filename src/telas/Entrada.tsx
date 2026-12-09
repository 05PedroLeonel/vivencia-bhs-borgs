// Entrada: a pessoa coloca o nome, escolhe uma cor e, se quiser, uma foto. Quem organiza entra
// pelo "Sou organizador", com a senha.
import { Camera, KeyRound, LoaderCircle, LockKeyhole, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CORES_PERSONAGEM, estilo, Modal, Personagem, useAvisar } from "../ui/comum";
import { useMotor, useNomeEquipe, useVersao } from "../ui/contexto";
import { tocar } from "../ui/efeitos";
import { comprimirImagem } from "../ui/foto";
import { Marca, StatusConexao } from "../ui/marca";
import { CamposSenhaLider, useSenhaLider } from "../ui/senhaLider";

export function Entrada() {
  const [passo, setPasso] = useState<"criar" | "recuperar">("criar");
  const [senhaAberta, setSenhaAberta] = useState(false);
  const equipe = useNomeEquipe();
  return (
    <div className="entrada">
      <header className="topo">
        <Marca pequena />
        <button className="botao contorno pequeno sem-quebra" onClick={() => setSenhaAberta(true)}>
          <KeyRound size={16} /> Sou organizador
        </button>
      </header>
      <main className="entrada-conteudo">
        <section className="entrada-hero">
          <p className="sobretitulo">{equipe}</p>
          <h1>O trabalho fica melhor junto.</h1>
          <p>Sorteios do seminário, amigo oculto, votação da confraternização e reuniões interativas, tudo no celular.</p>
        </section>
        {passo === "criar" ? <CriarMembro recuperar={() => setPasso("recuperar")} /> : <Recuperar voltar={() => setPasso("criar")} />}
      </main>
      <footer className="entrada-rodape">
        <StatusConexao />
      </footer>
      <LoginOrganizador aberto={senhaAberta} aoFechar={() => setSenhaAberta(false)} />
    </div>
  );
}

/** "Sou organizador": quem tem a senha abre as ferramentas de organizar neste aparelho. */
export function LoginOrganizador({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const m = useMotor();
  useVersao();
  const pronta = m.temConfiguracao();
  const s = useSenhaLider({
    conferir: async (senha) => {
      const r = await m.entrarComoLider(senha);
      return r === "geral" ? "senha" : r;
    },
    aoAcertar: aoFechar,
  });
  const { limpar } = s;
  useEffect(() => {
    if (!aberto) limpar();
  }, [aberto, limpar]);
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Entrar como organizador" tremer={s.tremer}>
      <div className="login">
        <div className="login-icone">
          <LockKeyhole size={28} />
        </div>
        <h2 className="modal-titulo">Área de quem organiza</h2>
        <p className="modal-texto">Digite a senha de organizador para sortear, abrir votações, montar reuniões e controlar o telão.</p>
        <CamposSenhaLider
          s={s}
          rotulo="Senha de organizador"
          bloqueado={!pronta}
          avisoBloqueado="Carregando a equipe…"
          botao={
            <>
              <KeyRound size={18} /> Entrar
            </>
          }
        />
        <p className="dica pequena">
          <ShieldCheck size={14} /> A senha não fica guardada no site: ela só abre as chaves de organizador neste aparelho.
        </p>
      </div>
    </Modal>
  );
}

/** Escolher (ou tirar) a foto. A foto é reduzida no celular antes de sair. */
export function EscolherFoto({ foto, aoMudar }: { foto: string | null; aoMudar: (f: string | null) => void }) {
  const avisar = useAvisar();
  const arquivo = useRef<HTMLInputElement>(null);
  const [lendo, setLendo] = useState(false);
  return (
    <div className="escolher-foto">
      <button type="button" className="botao contorno pequeno" disabled={lendo} onClick={() => arquivo.current?.click()}>
        {lendo ? <LoaderCircle className="girar" size={16} /> : <Camera size={16} />} {foto ? "Trocar foto" : "Colocar foto"}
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
          void comprimirImagem(f, { lado: 192, quadrado: true, maxChars: 24_000 })
            .then(aoMudar)
            .catch(() => avisar({ texto: "Não consegui usar essa foto. Tente outra.", tipo: "erro" }))
            .finally(() => setLendo(false));
        }}
      />
    </div>
  );
}

function CriarMembro({ recuperar }: { recuperar: () => void }) {
  const m = useMotor();
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState(CORES_PERSONAGEM[0]);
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
        void m.criarJogador(limpo.slice(0, 28), cor, foto).then(() => tocar("ok"));
      }}
    >
      <div className="entrada-personagem">
        <Personagem nome={limpo || "?"} cor={cor} foto={foto} tamanho={80} />
      </div>
      <label className="campo">
        <span>Qual é o seu nome?</span>
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={28}
          autoComplete="name"
          placeholder="Como o time te chama"
          required
        />
      </label>
      <fieldset className="cores">
        <legend>Sua cor</legend>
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
      <fieldset className="cores">
        <legend>Foto (se quiser)</legend>
        <EscolherFoto foto={foto} aoMudar={setFoto} />
      </fieldset>
      <button className="botao primario largo" disabled={!pronto || carregando}>
        {carregando ? <LoaderCircle className="girar" size={20} /> : null} Entrar
      </button>
      <button type="button" className="link" onClick={recuperar}>
        Já entrei em outro celular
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
        No celular antigo, toque no seu nome (no alto da tela) e copie o <strong>código de recuperação</strong>. Depois cole
        aqui.
      </p>
      <label className="campo">
        <span>Código de recuperação</span>
        <textarea value={codigo} onChange={(e) => setCodigo(e.target.value)} rows={4} placeholder="VIVENCIA1.…" />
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
