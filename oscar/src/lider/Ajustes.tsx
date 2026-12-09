// Ajustes: link e QR da sala, telão, regras da votação, sala fechada, nome, senhas de organizador, começar de novo e backup.
import {
  Check,
  Copy,
  DatabaseBackup,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Hourglass,
  KeyRound,
  Link2,
  LoaderCircle,
  Lock,
  LogOut,
  MonitorPlay,
  Plus,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Upload,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Acoes from "../lib/acoes";
import {
  buscarSala,
  chaveDaSala,
  identidadeValida,
  limparIdentidade,
  MIN_SENHA_SALA,
  selarSala,
  senhaSalaValida,
  type IdentidadeSala,
} from "../lib/sala";
import { CamposSala } from "../ui/camposSala";
import type { Ajustes as AjustesOscar } from "../lib/oscar";
import { Confirmar, dataHora, useAvisar } from "../ui/comum";
import { useAjustes, useMotor, useNomeCelula, useSala, useVersaoDocs } from "../ui/contexto";
import { tocar } from "../ui/efeitos";
import { celulaPadrao, conferirNaPadrao, irParaInicio, relays } from "../ui/navegacao";
import { linkDaCelula, linkDoTelao, QrCode } from "../ui/qr";
import { CamposSenhaLider, useSenhaLider } from "../ui/senhaLider";

function FormSenha({
  titulo,
  texto,
  botao,
  icone,
  aoSalvar,
}: {
  titulo: string;
  texto: string;
  botao: string;
  icone: ReactNode;
  aoSalvar: (senha: string) => Promise<void>;
}) {
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [salvando, setSalvando] = useState(false);
  const ok = senha.trim().length >= 8 && senha === senha2;
  return (
    <form
      className="form-senha"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok || salvando) return;
        setSalvando(true);
        void aoSalvar(senha).finally(() => {
          setSalvando(false);
          setSenha("");
          setSenha2("");
        });
      }}
    >
      <h4>
        {icone} {titulo}
      </h4>
      <p className="dica pequena">{texto}</p>
      <label className="campo">
        <span>Senha (mínimo 8 caracteres)</span>
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" />
      </label>
      <label className="campo">
        <span>Repita a senha</span>
        <input type="password" value={senha2} onChange={(e) => setSenha2(e.target.value)} autoComplete="new-password" />
      </label>
      {senha2 && senha !== senha2 && <p className="erro">As senhas não conferem.</p>}
      <button className="botao primario pequeno" disabled={!ok || salvando}>
        {salvando ? "Salvando…" : botao}
      </button>
    </form>
  );
}

/**
 * Sala criada: liberar o painel para os organizadores da equipe padrão (cada um entra com a própria senha
 * pessoal, pelo Sou organizador). Salas criadas com a senha pessoal já saem liberadas; esta seção serve para
 * as salas antigas e as temporárias. Quem libera digita a própria senha pessoal (conferida neste aparelho).
 */
