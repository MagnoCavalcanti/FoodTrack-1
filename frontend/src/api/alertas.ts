/**
 * Rotas de alertas de validade (GET /api/alertas/validade/).
 * Usado pelo sino de notificações do cabeçalho (AppHeader).
 */
import { comConsulta, request } from "./cliente.ts";
import type { AlertaValidade } from "./tipos/alerta.ts";

/** Busca as mensagens de validade do restaurante. O parâmetro dias substitui a antecedência configurada. */
export function listExpiryAlerts(token: string, dias?: number, restaurante?: number) {
  return request<AlertaValidade[]>(comConsulta("alertas/validade/", { dias, restaurante }), token);
}
