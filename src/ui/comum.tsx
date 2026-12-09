// Componentes compartilhados: personagem, folhas (bottom sheets), modais, avisos.
import { ChevronLeft, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { tocar } from "./efeitos";

/** Cores dos personagens: o verde e o azul-violeta da BHS primeiro, depois tons para diferenciar. */
export const CORES_PERSONAGEM = [
  "#1CE766",
  "#7C82FF",
  "#FFFFFF",
  "#2DD4BF",
  "#FFC857",
  "#FF8A65",
  "#F472B6",
  "#A3A3A3",
];

export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  const a = [...p[0]][0] ?? "";
  const b = p.length > 1 ? ([...p[p.length - 1]][0] ?? "") : ([...p[0]][1] ?? "");
  return (a + b).toUpperCase();
}

export function corTexto(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#fff";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.36 ? "#1B1F2A" : "#FFFFFF";
}

export const estilo = (o: Record<string, string | number | undefined>): CSSProperties => o as CSSProperties;

export const primeiroNome = (nome: string): string => nome.trim().split(/\s+/)[0] || nome;

/** Personagem simples (cabeça e corpo) na cor escolhida, com a inicial no peito, ou a foto da pessoa. */
export function Personagem({
  nome,
  cor,
  foto,
  tamanho = 40,
  online,
  voce,
  feito,
  rotulo,
  className = "",
}: {
  nome: string;
  cor: string;
  /** foto (data URL): aparece no lugar do boneco */
  foto?: string | null;
  tamanho?: number;
  online?: boolean;
  voce?: boolean;
  /** mostra um "check" (terminou a etapa) */
  feito?: boolean;
  /** texto embaixo (ex.: o primeiro nome) */
  rotulo?: string;
  className?: string;
}) {
  const inicial = [...nome.trim()][0]?.toUpperCase() ?? "?";
  return (
    <span
      className={`personagem ${voce ? "voce" : ""} ${className}`}
      style={estilo({ "--cor": cor, "--tam": `${tamanho}px` })}
      title={nome}
      role="img"
      aria-label={`${nome}${voce ? " (você)" : ""}${online ? ", online agora" : ""}${feito ? ", terminou" : ""}`}
    >
      <span className={`personagem-figura ${foto ? "com-foto" : ""}`}>
        {foto ? (
          <img src={foto} alt="" className="personagem-foto" draggable={false} loading="lazy" decoding="async" />
        ) : (
          <svg viewBox="0 0 40 48" aria-hidden="true">
            <circle cx="20" cy="11" r="9" />
            <path d="M4 47.5C4 34.5 11 26.5 20 26.5S36 34.5 36 47.5Z" />
            <text x="20" y="42" textAnchor="middle" fill={corTexto(cor)}>
              {inicial}
            </text>
          </svg>
        )}
        {online && <span className="personagem-online" />}
        {feito && <span className="personagem-feito">✓</span>}
      </span>
      {rotulo && <span className="personagem-rotulo">{rotulo}</span>}
    </span>
  );
}

export function Barra({ valor, cor, rotulo }: { valor: number; cor?: string; rotulo?: string }) {
  const p = Math.max(0, Math.min(1, valor));
  return (
    <div
      className="barra"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p * 100)}
      aria-label={rotulo}
      style={estilo({ "--p": p, "--cor-barra": cor })}
    >
      <span />
    </div>
  );
}

