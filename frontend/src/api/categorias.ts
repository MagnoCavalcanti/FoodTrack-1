/**
 * Rotas de categorias de alimento (/api/categorias/).
 * Cada restaurante mantém a própria lista. Qualquer conta do restaurante consulta;
 * só superusuário, proprietário e gerente criam, renomeiam e excluem.
 *
 * O parâmetro "restaurante" é só do superusuário: vai na URL (?restaurante=) e,
 * na criação, também no corpo, porque o servidor precisa saber de qual restaurante
 * é a categoria nova. Usuário comum não envia: o servidor usa o da conta.
 */
import { comConsulta, request } from "./cliente.ts";
import type { Categoria, NovaCategoria } from "./tipos/categoria.ts";

/**
 * Lista as categorias do restaurante. Para o superusuário, o servidor devolve as de
 * todos os restaurantes; por isso a lista é recortada pelo restaurante pedido.
 */
export async function listCategories(token: string, restaurante?: number) {
  const lista = await request<Categoria[]>(comConsulta("categorias/", { restaurante }), token);
  return restaurante ? lista.filter((item) => item.restaurante === restaurante) : lista;
}

/** Lê uma categoria pelo id. */
export function getCategory(token: string, id: number, restaurante?: number) {
  return request<Categoria>(comConsulta(`categorias/${id}/`, { restaurante }), token);
}

/** Cria uma categoria. Nome repetido no restaurante volta como erro da API. */
export function createCategory(token: string, data: NovaCategoria, restaurante?: number) {
  return request<Categoria>(comConsulta("categorias/", { restaurante }), token, {
    method: "POST",
    body: JSON.stringify(restaurante ? { ...data, restaurante } : data),
  });
}

/** Renomeia uma categoria. */
export function updateCategory(token: string, id: number, data: NovaCategoria, restaurante?: number) {
  return request<Categoria>(comConsulta(`categorias/${id}/`, { restaurante }), token, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

/** Exclui uma categoria. Se algum alimento usa a categoria, a API recusa com mensagem. */
export function deleteCategory(token: string, id: number, restaurante?: number) {
  return request<void>(comConsulta(`categorias/${id}/`, { restaurante }), token, { method: "DELETE" });
}
