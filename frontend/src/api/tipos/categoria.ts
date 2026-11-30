/** Tipos TypeScript das categorias de alimento cadastradas pelo restaurante. */

/** Categoria de alimento. O nome é único dentro do restaurante (até 60 caracteres). */
export type Categoria = {
  id: number;
  nome: string;
  restaurante: number; // id do restaurante dono da categoria
};

/** Dados enviados para criar ou renomear uma categoria. */
export type NovaCategoria = Pick<Categoria, "nome">;

/** Tamanho máximo do nome aceito pelo backend. */
export const MAX_NOME_CATEGORIA = 60;