/** Número que "conta" até o valor novo. */
export function Contador({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(valor);
  const anterior = useRef(valor);
  useEffect(() => {
    const de = anterior.current;
    anterior.current = valor;
    if (de === valor) return;
    const inicio = performance.now();
    const dur = 700;
    let raf = 0;
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / dur);
      const e = 1 - (1 - t) ** 3;
      setMostrado(Math.round(de + (valor - de) * e));
      if (t < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <>{mostrado.toLocaleString("pt-BR")}</>;
}

export function usePresenca(aberto: boolean, ms = 260) {
  const [montado, setMontado] = useState(aberto);
  const [saindo, setSaindo] = useState(false);
  useEffect(() => {
    if (aberto) {
      setMontado(true);
      setSaindo(false);
      return;
    }
    if (!montado) return;
    setSaindo(true);
    const t = setTimeout(() => {
      setMontado(false);
      setSaindo(false);
    }, ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);
  return { montado, saindo };
}

function useEsc(ativo: boolean, fn: () => void) {
  useEffect(() => {
    if (!ativo) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") fn();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [ativo, fn]);
}

/** Folha que sobe de baixo (bottom sheet). Arraste para baixo para fechar. */
export function Folha({
  aberta,
  aoFechar,
  titulo,
  children,
  cor,
  larga,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
  cor?: string;
  larga?: boolean;
}) {
  const { montado, saindo } = usePresenca(aberta);
  const [arraste, setArraste] = useState(0);
  const inicioY = useRef<number | null>(null);
  useEsc(aberta, aoFechar);
  useEffect(() => {
    if (!aberta) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [aberta]);
  if (!montado) return null;
  const soltar = () => {
    if (arraste > 110) aoFechar();
    setArraste(0);
    inicioY.current = null;
  };
  return createPortal(
    <div className={`folha-fundo ${saindo ? "saindo" : ""}`} onClick={aoFechar}>
      <div
        className={`folha ${larga ? "larga" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        style={estilo({ "--cor": cor, transform: arraste ? `translateY(${arraste}px)` : undefined })}
      >
        <div
          className="folha-alca"
          onPointerDown={(e) => {
            inicioY.current = e.clientY;
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (inicioY.current !== null) setArraste(Math.max(0, e.clientY - inicioY.current));
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          <span />
        </div>
        <button className="folha-fechar" aria-label="Fechar" onClick={aoFechar}>
          <X size={20} />
        </button>
        <div className="folha-conteudo">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Modal({
  aberto,
  aoFechar,
  titulo,
  children,
  tremer,
}: {
  aberto: boolean;
  aoFechar?: () => void;
  titulo: string;
  children: ReactNode;
  tremer?: number;
}) {
  const { montado, saindo } = usePresenca(aberto, 200);
  const fechar = useCallback(() => aoFechar?.(), [aoFechar]);
  useEsc(aberto && !!aoFechar, fechar);
  if (!montado) return null;
  return createPortal(
    <div className={`modal-fundo ${saindo ? "saindo" : ""}`} onClick={fechar}>
      <div
        key={tremer}
        className={`modal ${tremer ? "tremer" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        {aoFechar && (
          <button className="modal-fechar" aria-label="Fechar" onClick={fechar}>
            <X size={20} />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Confirmar({
  aberto,
  titulo,
  texto,
  confirmar,
  perigo,
  digitar,
  aoConfirmar,
  aoCancelar,
}: {
  aberto: boolean;
  titulo: string;
  texto: ReactNode;
  confirmar: string;
  perigo?: boolean;
  /** exige digitar esta palavra para liberar o botão */
  digitar?: string;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}) {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    if (aberto) setTxt("");
  }, [aberto]);
  const liberado = !digitar || txt.trim().toUpperCase() === digitar.toUpperCase();
  return (
    <Modal aberto={aberto} aoFechar={aoCancelar} titulo={titulo}>
      <h2 className="modal-titulo">{titulo}</h2>
      <div className="modal-texto">{texto}</div>
      {digitar && (
        <label className="campo">
          <span>
            Para confirmar, digite <strong>{digitar}</strong>
          </span>
          <input value={txt} onChange={(e) => setTxt(e.target.value)} autoComplete="off" />
        </label>
      )}
      <div className="modal-acoes">
        <button className="botao secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button
          className={`botao ${perigo ? "perigo" : "primario"}`}
          disabled={!liberado}
          onClick={() => {
            tocar("toque");
            aoConfirmar();
          }}
        >
          {confirmar}
        </button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ avisos (toasts)

interface Aviso {
  id: number;
  texto: string;
  tipo?: "ok" | "erro" | "info";
  acao?: { rotulo: string; fazer: () => void };
}
type Avisar = (a: Omit<Aviso, "id"> & { duracao?: number }) => void;
const CtxAvisos = createContext<Avisar>(() => {});

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const avisar = useCallback<Avisar>((a) => {
    const id = Math.random();
    setLista((l) => [...l.slice(-2), { ...a, id }]);
    setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), a.duracao ?? 4200);
  }, []);
  return (
    <CtxAvisos.Provider value={avisar}>
      {children}
      {createPortal(
        <div className="avisos" aria-live="polite">
          {lista.map((a) => (
            <div key={a.id} className={`aviso ${a.tipo ?? "info"}`} role="status">
              <span>{a.texto}</span>
              {a.acao && (
                <button
                  onClick={() => {
                    a.acao?.fazer();
                    setLista((l) => l.filter((x) => x.id !== a.id));
                  }}
                >
                  {a.acao.rotulo}
                </button>
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </CtxAvisos.Provider>
  );
}

export const useAvisar = (): Avisar => useContext(CtxAvisos);

// ------------------------------------------------------------------ pedaços

export function Cabecalho({
  titulo,
  sub,
  voltar,
  cor,
  direita,
}: {
  titulo: ReactNode;
  sub?: ReactNode;
  voltar?: () => void;
  cor?: string;
  direita?: ReactNode;
}) {
  return (
    <header className="cabecalho" style={estilo({ "--cor": cor })}>
      {voltar && (
        <button className="botao-icone" onClick={voltar} aria-label="Voltar">
          <ChevronLeft size={24} />
        </button>
      )}
      <div className="cabecalho-textos">
        <h1>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {direita}
    </header>
  );
}

export function Vazio({ icone, titulo, texto }: { icone?: ReactNode; titulo: string; texto?: ReactNode }) {
  return (
    <div className="vazio">
      {icone}
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ datas

const fmtData = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtDataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export const dataCurta = (t?: number) => (t ? fmtData.format(new Date(t)) : "");
export const dataHora = (t?: number) => (t ? fmtDataHora.format(new Date(t)) : "");

export function tempoRelativo(t?: number): string {
  if (!t) return "nunca";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "agora";
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return d === 1 ? "ontem" : `há ${d} dias`;
  return dataCurta(t);
}
