// Datas no formato aaaa-mm-dd (dia local, sem fuso) e como mostrar.
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function isoDe(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const hojeIso = (): string => isoDe(new Date());

export function dataDeIso(iso: string): Date {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, (m || 1) - 1, d || 1);
}

/** "11/12" */
export function dataCurtaIso(iso: string): string {
  const d = dataDeIso(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** "sexta, 11 de dezembro" */
export function dataLongaIso(iso: string): string {
  const d = dataDeIso(iso);
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** Mesmo dia local? */
export const mesmoDia = (t: number, iso: string): boolean => isoDe(new Date(t)) === iso;
