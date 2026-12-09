// Campos que identificam a sala: nome da equipe e, se tiver, setor e unidade.
import type { IdentidadeSala } from "../lib/sala";

export function CamposSala({
  ident,
  setIdent,
  foco,
}: {
  ident: IdentidadeSala;
  setIdent: (i: IdentidadeSala) => void;
  foco?: boolean;
}) {
  return (
    <>
      <label className="campo">
        <span>Nome da equipe</span>
        <input
          value={ident.celula}
          onChange={(e) => setIdent({ ...ident, celula: e.target.value })}
          maxLength={50}
          placeholder="Ex.: Suporte"
          autoFocus={foco}
          autoComplete="off"
        />
      </label>
      <div className="linha-campos">
        <label className="campo">
          <span>Setor (se tiver)</span>
          <input
            value={ident.setor}
            onChange={(e) => setIdent({ ...ident, setor: e.target.value })}
            maxLength={50}
            placeholder="Ex.: 2"
            autoComplete="off"
          />
        </label>
        <label className="campo">
          <span>Unidade (se tiver)</span>
          <input
            value={ident.unidade}
            onChange={(e) => setIdent({ ...ident, unidade: e.target.value })}
            maxLength={50}
            placeholder="Ex.: Matriz"
            autoComplete="off"
          />
        </label>
      </div>
    </>
  );
}
