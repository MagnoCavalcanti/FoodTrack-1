/**
 * Rotas de alimentos (/api/alimentos/).
 * Um alimento é o "produto" (nome, categoria, medida). A quantidade e a
 * validade ficam no estoque (lote), em estoques.ts.
 */
import { comConsulta, request } from "./cliente.ts";
import type { FoodItem, NovoAlimento } from "./tipos/alimento.ts";

/** Lista os alimentos do restaurante visível. Superusuário informa o id. */
export function listFoods(token: string, restaurante?: number) {
  return request<FoodItem[]>(comConsulta("alimentos/", { restaurante }), token);
}

/** Cadastra um alimento. Usuário comum fica preso ao próprio restaurante. */
export function createFood(token: string, data: NovoAlimento, restaurante?: number) {
  return request<FoodItem>(comConsulta("alimentos/", { restaurante }), token, {
    method: "POST",
    body: JSON.stringify(data), // o objeto vira texto JSON para ir no corpo
  });
}
