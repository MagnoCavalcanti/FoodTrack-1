/**
 * Rotas de desperdício (/api/desperdicios/).
 *
 * Atenção à regra de saldo: o backend só desconta o lote ao CRIAR a baixa.
 * Ao editar ou excluir, quem corrige o saldo do lote é o App.tsx
 * (funções editWaste e removeWaste).
 */
import { comConsulta, request } from "./cliente.ts";
import type { FiltroDesperdicio, MotivoDesperdicio, NovoDesperdicio, WasteRecord } from "./tipos/desperdicio.ts";

/** Lista o histórico de perdas do restaurante, com filtros opcionais de período, motivo, usuário e lote. */
export function listWaste(token: string, filtro: FiltroDesperdicio = {}, restaurante?: number) {
  return request<WasteRecord[]>(comConsulta("desperdicios/", { ...filtro, restaurante }), token);
}

/** Registra uma perda. A conta autora é a do token, não a enviada no corpo. */
export function createWaste(token: string, data: NovoDesperdicio, restaurante?: number) {
  return request<WasteRecord>(comConsulta("desperdicios/", { restaurante }), token, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/** Altera uma perda já lançada. O backend não ajusta o lote na edição. */
export function updateWaste(token: string, id: number, data: Partial<NovoDesperdicio>, restaurante?: number) {
  return request<WasteRecord>(comConsulta(`desperdicios/${id}/`, { restaurante }), token, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

/** Exclui uma perda. O backend não devolve a quantidade ao lote na exclusão. */
export function deleteWaste(token: string, id: number, restaurante?: number) {
  return request<void>(comConsulta(`desperdicios/${id}/`, { restaurante }), token, { method: "DELETE" });
}

/** Lista os motivos oficiais de desperdício para montar formulários e filtros. */
export function listWasteReasons(token: string) {
  return request<MotivoDesperdicio[]>("desperdicios/motivos/", token);
}
