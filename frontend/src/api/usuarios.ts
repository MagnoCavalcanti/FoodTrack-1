/**
 * Rotas de usuários (/api/usuarios/).
 * "me/" devolve quem está logado; a lista alimenta a aba Equipe e os nomes
 * dos responsáveis no histórico de desperdícios.
 */
import { comConsulta, request } from "./cliente.ts";
import type { NovoUsuario, User } from "./tipos/usuario.ts";

/** Lista as contas do restaurante visível. Superusuário pode indicar um restaurante. */
export function listUsers(token: string, restaurante?: number) {
  return request<User[]>(comConsulta("usuarios/", { restaurante }), token);
}

/** Devolve a conta autenticada pelo token, sem depender da lista de usuários. */
export function getCurrentUser(token: string) {
  return request<User>("usuarios/me/", token);
}

/** Cadastra uma conta no restaurante. Proprietário e gerente podem gravar. */
export function createUser(token: string, data: NovoUsuario) {
  return request<User>("usuarios/", token, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
