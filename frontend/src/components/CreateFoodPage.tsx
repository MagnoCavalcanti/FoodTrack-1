import { useState, type FormEvent } from "react";
import { ajustarQuantidadeAMedida, medidaInteira } from "../api/formatacao";
import type { PageProps } from "./types";
import { Field } from "./Field";
import { FormSection } from "./FormSection";
import { MiniIcon } from "./MiniIcon";
import { PageHeader } from "./PageHeader";
import { Review } from "./Review";
import { Button } from "./Button";
import { useCadastrosDoRestaurante } from "./useCadastrosDoRestaurante";

/**
 * Tela "Cadastrar Alimento".
 * Um único formulário cria DUAS coisas na API: o alimento e o primeiro lote
 * de estoque dele. Quem faz as duas chamadas é o App (saveFood).
 *
 * Categoria e local de armazenamento são escolhidos entre os cadastros do
 * restaurante (GET /categorias/ e /locais-armazenamento/). Esta tela não cria
 * esses cadastros: isso é feito só em Configurações.
 *
 * A tela tem dois "modos":
 * - formulário (submitted = false);
 * - tela de sucesso "Alimento cadastrado" (submitted = true).
 */
export default function CreateFoodPage({ navigate, notify, saveFood, user, restaurants, token }: PageProps) {
  const [submitted, setSubmitted] = useState(false);
  // Valores iniciais (vazios). Guardado em variável para poder "zerar" o formulário em "Cadastrar outro".
  // category e location guardam o id (em texto, como todo valor de <select>).
  const initialForm = { name: "", category: "", quantity: "", unit: "Kg", validity: "", location: "", restaurant: "" };
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false); // true enquanto a API responde (trava o botão)
  const [error, setError] = useState("");
  // Restaurante dos cadastros: o superusuário escolhe no formulário; o usuário comum usa o da conta.
  const restauranteEscolhido = user.is_superuser ? Number(form.restaurant) || undefined : undefined;
  // Sem restaurante escolhido, o superusuário ainda não tem listas para ver (a API nem é chamada).
  const listasAtivas = !user.is_superuser || restauranteEscolhido !== undefined;
  const { categorias, locais, carregando, erro: erroCadastros } = useCadastrosDoRestaurante(token, restauranteEscolhido, listasAtivas);
  // Listas carregadas e vazias: não há como cadastrar até criar os itens em Configurações.
  const semCategorias = listasAtivas && !carregando && !erroCadastros && categorias.length === 0;
  const semLocais = listasAtivas && !carregando && !erroCadastros && locais.length === 0;
  const podeEnviar = listasAtivas && !carregando && !erroCadastros && !semCategorias && !semLocais;
  // Nomes exibidos no resumo lateral.
  const nomeCategoria = categorias.find((item) => String(item.id) === form.category)?.nome;
  const nomeLocal = locais.find((item) => String(item.id) === form.location)?.nome;

  // Atualiza um campo mantendo os valores já digitados nos demais.
  // [key] entre colchetes = usa o VALOR da variável como nome da chave (ex.: update("name", "Arroz")).
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  // Envio do formulário.
  const submit = async (event: FormEvent) => {
    event.preventDefault(); // sem isso o navegador recarregaria a página
    setSaving(true);
    setError("");
    // Validação extra: as listas precisam existir e os dois itens precisam ter sido escolhidos.
    if (!podeEnviar || !form.category || !form.location) {
      setError("Escolha uma categoria e um local de armazenamento cadastrados em Configurações.");
      setSaving(false);
      return;
    }
    try {
      // App executa a criação do alimento e, em seguida, do estoque inicial.
      await saveFood({
        nome: form.name,
        categoria: Number(form.category), // id da categoria
        medida: form.unit,
        quantidade: form.quantity,
        validade: form.validity,
        localizacao: Number(form.location), // id do local
        // Só o superusuário envia o restaurante. "...{}" não acrescenta nada.
        ...(user.is_superuser ? { restaurante: Number(form.restaurant) } : {}),
      });
      setSubmitted(true); // troca para a tela de sucesso
      notify("Alimento e estoque cadastrados.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível cadastrar o alimento.");
    } finally {
      setSaving(false);
    }
  };

  // ---------- Modo "sucesso": substitui o formulário inteiro ----------
  // "Cadastrar outro" volta ao formulário vazio; "Ver no estoque" troca de tela.
  if (submitted) return <div className="mx-auto max-w-xl py-16 text-center"><span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]"><MiniIcon name="check" size={30} /></span><h1 className="mt-5 text-3xl font-bold">Alimento cadastrado</h1><p className="mt-2 text-[var(--muted-strong)]">{form.name} já está disponível no inventário da unidade.</p><div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><Button variant="secondary" onClick={() => { setSubmitted(false); setForm(initialForm); }}>Cadastrar outro</Button><Button onClick={() => navigate("Estoque")}>Ver no estoque</Button></div></div>;

  // ---------- Modo "formulário" ----------
  return (
    <>
      <PageHeader eyebrow="Entrada de inventário" title="Cadastrar Alimento" description="Registre um novo item com quantidade, validade do estoque e local de armazenamento." />
      {/* Duas colunas em telas grandes: campos (esquerda) e resumo fixo de 330px (direita) */}
      <form onSubmit={submit} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-6">
          {/* Bloco 1: dados do ALIMENTO (vão para POST /alimentos/).
              A categoria é um select com as categorias do restaurante (valor = id).
              O superusuário escolhe primeiro o restaurante: as listas dependem dele. */}
          <FormSection title="Informações do alimento" description="Dados de identificação e classificação.">
            <Field label="Nome do alimento" required><input required value={form.name} onChange={(e) => update("name", e.target.value)} className="field" placeholder="Ex.: Filé de peito de frango" /></Field>
            {/* Trocar o restaurante limpa categoria e local, que pertencem ao restaurante anterior. */}
            {user.is_superuser && <Field label="Restaurante" required><select required value={form.restaurant} onChange={(e) => { const restaurant = e.target.value; setForm((current) => ({ ...current, restaurant, category: "", location: "" })); }} className="field"><option value="">Selecione</option>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.nome}</option>)}</select></Field>}
            <Field label="Categoria" required><select required disabled={!listasAtivas || carregando || categorias.length === 0} value={form.category} onChange={(e) => update("category", e.target.value)} className="field disabled:opacity-70"><option value="">{carregando ? "Carregando…" : "Selecione"}</option>{categorias.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>)}</select></Field>
          </FormSection>
          {/* Bloco 2: dados do primeiro LOTE (vão para POST /estoques/).
              Ao trocar a unidade para un/maço/caixa, a quantidade perde as casas decimais. */}
          <FormSection title="Dados do estoque" description="Controle de quantidade, validade e armazenamento.">
            <Field label="Quantidade inicial" required><input required value={form.quantity} onChange={(e) => update("quantity", ajustarQuantidadeAMedida(e.target.value, form.unit))} className="field" type="number" min="0" step={medidaInteira(form.unit) ? 1 : "any"} placeholder={medidaInteira(form.unit) ? "0" : "0,0"} /></Field>
            <Field label="Unidade" required><select value={form.unit} onChange={(e) => { const unit = e.target.value; setForm((current) => ({ ...current, unit, quantity: ajustarQuantidadeAMedida(current.quantity, unit) })); }} className="field"><option>Kg</option><option>g</option><option>L</option><option>ml</option><option value="un">Unidade</option><option value="maço">Maço</option><option value="caixa">Caixa</option></select></Field>
            <Field label="Validade do estoque"><input value={form.validity} onChange={(e) => update("validity", e.target.value)} className="field" type="date" /></Field>
            <Field label="Local de armazenamento" required><select required disabled={!listasAtivas || carregando || locais.length === 0} value={form.location} onChange={(e) => update("location", e.target.value)} className="field disabled:opacity-70"><option value="">{carregando ? "Carregando…" : "Selecione"}</option>{locais.map((local) => <option key={local.id} value={local.id}>{local.nome}</option>)}</select></Field>
          </FormSection>
          {/* Avisos sobre as listas de categoria e local. Elas só são criadas em Configurações. */}
          {user.is_superuser && !listasAtivas && <p className="rounded-xl bg-[var(--warning-soft)] p-4 text-sm text-[var(--warning-ink)]">Escolha o restaurante para carregar as categorias e os locais de armazenamento dele.</p>}
          {erroCadastros && <p role="alert" className="rounded-lg bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]">{erroCadastros}</p>}
          {(semCategorias || semLocais) && <div className="flex flex-col gap-3 rounded-xl bg-[var(--warning-soft)] p-4 text-sm text-[var(--warning-ink)] sm:flex-row sm:items-center sm:justify-between">
            <p>{semCategorias && semLocais ? "Este restaurante ainda não tem categorias nem locais de armazenamento." : semCategorias ? "Este restaurante ainda não tem categorias." : "Este restaurante ainda não tem locais de armazenamento."} O cadastro é feito em Configurações{user.is_superuser || user.perfil === "proprietario" || user.perfil === "gerente" ? "" : " por um proprietário ou gerente"}.</p>
            <Button variant="warning" size="sm" onClick={() => navigate("Configurações")}>Abrir Configurações</Button>
          </div>}
          {error && <p role="alert" className="rounded-lg bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]">{error}</p>}
        </div>
        {/* Resumo lateral: atualiza sozinho a cada tecla, porque lê do mesmo estado "form".
            "sticky top-24" o mantém visível ao rolar. O botão de enviar fica aqui. */}
        <aside className="sticky top-24 rounded-2xl border border-[var(--line)] bg-white p-5 shadow-[var(--shadow)]">
          <h2 className="font-bold">Resumo do cadastro</h2>
          <div className="mt-5 space-y-4 text-sm"><Review label="Alimento" value={form.name || "Não informado"} /><Review label="Categoria" value={nomeCategoria || "Não informada"} /><Review label="Quantidade" value={form.quantity ? `${form.quantity} ${form.unit}` : "Não informada"} /><Review label="Validade do estoque" value={form.validity ? new Date(`${form.validity}T12:00`).toLocaleDateString("pt-BR") : "Não informada"} /><Review label="Local" value={nomeLocal || "Não informado"} /></div>
          <p className="mt-5 rounded-xl bg-[var(--brand-soft)] p-3 text-xs leading-relaxed text-[var(--brand-dark)]">Os alertas de validade serão calculados automaticamente após o cadastro.</p>
          <Button type="submit" disabled={saving || !podeEnviar} fullWidth className="mt-5">{saving ? "Salvando…" : "Cadastrar alimento e estoque"}</Button>
          <Button variant="secondary" onClick={() => navigate("Estoque")} fullWidth className="mt-2">Cancelar</Button>
        </aside>
      </form>
    </>
  );
}
