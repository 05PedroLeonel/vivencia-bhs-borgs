// Categorias: a ordem da cerimônia, criar e editar, escolher entre as 100 prontas e o jeito de
// escolher os indicados (o pessoal indica, os organizadores escolhem ou todo mundo concorre).
import { ArrowDown, ArrowUp, Check, LayoutList, ListPlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import * as Acoes from "../lib/acoes";
import { DICAS_MODO, LIMITES, MODOS, ROTULOS_MODO, type Categoria, type Modo } from "../lib/oscar";
import { SUGESTOES } from "../lib/sugestoes";
import { Confirmar, Folha, useAvisar, Vazio } from "../ui/comum";
import { useCategorias, useImagemCategoria, useMotor, useResultados } from "../ui/contexto";
import { EscolherImagemCategoria, ImagemCategoria } from "../ui/imagemCategoria";
import { tocar } from "../ui/efeitos";

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function Categorias() {
  const m = useMotor();
  const cats = useCategorias();
  const res = useResultados();
  const avisar = useAvisar();
  const [editar, setEditar] = useState<Categoria | "nova" | null>(null);
  const [prontas, setProntas] = useState(false);
  const [apagar, setApagar] = useState<Categoria | null>(null);
  const [modoTodas, setModoTodas] = useState<Modo | null>(null);

  const mover = (i: number, d: -1 | 1) => {
    const ids = cats.map((c) => c.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    tocar("toque");
    Acoes.ordenarCategorias(m, ids);
  };

  return (
    <div className="categorias">
      <div className="topo-aba">
        <div>
          <h2 className="titulo-aba">Categorias</h2>
          <p className="dica">
            {cats.length} {cats.length === 1 ? "categoria" : "categorias"} na ordem da cerimônia.
          </p>
        </div>
        <div className="linha-botoes">
          <button className="botao primario pequeno" onClick={() => setProntas(true)}>
            <ListPlus size={16} /> Escolher das prontas
          </button>
          <button className="botao contorno pequeno" onClick={() => setEditar("nova")}>
            <Plus size={16} /> Criar categoria
          </button>
        </div>
      </div>

      {cats.length === 0 ? (
        <Vazio
          icone={<LayoutList size={32} />}
          titulo="Nenhuma categoria"
          texto="Escolha entre as 100 prontas ou crie as suas."
        />
      ) : (
        <ol className="lista-categorias-lider">
          {cats.map((c, i) => (
            <li key={c.id} className={res.has(c.id) ? "entregue" : ""}>
              <span className="cat-num">{i + 1}</span>
              {c.img ? <ImagemCategoria id={c.id} className="miniatura" /> : null}
              <div className="cat-textos">
                <strong>{c.titulo}</strong>
                {c.descricao && <span>{c.descricao}</span>}
                <small>
                  {ROTULOS_MODO[c.modo]}
                  {res.has(c.id) && (
                    <>
                      {", "}
                      <Check size={12} /> entregue
                    </>
                  )}
                </small>
              </div>
              <div className="cat-acoes">
                <button className="botao-icone" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>
                  <ArrowUp size={18} />
                </button>
                <button
                  className="botao-icone"
                  aria-label="Descer"
                  disabled={i === cats.length - 1}
                  onClick={() => mover(i, 1)}
                >
                  <ArrowDown size={18} />
                </button>
                <button className="botao-icone" aria-label={`Editar ${c.titulo}`} onClick={() => setEditar(c)}>
                  <Pencil size={18} />
                </button>
                <button
                  className="botao-icone perigo-texto"
                  aria-label={`Apagar ${c.titulo}`}
                  onClick={() => setApagar(c)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {cats.length > 1 && (
        <section className="cartao">
          <h3 className="secao-titulo">Mesmo jeito para todas</h3>
          <p className="dica">Muda como saem os indicados em todas as categorias de uma vez.</p>
          <div className="modos">
            {MODOS.map((modo) => (
              <button key={modo} className="modo" onClick={() => setModoTodas(modo)}>
                {ROTULOS_MODO[modo]}
              </button>
            ))}
          </div>
        </section>
      )}

      <EditarCategoria
        alvo={editar}
        aoFechar={() => setEditar(null)}
        aoSalvar={(titulo, descricao, modo, imagem) => {
          if (editar === "nova") {
            const c = Acoes.novaCategoria(m, titulo, descricao);
            if (modo !== c.modo) Acoes.salvarCategoria(m, { ...c, modo });
            if (imagem) Acoes.definirImagemCategoria(m, c.id, imagem);
            avisar({ texto: "Categoria criada.", tipo: "ok" });
          } else if (editar) {
            Acoes.salvarCategoria(m, { ...editar, titulo, descricao, modo });
            if (imagem !== undefined) Acoes.definirImagemCategoria(m, editar.id, imagem);
            avisar({ texto: "Categoria salva.", tipo: "ok" });
          }
          setEditar(null);
        }}
      />
      <Prontas aberta={prontas} aoFechar={() => setProntas(false)} existentes={cats} />
      <Confirmar
        aberto={!!apagar}
        titulo="Apagar esta categoria?"
        texto={
          <p>
            <strong>{apagar?.titulo}</strong> sai da cerimônia
            {apagar && res.has(apagar.id) ? " e o vencedor dela some do mural" : ""}.
          </p>
        }
        confirmar="Apagar"
        perigo
        aoConfirmar={() => {
          if (apagar) {
            if (res.has(apagar.id)) Acoes.refazerCategoria(m, apagar.id);
            Acoes.removerCategoria(m, apagar.id);
          }
          setApagar(null);
        }}
        aoCancelar={() => setApagar(null)}
      />
      <Confirmar
        aberto={!!modoTodas}
        titulo="Mudar todas as categorias?"
        texto={<p>Todas passam a usar: {modoTodas ? ROTULOS_MODO[modoTodas] : ""}.</p>}
        confirmar="Mudar todas"
        aoConfirmar={() => {
          if (modoTodas) Acoes.modoEmTodas(m, modoTodas);
          setModoTodas(null);
          avisar({ texto: "Pronto: todas as categorias mudaram.", tipo: "ok" });
        }}
        aoCancelar={() => setModoTodas(null)}
      />
    </div>
  );
}

function EditarCategoria({
  alvo,
  aoFechar,
  aoSalvar,
}: {
  alvo: Categoria | "nova" | null;
  aoFechar: () => void;
  /** imagem: undefined = não mexeu; null = tirou; texto = nova imagem */
  aoSalvar: (titulo: string, descricao: string, modo: Modo, imagem: string | null | undefined) => void;
}) {
  const atual = alvo && alvo !== "nova" ? alvo : null;
  const imagemAtual = useImagemCategoria(atual?.img ? atual.id : null);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [modo, setModo] = useState<Modo>("pessoal");
  const [imagem, setImagem] = useState<string | null | undefined>(undefined);
  const [aberto, setAberto] = useState<string | null>(null);
  const chave = alvo === "nova" ? "nova" : (atual?.id ?? null);
  if (chave !== aberto) {
    setAberto(chave);
    setTitulo(atual?.titulo ?? "");
    setDescricao(atual?.descricao ?? "");
    setModo(atual?.modo ?? "pessoal");
    setImagem(undefined);
  }
  const t = titulo.replace(/\s+/g, " ").trim();
  return (
    <Folha aberta={!!alvo} aoFechar={aoFechar} titulo={atual ? "Editar categoria" : "Nova categoria"}>
      <form
        className="form-categoria"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (t.length >= 2) aoSalvar(t, descricao.trim(), modo, imagem);
        }}
      >
        <h2 className="folha-titulo">{atual ? "Editar categoria" : "Nova categoria"}</h2>
        <label className="campo">
          <span>Nome da categoria</span>
          <input
            value={titulo}
            onChange={(ev) => setTitulo(ev.target.value)}
            maxLength={LIMITES.titulo}
            placeholder="Ex.: Chef do Lanche"
          />
        </label>
        <label className="campo">
          <span>Descrição (aparece no telão)</span>
          <textarea
            value={descricao}
            onChange={(ev) => setDescricao(ev.target.value)}
            maxLength={LIMITES.descricao}
            rows={3}
            placeholder="Ex.: Para quem sempre traz o melhor lanche da equipe."
          />
          <small className="contador-letras">
            {descricao.length}/{LIMITES.descricao}
          </small>
        </label>
        <fieldset className="campo">
          <legend>Imagem (aparece no telão e nos celulares)</legend>
          <EscolherImagemCategoria imagem={imagem === undefined ? imagemAtual : imagem} aoMudar={setImagem} />
        </fieldset>
        <fieldset className="campo">
          <legend>Como saem os indicados</legend>
          <div className="opcoes-modo">
            {MODOS.map((x) => (
              <label key={x} className={`opcao-modo ${modo === x ? "ativa" : ""}`}>
                <input type="radio" name="modo" checked={modo === x} onChange={() => setModo(x)} />
                <strong>{ROTULOS_MODO[x]}</strong>
                <span>{DICAS_MODO[x]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button className="botao primario largo" disabled={t.length < 2}>
          <Check size={18} /> {atual ? "Salvar categoria" : "Criar categoria"}
        </button>
      </form>
    </Folha>
  );
}

function Prontas({ aberta, aoFechar, existentes }: { aberta: boolean; aoFechar: () => void; existentes: Categoria[] }) {
  const m = useMotor();
  const avisar = useAvisar();
  const [busca, setBusca] = useState("");
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const ja = useMemo(() => new Set(existentes.map((c) => semAcento(c.titulo))), [existentes]);
  const q = semAcento(busca);
  const lista = q
    ? SUGESTOES.filter((s) => semAcento(s.titulo).includes(q) || semAcento(s.descricao).includes(q))
    : SUGESTOES;
  const fechar = () => {
    setMarcadas(new Set());
    setBusca("");
    aoFechar();
  };
  return (
    <Folha aberta={aberta} aoFechar={fechar} titulo="Categorias prontas" larga>
      <h2 className="folha-titulo">Categorias prontas</h2>
      <p className="dica">Marque as que você quer. Depois dá para mudar o nome, a descrição e a ordem.</p>
      <label className="votacao-busca">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={busca}
          onChange={(ev) => setBusca(ev.target.value)}
          placeholder="Procurar (ex.: café, planilha)"
        />
      </label>
      <ul className="lista-prontas">
        {lista.map((s) => {
          const existe = ja.has(semAcento(s.titulo));
          const marcada = marcadas.has(s.titulo);
          return (
            <li key={s.titulo}>
              <label className={`pronta ${marcada ? "marcada" : ""} ${existe ? "existe" : ""}`}>
                <input
                  type="checkbox"
                  disabled={existe}
                  checked={marcada || existe}
                  onChange={() => {
                    const n = new Set(marcadas);
                    if (marcada) n.delete(s.titulo);
                    else n.add(s.titulo);
                    setMarcadas(n);
                  }}
                />
                <span>
                  <strong>{s.titulo}</strong>
                  <small>{existe ? "Já está na lista" : s.descricao}</small>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="folha-rodape">
        <button
          className="botao primario largo"
          disabled={!marcadas.size}
          onClick={() => {
            const escolhidas = SUGESTOES.filter((s) => marcadas.has(s.titulo));
            Acoes.adicionarSugestoes(m, escolhidas);
            avisar({
              texto: `${escolhidas.length} ${escolhidas.length === 1 ? "categoria adicionada" : "categorias adicionadas"}.`,
              tipo: "ok",
            });
            fechar();
          }}
        >
          <ListPlus size={18} /> Adicionar {marcadas.size || ""} {marcadas.size === 1 ? "categoria" : "categorias"}
        </button>
      </div>
    </Folha>
  );
}
