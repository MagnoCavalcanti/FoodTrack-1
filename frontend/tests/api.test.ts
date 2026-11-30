/**
 * Testes da camada de API (rodam com `npm test`, usando o test runner do Node).
 *
 * Não há backend de verdade aqui: cada teste troca o fetch global por uma
 * função falsa que confere a URL, o método e os cabeçalhos recebidos e
 * devolve uma resposta pronta. Assim testamos só o código do frontend.
 */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createFood } from "../src/api/alimentos.ts";
import { login } from "../src/api/autenticacao.ts";
import { createCategory, deleteCategory, listCategories, updateCategory } from "../src/api/categorias.ts";
import { ApiError } from "../src/api/cliente.ts";
import { listWaste } from "../src/api/desperdicios.ts";
import { createStock, listExpiringStocks, updateStock } from "../src/api/estoques.ts";
import { createStorageLocation, listStorageLocations } from "../src/api/locais.ts";
import { formatQuantity, intervaloDoMes, localDateString, mascararCnpj, rotuloDe } from "../src/api/formatacao.ts";
import { MOTIVOS_DESPERDICIO } from "../src/api/tipos/desperdicio.ts";

// Guarda o fetch verdadeiro e o restaura depois de cada teste,
// para que o fetch falso de um teste não vaze para o próximo.
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("mascararCnpj formata e limita os dígitos do CNPJ", () => {
  assert.equal(mascararCnpj("11.222.333/0001-81"), "11.222.333/0001-81");
  assert.equal(mascararCnpj("123"), "12.3");
  assert.equal(mascararCnpj("11.222.333/0001-81999"), "11.222.333/0001-81");
});

test("formatQuantity formata números e preserva valores inválidos", () => {
  assert.equal(formatQuantity("1234.5"), "1.234,5");
  assert.equal(formatQuantity("inválido"), "inválido");
});

test("localDateString usa o formato local AAAA-MM-DD", () => {
  assert.equal(localDateString(new Date(2026, 0, 5)), "2026-01-05");
});

test("intervaloDoMes cobre o mês civil inteiro", () => {
  assert.deepEqual(intervaloDoMes(new Date(2026, 1, 10)), {
    data_inicio: "2026-02-01",
    data_fim: "2026-02-28",
  });
});

test("listWaste envia o período pedido para a listagem", async () => {
  // fetch falso: verifica se a URL montada tem os filtros na query string.
  globalThis.fetch = async (input) => {
    assert.equal(input, "/api/desperdicios/?data_inicio=2026-02-01&data_fim=2026-02-28");
    return Response.json([]);
  };

  assert.deepEqual(await listWaste("token-teste", {
    data_inicio: "2026-02-01",
    data_fim: "2026-02-28",
  }), []);
});

test("listExpiringStocks consulta os próximos vencimentos sem alterar o prazo", async () => {
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/estoques/proximos-vencimento/");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Token token-teste");
    return Response.json([]);
  };

  assert.deepEqual(await listExpiringStocks("token-teste"), []);
});

test("rotuloDe retorna o rótulo conhecido ou o valor original", () => {
  assert.equal(rotuloDe(MOTIVOS_DESPERDICIO, "outro"), "Outro");
  assert.equal(rotuloDe(MOTIVOS_DESPERDICIO, "personalizado"), "personalizado");
});

test("login envia as credenciais e retorna o token da API", async () => {
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/token/");
    assert.equal(init?.method, "POST");
    assert.equal(init?.headers && new Headers(init.headers).get("Content-Type"), "application/json");
    assert.deepEqual(JSON.parse(String(init?.body)), {
      username: "ana",
      password: "senha-teste",
    });
    return Response.json({ token: "token-teste" });
  };

  assert.deepEqual(await login("ana", "senha-teste"), { token: "token-teste" });
});

test("createFood envia o id da categoria e recebe o nome dela", async () => {
  const food = { id: 7, nome: "Arroz", categoria: 3, categoria_nome: "Grãos", medida: "kg", restaurante: 2 };
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/alimentos/");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Token token-teste");
    assert.deepEqual(JSON.parse(String(init?.body)), {
      nome: "Arroz",
      categoria: 3,
      medida: "kg",
    });
    return Response.json(food);
  };

  assert.deepEqual(await createFood("token-teste", {
    nome: "Arroz",
    categoria: 3,
    medida: "kg",
  }), food);
});

test("createStock envia o id do local e recebe o nome dele", async () => {
  const lote = { id: 11, alimento: 7, quantidade_atual: "2.000", entrada: "2026-11-28", saida: null, localizacao: 4, localizacao_nome: "Câmara fria", validade: null };
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/estoques/");
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init?.body)), {
      alimento: 7,
      quantidade_atual: "2.000",
      entrada: "2026-11-28",
      localizacao: 4,
      validade: null,
    });
    return Response.json(lote);
  };

  assert.deepEqual(await createStock("token-teste", {
    alimento: 7,
    quantidade_atual: "2.000",
    entrada: "2026-11-28",
    localizacao: 4,
    validade: null,
  }), lote);
});

