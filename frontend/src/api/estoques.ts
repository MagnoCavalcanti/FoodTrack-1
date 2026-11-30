/**
 * Rotas de estoque (/api/estoques/).
 * Um estoque é um LOTE: uma quantidade de um alimento, num local, com validade.
 * O mesmo alimento pode ter vários lotes.
 */
import { comConsulta, request } from "./cliente.ts";
import type { EstoqueOrdenado, EstoqueProximo, NovoEstoque, StockItem } from "./tipos/estoque.ts";

/** Lista os lotes do restaurante, do mais recente para o mais antigo. */
export function listStocks(token: string, restaurante?: number) {
  return request<StockItem[]>(comConsulta("estoques/", { restaurante }), token);
}

/** Abre um lote de estoque ligado a um alimento do restaurante. */
export function createStock(token: string, data: NovoEstoque, restaurante?: number) {
  return request<StockItem>(comConsulta("estoques/", { restaurante }), token, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/**
 * Atualiza quantidade, validade, entrada ou localização de um lote existente.
 * PATCH = atualização parcial: só os campos enviados mudam (por isso o Partial).
 */
export function updateStock(token: string, id: number, data: Partial<Omit<StockItem, "id">>, restaurante?: number) {
  return request<StockItem>(comConsulta(`estoques/${id}/`, { restaurante }), token, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

/** Lista lotes com quantidade positiva dentro do prazo de alerta, incluindo os vencidos. */
export function listExpiringStocks(token: string, dias?: number, restaurante?: number) {
  return request<EstoqueProximo[]>(comConsulta("estoques/proximos-vencimento/", { dias, restaurante }), token);
}

/** Lista lotes com quantidade positiva na ordem em que devem ser usados. */
export function listUsageOrder(token: string, restaurante?: number) {
  return request<EstoqueOrdenado[]>(comConsulta("estoques/ordem-utilizacao/", { restaurante }), token);
}
