/** Limpa texto de busca para usar em filtros do PostgREST (sem vírgulas, parênteses e curingas). */
export function cleanQuery(q: string | undefined) {
  return (q ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
}

export const PAGE_SIZE = 50;

export function pageFrom(v: string | undefined) {
  const n = Number(v);
  return Number.isInteger(n) && n > 1 ? n : 1;
}
