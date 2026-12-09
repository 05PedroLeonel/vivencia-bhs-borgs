// Telão: a tela do notebook no projetor (ou compartilhada na chamada). Mostra o que quem organiza
// escolheu ("palco"). Logado como organizador, também conta as respostas e os votos ao vivo.
import { KeyRound, Maximize, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { TelaoAmigo } from "../modulos/Amigo";
import { TelaoVotacao } from "../modulos/Confraternizacao";
import { TelaoReuniao } from "../modulos/Reuniao";
import { TelaoRoleta } from "../modulos/Roleta";
import { TelaoSeminario } from "../modulos/Seminario";
import { Personagem, primeiroNome } from "../ui/comum";
import { useMembros, useMotor, useNomeEquipe, useOrganizador, usePalco, useReunioes, useVersao } from "../ui/contexto";
import { Marca, StatusConexao } from "../ui/marca";
import { linkDaCelula, QrCode } from "../ui/qr";
import { LoginOrganizador } from "./Entrada";

const NOMES: Record<string, string> = {
  inicio: "",
  sem: "Seminário das sextas",
  amigo: "Amigo oculto",
  voto: "Confraternização",
  reuniao: "Reunião interativa",
  roleta: "Roleta do almoço",
};

export function Telao() {
  const m = useMotor();
  useVersao();
  const org = useOrganizador();
  const palco = usePalco();
  const membros = useMembros();
  const reunioes = useReunioes();
  const [login, setLogin] = useState(false);
  const [tela, setTela] = useState(!!document.fullscreenElement);
  const link = linkDaCelula(m.celula.token);
  const online = membros.filter((x) => m.estaOnline(x.pid)).length;

  useEffect(() => {
    const f = () => setTela(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  useEffect(() => {
    document.title = "Telão · Vivência BHS Borgs";
  }, []);

  let cena;
  switch (palco.m) {
    case "sem":
      cena = <TelaoSeminario />;
      break;
    case "amigo":
      cena = <TelaoAmigo />;
      break;
    case "voto":
      cena = <TelaoVotacao organizador={org} />;
      break;
    case "roleta":
      cena = <TelaoRoleta />;
      break;
    case "reuniao":
      cena = palco.ref && reunioes.some((r) => r.id === palco.ref) ? <TelaoReuniao id={palco.ref} /> : <Boas />;
      break;
    default:
      cena = <Boas />;
  }

  return (
    <div className={`telao ${palco.m === "inicio" ? "inicio" : ""}`}>
      <header className="telao-topo">
        <Marca />
        <span className="telao-modulo">{NOMES[palco.m]}</span>
        <div className="telao-acoes">
          <StatusConexao />
          {!org && (
            <button className="botao contorno pequeno" onClick={() => setLogin(true)} title="Para contar respostas e votos ao vivo">
              <KeyRound size={16} /> Organizador
            </button>
          )}
          {!tela && document.fullscreenEnabled && (
            <button className="botao-icone" aria-label="Tela cheia" onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}>
              <Maximize size={20} />
            </button>
          )}
        </div>
      </header>
      <main className="telao-palco" key={`${palco.m}:${palco.ref ?? ""}`}>
        {cena}
      </main>
      {palco.m !== "inicio" && (
        <aside className="telao-qr">
          <QrCode texto={link} rotulo="QR Code para entrar pelo celular" />
          <span>
            <b>Entre pelo celular</b>
            <small>
              <Users size={14} /> {online} online
            </small>
          </span>
        </aside>
      )}
      <LoginOrganizador aberto={login} aoFechar={() => setLogin(false)} />
    </div>
  );
}

/** Tela de boas-vindas: QR grande e as pessoas aparecendo conforme entram. */
function Boas() {
  const m = useMotor();
  const membros = useMembros();
  const equipe = useNomeEquipe();
  const link = linkDaCelula(m.celula.token);
  return (
    <div className="telao-boas">
      <div className="telao-boas-texto">
        <p className="telao-sobre">{equipe}</p>
        <h1 className="telao-titulo">Pegue o celular e entre</h1>
        <p className="telao-texto">Aponte a câmera para o QR Code. Nome, cor, e pronto: você está dentro.</p>
        <ul className="telao-rostos">
          {membros.map((x) => (
            <li key={x.pid} className={m.estaOnline(x.pid) ? "" : "fora"}>
              <Personagem nome={x.nome} cor={x.cor} foto={x.foto} tamanho={64} />
              <span>{primeiroNome(x.nome)}</span>
            </li>
          ))}
        </ul>
        <p className="telao-contagem">
          <b>{membros.length}</b> {membros.length === 1 ? "pessoa entrou" : "pessoas entraram"}
        </p>
      </div>
      <div className="telao-boas-qr">
        <QrCode texto={link} rotulo="QR Code para entrar pelo celular" />
      </div>
    </div>
  );
}