function SecaoLideresDaCelula() {
  const m = useMotor();
  useVersaoDocs();
  const avisar = useAvisar();
  const liberada = m.liberadaParaCelula();
  const nomePadrao = celulaPadrao()?.nome ?? "equipe";
  const s = useSenhaLider({
    conferir: async (senha) => {
      const { celula, r } = await conferirNaPadrao(senha);
      if (r.status !== "ok") return r.status;
      if (!celula) return "sem-config";
      await m.liberarParaCelula({ celula, segredos: r.segredos });
      return "ok";
    },
    aoAcertar: () =>
      avisar({
        texto: "Pronto: os organizadores da equipe já abrem este painel com a senha pessoal.",
        tipo: "ok",
        duracao: 6000,
      }),
    semConfig: "Não consegui conferir a senha agora. Confira a internet e tente de novo.",
    geral: "Essa é a senha geral: ela não serve para liberar. Use a sua senha pessoal de organizador da equipe.",
  });
  return (
    <section className="cartao">
      <h3 className="secao-titulo">
        <Users size={18} /> Organizadores da equipe
      </h3>
      {liberada ? (
        <p className="ok-linha">
          <Check size={16} />
          <span>
            Liberada: os organizadores da {nomePadrao} abrem este painel com a própria senha pessoal, pelo{" "}
            <strong>Sou organizador</strong>.
          </span>
        </p>
      ) : (
        <>
          <p className="dica">
            Esta sala ainda não está liberada para os organizadores da {nomePadrao}. Digite a sua senha pessoal de organizador para
            liberar: depois disso, cada organizador da equipe abre este painel com a própria senha pessoal, pelo{" "}
            <strong>Sou organizador</strong>.
          </p>
          <CamposSenhaLider
            s={s}
            foco={false}
            rotulo="Sua senha pessoal de organizador"
            textoConferindo="Liberando…"
            botao={
              <>
                <Users size={18} /> Liberar para os organizadores da equipe
              </>
            }
          />
        </>
      )}
    </section>
  );
}

/** Este Oscar é de uma equipe só: sem salas extras, senha geral ou entrada por nome. */
const SALAS = false;

