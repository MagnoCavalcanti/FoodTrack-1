/** Tipos TypeScript dos locais de armazenamento cadastrados pelo restaurante. */

/** Local onde os lotes ficam guardados (ex.: "Câmara fria"). Nome único por restaurante (até 150 caracteres). */
export type LocalArmazenamento = {
  id: number;
  nome: string;
  restaurante: number; // id do restaurante dono do local
};

/** Dados enviados para criar ou renomear um local. */
export type NovoLocal = Pick<LocalArmazenamento, "nome">;

/** Tamanho máximo do nome aceito pelo backend. */
export const MAX_NOME_LOCAL = 150;