test("updateStock troca o local do lote pelo id", async () => {
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/estoques/11/");
    assert.equal(init?.method, "PATCH");
    assert.deepEqual(JSON.parse(String(init?.body)), { localizacao: 5 });
    return Response.json({ id: 11, localizacao: 5, localizacao_nome: "Freezer" });
  };

  await updateStock("token-teste", 11, { localizacao: 5 });
});

test("listCategories do usuário comum não envia restaurante", async () => {
  globalThis.fetch = async (input) => {
    assert.equal(input, "/api/categorias/");
    return Response.json([{ id: 1, nome: "Carnes", restaurante: 2 }]);
  };

  assert.deepEqual(await listCategories("token-teste"), [{ id: 1, nome: "Carnes", restaurante: 2 }]);
});

test("listCategories do superusuário envia ?restaurante= e mantém só o restaurante pedido", async () => {
  globalThis.fetch = async (input) => {
    assert.equal(input, "/api/categorias/?restaurante=2");
    return Response.json([
      { id: 1, nome: "Carnes", restaurante: 2 },
      { id: 9, nome: "Bebidas", restaurante: 5 },
    ]);
  };

  assert.deepEqual(await listCategories("token-teste", 2), [{ id: 1, nome: "Carnes", restaurante: 2 }]);
});

test("createCategory envia só o nome para o usuário comum", async () => {
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/categorias/");
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init?.body)), { nome: "Hortifruti" });
    return Response.json({ id: 3, nome: "Hortifruti", restaurante: 2 }, { status: 201 });
  };

  assert.deepEqual(await createCategory("token-teste", { nome: "Hortifruti" }), { id: 3, nome: "Hortifruti", restaurante: 2 });
});

test("updateCategory renomeia com PATCH no id da categoria", async () => {
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/categorias/3/?restaurante=2");
    assert.equal(init?.method, "PATCH");
    assert.deepEqual(JSON.parse(String(init?.body)), { nome: "Verduras" });
    return Response.json({ id: 3, nome: "Verduras", restaurante: 2 });
  };

  await updateCategory("token-teste", 3, { nome: "Verduras" }, 2);
});

test("createCategory repassa a mensagem de nome duplicado", async () => {
  globalThis.fetch = async () => Response.json(
    { nome: ["Este restaurante já tem uma categoria com esse nome."] },
    { status: 400 },
  );

  await assert.rejects(createCategory("token-teste", { nome: "Carnes" }), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.message, "nome: Este restaurante já tem uma categoria com esse nome.");
    return true;
  });
});

test("deleteCategory repassa a mensagem de categoria em uso", async () => {
  globalThis.fetch = async (input, init) => {
    assert.equal(input, "/api/categorias/3/");
    assert.equal(init?.method, "DELETE");
    return Response.json(["Esta categoria está em uso e não pode ser excluída."], { status: 400 });
  };

  await assert.rejects(deleteCategory("token-teste", 3), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.equal(error.message, "Esta categoria está em uso e não pode ser excluída.");
    return true;
  });
});

test("locais do superusuário usam ?restaurante= e levam o restaurante na criação", async () => {
  const chamadas: string[] = [];
  globalThis.fetch = async (input, init) => {
    chamadas.push(`${init?.method || "GET"} ${String(input)}`);
    if (init?.method === "POST") {
      assert.deepEqual(JSON.parse(String(init.body)), { nome: "Freezer", restaurante: 2 });
      return Response.json({ id: 5, nome: "Freezer", restaurante: 2 }, { status: 201 });
    }
    return Response.json([{ id: 5, nome: "Freezer", restaurante: 2 }, { id: 6, nome: "Despensa", restaurante: 4 }]);
  };

  await createStorageLocation("token-teste", { nome: "Freezer" }, 2);
  assert.deepEqual(await listStorageLocations("token-teste", 2), [{ id: 5, nome: "Freezer", restaurante: 2 }]);
  assert.deepEqual(chamadas, [
    "POST /api/locais-armazenamento/?restaurante=2",
    "GET /api/locais-armazenamento/?restaurante=2",
  ]);
});

test("login converte respostas de erro da API em ApiError", async () => {
  globalThis.fetch = async () => Response.json(
    { detail: "Credenciais inválidas." },
    { status: 401 },
  );

  await assert.rejects(login("ana", "incorreta"), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 401);
    assert.equal(error.message, "Credenciais inválidas.");
    return true;
  });
});

test("login converte falhas de rede em ApiError com status zero", async () => {
  // Simula o backend desligado: o fetch lança exceção em vez de responder.
  globalThis.fetch = async () => {
    throw new Error("Conexão recusada");
  };

  await assert.rejects(login("ana", "senha-teste"), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 0);
    return true;
  });
});