export function Ajustes({ pedirSaida }: { pedirSaida: () => void }) {
  const m = useMotor();
  useVersaoDocs();
  const avisar = useAvisar();
  const nome = useNomeCelula();
  const { expiraEm } = useSala();
  const link = linkDaCelula(m.celula.token);
  const telao = linkDoTelao(m.celula.token);
  const [nomeCelula, setNomeCelula] = useState(nome);
  const [zerar, setZerar] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const senhas = m.quantidadeSenhas();
  const ehPadrao = celulaPadrao()?.token === m.celula.token;
  const gerais = m.quantidadeSenhasGerais();
  const entrouPelaCelula = m.entrouPelaCelula();

  useEffect(() => setNomeCelula(nome), [nome]);

  const copiar = () =>
    void navigator.clipboard?.writeText(link).then(() => avisar({ texto: "Link copiado!", tipo: "ok" }));
  const compartilhar = () => {
    if (navigator.share)
      void navigator
        .share({ title: "Oscar da Equipe", text: "Entre no Oscar da nossa equipe e coloque a sua foto:", url: link })
        .catch(() => {});
    else copiar();
  };

  return (
    <div className="ajustes">
      {expiraEm && (
        <section className="cartao aviso-temporaria">
          <h3 className="secao-titulo">
            <Hourglass size={18} /> Sala temporária
          </h3>
          <p className="dica">
            Esta sala foi criada com a senha geral e some sozinha em <strong>{dataHora(expiraEm)}</strong>. Depois
            disso, ninguém mais entra e ela é apagada dos celulares e dos relays.
          </p>
        </section>
      )}
      <section className="cartao">
        <h3 className="secao-titulo">
          <Link2 size={18} /> Link da sala
        </h3>
        <p className="dica">
          Quem abre este link entra direto na sala, sem digitar a senha. Ele não aparece em buscadores. Mande só no
          grupo da equipe ou mostre o QR na reunião.
        </p>
        <div className="link-celula">
          <QrCode texto={link} />
          <div>
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link da sala" />
            <div className="linha-botoes">
              <button className="botao primario pequeno" onClick={compartilhar}>
                <Share2 size={16} /> Compartilhar
              </button>
              <button className="botao contorno pequeno" onClick={copiar}>
                <Copy size={16} /> Copiar
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="cartao">
        <h3 className="secao-titulo">
          <MonitorPlay size={18} /> Telão (projetor)
        </h3>
        <p className="dica">
          Abra este link no computador ligado ao projetor e deixe em tela cheia. O telão mostra a passarela, as
          categorias, os indicados e a revelação. Não precisa de senha: ele só mostra o que já pode aparecer.
        </p>
        <div className="link-caixa">
          <Link2 size={16} />
          <span>{telao}</span>
        </div>
        <div className="linha-botoes">
          <button
            className="botao contorno pequeno"
            onClick={() =>
              void navigator.clipboard
                ?.writeText(telao)
                .then(() => avisar({ texto: "Link do telão copiado!", tipo: "ok" }))
            }
          >
            <Copy size={16} /> Copiar link do telão
          </button>
          <a className="botao contorno pequeno" href={telao} target="_blank" rel="noreferrer">
            <MonitorPlay size={16} /> Abrir o telão aqui
          </a>
        </div>
      </section>

      <SecaoRegras />

      {SALAS && <SecaoSala />}

      <section className="cartao">
        <h3 className="secao-titulo">Nome da equipe</h3>
        <form
          className="linha-form"
          onSubmit={(e) => {
            e.preventDefault();
            Acoes.renomearCelula(m, nomeCelula);
            tocar("ok");
            avisar({ texto: "Nome salvo.", tipo: "ok" });
          }}
        >
          <input
            value={nomeCelula}
            onChange={(e) => setNomeCelula(e.target.value)}
            maxLength={60}
            aria-label="Nome da equipe"
          />
          <button className="botao primario pequeno" disabled={!nomeCelula.trim() || nomeCelula === nome}>
            Salvar
          </button>
        </form>
      </section>

      <section className="cartao">
        <h3 className="secao-titulo">
          <KeyRound size={18} /> Senhas de organizador
        </h3>
        <p className="dica">
          Esta sala tem <strong>{senhas}</strong> {senhas === 1 ? "senha de organizador" : "senhas de organizador"}. Qualquer uma
          abre o painel, e vários organizadores podem usar o painel ao mesmo tempo, cada um no seu celular. Elas são separadas
          da senha da sala (a dos membros). Espaços, acentos e maiúsculas não fazem diferença.
        </p>
        <p className="dica">
          <strong>Para chamar outro organizador:</strong> mande o link da sala. Ele abre o link, toca em{" "}
          <strong>Sou organizador</strong> (na tela de entrada ou, se já entrou como membro, no alto da tela ou no perfil) e
          digita{" "}
          {ehPadrao
            ? "a senha de organizador dele."
            : "a senha pessoal dele, se for organizador da equipe, ou uma senha de organizador desta sala."}
        </p>
        {entrouPelaCelula && (
          <p className="dica">
            Você entrou neste painel com a sua senha pessoal. Para trocá-la, use os Ajustes do painel da{" "}
            {celulaPadrao()?.nome ?? "equipe"}.
          </p>
        )}
        <div className="grade-senhas">
          {!entrouPelaCelula && (
            <FormSenha
              titulo="Trocar a minha senha"
              texto="Troca só a senha com que você entrou neste aparelho. As outras continuam valendo."
              botao="Trocar senha"
              icone={<KeyRound size={16} />}
              aoSalvar={async (s) => {
                await m.trocarSenha(s);
                tocar("ok");
                avisar({ texto: "Sua senha de organizador foi trocada.", tipo: "ok" });
              }}
            />
          )}
          <FormSenha
            titulo="Adicionar outra senha"
            texto="Para outro organizador ou LT ter a própria senha. Ele entra no painel com ela pelo botão Sou organizador."
            botao="Adicionar senha"
            icone={<Plus size={16} />}
            aoSalvar={async (s) => {
              await m.adicionarSenha(s);
              tocar("ok");
              avisar({ texto: "Nova senha de organizador adicionada.", tipo: "ok" });
            }}
          />
        </div>
      </section>

      {!ehPadrao && celulaPadrao() && <SecaoLideresDaCelula />}

      {SALAS && ehPadrao && (
        <section className="cartao">
          <h3 className="secao-titulo">
            <Users size={18} /> Senha geral (organizador central)
          </h3>
          <p className="dica">
            {gerais
              ? "A senha geral está cadastrada. Ela serve só para outras pessoas criarem salas temporárias (3 dias) pela página inicial. Ela não abre este painel."
              : "Nenhuma senha geral cadastrada. Com ela, outras pessoas criam salas temporárias (3 dias) pela página inicial, sem acesso a este painel."}
          </p>
          <FormSenha
            titulo={gerais ? "Trocar a senha geral" : "Cadastrar senha geral"}
            texto="A senha antiga para de funcionar na hora. Salas temporárias já criadas continuam até vencer."
            botao={gerais ? "Trocar senha geral" : "Cadastrar"}
            icone={<KeyRound size={16} />}
            aoSalvar={async (s) => {
              await m.definirSenhaGeral(s);
              tocar("ok");
              avisar({ texto: "Senha geral salva.", tipo: "ok" });
            }}
          />
        </section>
      )}

      <section className="cartao">
        <h3 className="secao-titulo">
          <RotateCcw size={18} /> Começar de novo
        </h3>
        <p className="dica">
          Apaga todos os resultados e volta o telão para a passarela. Categorias e participantes continuam. Não dá
          para desfazer.
        </p>
        <button className="botao perigo pequeno" onClick={() => setZerar(true)}>
          <RotateCcw size={16} /> Apagar os resultados
        </button>
      </section>

      <section className="cartao">
        <h3 className="secao-titulo">
          <DatabaseBackup size={18} /> Backup
        </h3>
        <p className="dica">
          Os relays são gratuitos e sem garantia. Baixe um backup de vez em quando: o arquivo vem criptografado e só
          abre com o link da equipe.
        </p>
        <div className="linha-botoes">
          <button
            className="botao contorno pequeno"
            onClick={() => {
              const blob = new Blob([JSON.stringify(m.exportarBackup())], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `oscar-backup-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 2000);
            }}
          >
            <Download size={16} /> Baixar backup
          </button>
          <button className="botao contorno pequeno" onClick={() => arquivo.current?.click()}>
            <Upload size={16} /> Restaurar backup
          </button>
          <input
            ref={arquivo}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              void f
                .text()
                .then((t) => m.importarBackup(JSON.parse(t)))
                .then((n) =>
                  avisar({
                    texto: n
                      ? `Backup restaurado (${n} documentos). Reenviando aos relays…`
                      : "Esse arquivo não é um backup desta equipe.",
                    tipo: n ? "ok" : "erro",
                  }),
                )
                .catch(() => avisar({ texto: "Não consegui ler esse arquivo.", tipo: "erro" }));
            }}
          />
        </div>
      </section>

      <div className="linha-botoes quebra">
        <button className="botao contorno" onClick={irParaInicio}>
          <DoorOpen size={18} /> Ir para outra sala
        </button>
        <button className="botao contorno" onClick={pedirSaida}>
          <LogOut size={18} /> Sair do modo organizador
        </button>
      </div>

      <Confirmar
        aberto={zerar}
        titulo="Apagar todos os resultados?"
        texto={
          <p>
            Os vencedores de todas as categorias somem e o telão volta para a passarela. Não dá para desfazer.
          </p>
        }
        confirmar="Apagar"
        perigo
        digitar="ZERAR"
        aoConfirmar={() => {
          Acoes.zerarResultados(m);
          setZerar(false);
          avisar({ texto: "Pronto: resultados apagados.", tipo: "ok" });
        }}
        aoCancelar={() => setZerar(false)}
      />
    </div>
  );
}

/** Regras da votação: tempos, em quantas pessoas cada um vota, voto em si mesmo, quantos indicados e se a lista aparece antes. */
function SecaoRegras() {
  const m = useMotor();
  const avisar = useAvisar();
  const a = useAjustes();
  const [f, setF] = useState<AjustesOscar>(a);
  const assinatura = JSON.stringify(a);
  useEffect(() => setF(a), [assinatura]); // eslint-disable-line react-hooks/exhaustive-deps
  const mudou = JSON.stringify(f) !== assinatura;
  const numero = (
    k: "segIndicacao" | "segVotacao" | "segDiscurso" | "indicados" | "escolhas",
    rotulo: string,
    min: number,
    max: number,
    sufixo: string,
  ) => (
    <label className="campo campo-numero">
      <span>{rotulo}</span>
      <div className="numero-com-sufixo">
        <input
          type="number"
          min={min}
          max={max}
          value={f[k]}
          onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })}
        />
        <small>{sufixo}</small>
      </div>
    </label>
  );
  return (
    <section className="cartao">
      <h3 className="secao-titulo">
        <SlidersHorizontal size={18} /> Regras da votação
      </h3>
      <div className="grade-numeros">
        {numero("segIndicacao", "Tempo da indicação", 10, 600, "seg")}
        {numero("segVotacao", "Tempo da votação", 10, 600, "seg")}
        {numero("segDiscurso", "Tempo do discurso", 10, 300, "seg")}
        {numero("escolhas", "Cada um vota em", 1, 3, f.escolhas === 1 ? "pessoa" : "pessoas")}
        {numero("indicados", "Indicados por categoria", 1, 5, f.indicados === 1 ? "pessoa" : "pessoas")}
      </div>
      <p className="dica">
        Com 1 indicado por categoria, a votação já decide: quem tiver mais votos ganha. Com 2 ou mais, primeiro o
        pessoal indica e os mais indicados vão para a votação final, onde cada um vota em 1. Empate não tem
        desempate: quem empata divide o lugar e, no 1º lugar, todos ganham.
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={f.votoProprio}
          onChange={(e) => setF({ ...f, votoProprio: e.target.checked })}
        />
        <span>Pode indicar e votar em si mesmo</span>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={f.mostrarCategorias}
          onChange={(e) => setF({ ...f, mostrarCategorias: e.target.checked })}
        />
        <span>Mostrar a lista de categorias no celular antes da cerimônia (sem isso, é surpresa)</span>
      </label>
      <button
        className="botao primario pequeno"
        disabled={!mudou}
        onClick={() => {
          Acoes.salvarAjustes(m, {
            ...f,
            segIndicacao: Math.max(10, Math.min(600, Math.round(f.segIndicacao) || 45)),
            segVotacao: Math.max(10, Math.min(600, Math.round(f.segVotacao) || 30)),
            segDiscurso: Math.max(10, Math.min(300, Math.round(f.segDiscurso) || 30)),
            indicados: Math.max(1, Math.min(5, Math.round(f.indicados) || 3)),
            escolhas: Math.max(1, Math.min(3, Math.round(f.escolhas) || 1)),
          });
          avisar({ texto: "Regras salvas.", tipo: "ok" });
        }}
      >
        <Check size={16} /> Salvar regras
      </button>
    </section>
  );
}

/** Entrada por nome e senha: os membros acham a sala digitando equipe, setor, unidade e a senha. */
function SecaoSala() {
  const m = useMotor();
  const avisar = useAvisar();
  const { nome, sala } = useSala();
  const senhaAtual = m.senhaDaSala();
  const [editando, setEditando] = useState(false);
  const [ident, setIdent] = useState<IdentidadeSala>({ celula: "", setor: "", unidade: "" });
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [verSenha, setVerSenha] = useState(false);
  const [desativar, setDesativar] = useState(false);
  const pronto = identidadeValida(ident) && senhaSalaValida(senha);
  const abrirEdicao = () => {
    setIdent(
      sala
        ? { celula: sala.celula, setor: sala.setor, unidade: sala.unidade }
        : { celula: nome, setor: "", unidade: "" },
    );
    setSenha("");
    setErro("");
    setEditando(true);
  };

  const salvar = async () => {
    setSalvando(true);
    setErro("");
    try {
      const id = limparIdentidade(ident);
      const { topico, chave } = await chaveDaSala(id, senha);
      const r = await buscarSala(topico, chave, relays());
      if (r.status === "sem-conexao") {
        setErro("Não consegui me conectar agora. Confira a internet e tente de novo.");
        return;
      }
      if (r.status === "achou" && r.dados.token !== m.celula.token) {
        setErro("Já existe outra sala com esse nome e essa senha. Escolha outra senha.");
        return;
      }
      const env = await selarSala(chave, topico, { ...id, token: m.celula.token, criadoEm: Date.now() });
      m.definirSala({ ...id, topico, env }, senha.trim());
      tocar("ok");
      avisar({ texto: "Pronto: os membros já podem entrar com o nome e a senha da sala.", tipo: "ok" });
      setEditando(false);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section className="cartao">
      <h3 className="secao-titulo">
        <Lock size={18} /> Sala fechada
      </h3>
      {!editando ? (
        sala ? (
          <>
            <p className="dica">
              Os membros entram pelo site digitando estes dados e a senha da sala, sem precisar do link. Nenhuma outra
              equipe vê esta sala.
            </p>
            <dl className="membro-dados">
              <dt>Equipe</dt>
              <dd>{sala.celula}</dd>
              {sala.setor && (
                <>
                  <dt>Setor</dt>
                  <dd>{sala.setor}</dd>
                </>
              )}
              {sala.unidade && (
                <>
                  <dt>Unidade</dt>
                  <dd>{sala.unidade}</dd>
                </>
              )}
              <dt>Senha da sala</dt>
              <dd>
                {senhaAtual ? (
                  <span className="senha-sala">
                    {verSenha ? senhaAtual : "•".repeat(Math.min(12, senhaAtual.length))}
                    <button
                      className="botao-icone mini"
                      onClick={() => setVerSenha((x) => !x)}
                      aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
                    >
                      {verSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </span>
                ) : (
                  "Definida por outro aparelho de organizador"
                )}
              </dd>
            </dl>
            <div className="linha-botoes">
              <button className="botao contorno pequeno" onClick={abrirEdicao}>
                Mudar nome ou senha
              </button>
              <button className="botao fantasma pequeno perigo-texto" onClick={() => setDesativar(true)}>
                Desativar
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="dica">
              Ative para os membros entrarem pelo site digitando o nome da equipe (e, se tiver, setor e unidade) e uma
              senha, sem precisar do link. A sala é fechada: outras equipes não veem nem se misturam com a sua.
            </p>
            <button className="botao primario pequeno" onClick={abrirEdicao}>
              <Lock size={16} /> Ativar sala fechada
            </button>
          </>
        )
      ) : (
        <form
          className="form-sala"
          onSubmit={(e) => {
            e.preventDefault();
            if (pronto && !salvando) void salvar();
          }}
        >
          {sala && (
            <p className="dica pequena">
              Ao salvar, o nome e a senha antigos deixam de funcionar para quem ainda não entrou.
            </p>
          )}
          <CamposSala ident={ident} setIdent={setIdent} foco />
          <label className="campo">
            <span>Senha da sala (para todos entrarem, mínimo {MIN_SENHA_SALA} caracteres)</span>
            <input
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <div className="linha-botoes">
            <button type="button" className="botao fantasma pequeno" onClick={() => setEditando(false)}>
              Cancelar
            </button>
            <button className="botao primario pequeno" disabled={!pronto || salvando}>
              {salvando ? <LoaderCircle className="girar" size={16} /> : <Lock size={16} />} Salvar sala
            </button>
          </div>
        </form>
      )}
      <Confirmar
        aberto={desativar}
        titulo="Desativar a sala fechada?"
        texto={
          <p>
            Ninguém mais consegue entrar digitando o nome e a senha. Quem já está na sala continua, e o link segue
            funcionando.
          </p>
        }
        confirmar="Desativar"
        perigo
        aoConfirmar={() => {
          m.definirSala(null);
          setDesativar(false);
          avisar({ texto: "Sala fechada desativada.", tipo: "ok" });
        }}
        aoCancelar={() => setDesativar(false)}
      />
    </section>
  );
}
