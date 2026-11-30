/** Tipos TypeScript de alimento. */

/** Alimento cadastrado no restaurante. */
export type FoodItem = {
  id: number;
  nome: string;
  categoria: number;      // id da Categoria do restaurante (cadastrada em Configurações)
  categoria_nome: string; // nome da categoria, só leitura (ex.: "Carnes")
  medida: string;         // unidade: "Kg", "g", "L", "ml", "un", "maço", "caixa"
  restaurante: number;    // id do restaurante dono do alimento
};

/** Dados enviados para cadastrar um alimento. O restaurante é opcional para o superusuário. */
export type NovoAlimento = Pick<FoodItem, "nome" | "categoria" | "medida"> & {
  restaurante?: number;
};
