/**
 * Rotas de locais de armazenamento (/api/locais-armazenamento/).
 * Cada restaurante mantém a própria lista. Qualquer conta do restaurante consulta;
 * só superusuário, proprietário e gerente criam, renomeiam e excluem.
 *
 * O parâmetro "restaurante" é só do superusuário: vai na URL (?restaurante=) e,
 * na criação, também no corpo, porque o servidor precisa saber de qual restaurante
 * é o local novo. Usuário comum não envia: o servidor usa o da conta.
 */
import { comConsulta, request } from "./cliente.ts";
import type { LocalArmazenamento, NovoLocal } from "./tipos/local.ts";

/**
 * Lista os locais do restaurante. Para o superusuário, o servidor devolve os de
 * todos os restaurantes; por isso a lista é recortada pelo restaurante pedido.
 */
export async function listStorageLocations(token: string, restaurante?: number) {
  const lista = await request<LocalArmazenamento[]>(comConsulta("locais-armazenamento/", { restaurante }), token);
  return restaurante ? lista.filter((item) => item.restaurante === restaurante) : lista;
}

/** Lê um local pelo id. */
export function getStorageLocation(token: string, id: number, restaurante?: number) {
  return request<LocalArmazenamento>(comConsulta(`locais-armazenamento/${id}/`, { restaurante }), token);
}

/** Cria um local. Nome repetido no restaurante volta como erro da API. */
export function createStorageLocation(token: string, data: NovoLocal, restaurante?: number) {
  return request<LocalArmazenamento>(comConsulta("locais-armazenamento/", { restaurante }), token, {
    method: "POST",
    body: JSON.stringify(restaurante ? { ...data, restaurante } : data),
  });
}

/** Renomeia um local. */
export function updateStorageLocation(token: string, id: number, data: NovoLocal, restaurante?: number) {
  return request<LocalArmazenamento>(comConsulta(`locais-armazenamento/${id}/`, { restaurante }), token, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

/** Exclui um local. Se algum lote usa o local, a API recusa com mensagem. */
export function deleteStorageLocation(token: string, id: number, restaurante?: number) {
  return request<void>(comConsulta(`locais-armazenamento/${id}/`, { restaurante }), token, { method: "DELETE" });
}
