import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "./Button";
import { Field } from "./Field";
import { Modal } from "./Modal";
import { SettingsHeading } from "./SettingsHeading";

/** Item de cadastro do restaurante (categoria ou local): só id, nome e restaurante. */
type ItemCadastro = { id: number; nome: string; restaurante: number };

/** Funções da API usadas pela aba. "restaurante" só é enviado pelo superusuário. */
type ApiCadastro<T extends ItemCadastro> = {
  listar: (token: string, restaurante?: number) => Promise<T[]>;
  criar: (token: string, data: { nome: string }, restaurante?: number) => Promise<T>;
  renomear: (token: string, id: number, data: { nome: string }, restaurante?: number) => Promise<T>;
  excluir: (token: string, id: number, restaurante?: number) => Promise<void>;
};

type CatalogSettingsTabProps<T extends ItemCadastro> = {
  titulo: string;      // ex.: "Categorias"
  descricao: string;   // texto de apoio do título
  singular: string;    // ex.: "categoria" (usado em botões e mensagens)
  feminino: boolean;   // concordância: "Nova categoria" / "Novo local"
  maxLength: number;   // tamanho máximo do nome aceito pelo backend
  placeholder: string;
  avisoExclusao: string; // explica quando a exclusão é recusada, ex.: "Categorias usadas por alimentos não podem ser excluídas."
  api: ApiCadastro<T>;
  token: string;
  restaurante?: number;    // id para a API (só superusuário); undefined = restaurante da conta
  semRestaurante: boolean; // superusuário sem restaurante escolhido: não chama a API
  podeEditar: boolean;     // superusuário, proprietário e gerente; funcionário só vê
  notify: (message: string) => void;
};

/**
 * Aba de Configurações que lista, cria, renomeia e exclui um cadastro do restaurante
 * (categorias de alimento ou locais de armazenamento). Recarrega a lista depois de
 * cada gravação e mostra a mensagem da API em nome duplicado ou item em uso.
 */
export default function CatalogSettingsTab<T extends ItemCadastro>({ titulo, descricao, singular, feminino, maxLength, placeholder, avisoExclusao, api, token, restaurante, semRestaurante, podeEditar, notify }: CatalogSettingsTabProps<T>) {
  const [itens, setItens] = useState<T[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erroLista, setErroLista] = useState("");
  // Modal de nome: "editando" = null cria um item novo; com item, renomeia.
  const [modalNome, setModalNome] = useState(false);
  const [editando, setEditando] = useState<T | null>(null);
  const [nome, setNome] = useState("");
  const [excluindo, setExcluindo] = useState<T | null>(null); // item aguardando confirmação de exclusão
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(""); // erro de gravação, mostrado dentro do modal aberto

  const { listar } = api;
  // Busca a lista na API. useCallback mantém a mesma função enquanto token e restaurante não mudam.
  const recarregar = useCallback(async () => {
    setCarregando(true);
    setErroLista("");
    try {
      setItens(await listar(token, restaurante));
    } catch (caught) {
      setErroLista(caught instanceof Error ? caught.message : `Não foi possível carregar ${titulo.toLowerCase()}.`);
    } finally {
      setCarregando(false);
    }
  }, [listar, token, restaurante, titulo]);

  // Carrega ao abrir a aba e quando o superusuário troca o restaurante no topo.
  useEffect(() => {
    if (semRestaurante) {
      setItens([]);
      return;
    }
    void recarregar();
  }, [semRestaurante, recarregar]);

  const abrirCriacao = () => { setEditando(null); setNome(""); setError(""); setModalNome(true); };
  const abrirRenomear = (item: T) => { setEditando(item); setNome(item.nome); setError(""); setModalNome(true); };
  const abrirExclusao = (item: T) => { setExcluindo(item); setError(""); };

  // Cria ou renomeia. Em erro (ex.: nome duplicado), o modal fica aberto com a mensagem da API.
  const salvarNome = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const data = { nome: nome.trim() };
      if (editando) await api.renomear(token, editando.id, data, restaurante);
      else await api.criar(token, data, restaurante);
      setModalNome(false);
      notify(editando ? `${capitalizar(singular)} renomead${feminino ? "a" : "o"}.` : `${capitalizar(singular)} criad${feminino ? "a" : "o"}.`);
      await recarregar();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Não foi possível salvar ${feminino ? "a" : "o"} ${singular}.`);
    } finally {
      setSaving(false);
    }
  };

  // Exclui. Se o item estiver em uso, a API recusa e a mensagem aparece no modal.
  const confirmarExclusao = async () => {
    if (!excluindo) return;
    setSaving(true);
    setError("");
    try {
      await api.excluir(token, excluindo.id, restaurante);
      setExcluindo(null);
      notify(`${capitalizar(singular)} excluíd${feminino ? "a" : "o"}.`);
      await recarregar();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Não foi possível excluir ${feminino ? "a" : "o"} ${singular}.`);
    } finally {
      setSaving(false);
    }
  };

  const rotuloNovo = `${feminino ? "Nova" : "Novo"} ${singular}`;

  return (
    <>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <SettingsHeading title={titulo} description={semRestaurante ? descricao : `${descricao} ${itens.length} cadastrad${feminino ? "a" : "o"}(s).`} />
        {podeEditar && !semRestaurante && <Button onClick={abrirCriacao} icon="plus">{rotuloNovo}</Button>}
      </div>

      {semRestaurante ? (
        <p className="mt-6 rounded-xl bg-[var(--warning-soft)] p-4 text-sm text-[var(--warning-ink)]">Escolha um restaurante no topo da tela para ver {feminino ? "as" : "os"} {titulo.toLowerCase()} dele.</p>
      ) : carregando && itens.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--muted-strong)]">Carregando…</p>
      ) : erroLista ? (
        <p role="alert" className="mt-6 rounded-lg bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{erroLista}</p>
      ) : itens.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center">
          <p className="font-bold">{`Nenhum${feminino ? "a" : ""} ${singular} cadastrad${feminino ? "a" : "o"}`}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{podeEditar ? `Crie ${feminino ? "a primeira" : "o primeiro"} para usar no cadastro de alimentos e lotes.` : "Peça a um proprietário ou gerente para cadastrar."}</p>
          {podeEditar && <Button variant="ghost" size="sm" onClick={abrirCriacao} className="mt-4">{rotuloNovo}</Button>}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {itens.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] p-4 sm:flex-row sm:items-center">
              <strong className="min-w-0 flex-1 break-words text-sm">{item.nome}</strong>
              {podeEditar && <div className="flex gap-1 sm:justify-end"><Button variant="ghost" size="sm" onClick={() => abrirRenomear(item)}>Renomear</Button><Button variant="ghostDanger" size="sm" onClick={() => abrirExclusao(item)}>Excluir</Button></div>}
            </li>
          ))}
        </ul>
      )}
      {!podeEditar && !semRestaurante && <p className="mt-5 text-sm text-[var(--muted-strong)]">Somente proprietário, gerente ou superusuário pode criar, renomear e excluir {titulo.toLowerCase()}.</p>}

      {/* Modal de criar/renomear */}
      {modalNome && <Modal title={editando ? `Renomear ${singular}` : rotuloNovo} close={() => setModalNome(false)}><form onSubmit={salvarNome} className="grid gap-4">
        <Field label="Nome" required><input required autoFocus maxLength={maxLength} value={nome} onChange={(event) => setNome(event.target.value)} className="field" placeholder={placeholder} /></Field>
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
        <div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => setModalNome(false)}>Cancelar</Button><Button type="submit" disabled={saving || !nome.trim()}>{saving ? "Salvando…" : editando ? "Salvar nome" : "Criar"}</Button></div>
      </form></Modal>}

      {/* Modal de confirmação de exclusão */}
      {excluindo && <Modal title={`Excluir ${singular}`} close={() => setExcluindo(null)}><div className="grid gap-4">
        <p className="text-sm text-[var(--muted-strong)]">Excluir <strong className="text-[var(--ink)]">{excluindo.nome}</strong>? {avisoExclusao}</p>
        {error && <p role="alert" className="rounded-lg bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{error}</p>}
        <div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => setExcluindo(null)}>Cancelar</Button><Button variant="danger" onClick={confirmarExclusao} disabled={saving}>{saving ? "Excluindo…" : "Excluir"}</Button></div>
      </div></Modal>}
    </>
  );
}

/** "categoria" → "Categoria". */
function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
