/**
 * App.tsx — o "cérebro" do frontend.
 *
 * Responsabilidades:
 * 1. SESSÃO: guarda o token de login (no localStorage) e decide entre mostrar
 *    o login, a tela de carregamento ou o sistema.
 * 2. DADOS: carrega da API tudo que as telas usam e guarda em useState.
 * 3. NAVEGAÇÃO: o estado "active" diz qual tela aparece (não há React Router).
 * 4. GRAVAÇÕES: funções que salvam na API e depois recarregam os dados
 *    (submitFood, submitWaste, editWaste, removeWaste, saveStock...).
 * 5. LAYOUT: desenha menu lateral + cabeçalho + tela atual + modal + Toast.
 *
 * As páginas recebem os dados e as funções por props (objeto pageProps).
 *
 * Ordem de leitura sugerida neste arquivo:
 * carregarRecursos → estados (useState) → useEffect de carga → submitLogin/logout
 * → funções de gravação → os "if" de renderização → JSX final.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
// Funções de acesso à API, uma por rota (pasta api/).
import { listExpiryAlerts } from "./api/alertas";
import { listFoods, createFood } from "./api/alimentos";
import { login, logout as encerrarSessao } from "./api/autenticacao";
import { ApiError } from "./api/cliente";
import { listWaste, listWasteReasons, createWaste, updateWaste, deleteWaste } from "./api/desperdicios";
import { listStocks, listExpiringStocks, listUsageOrder, createStock, updateStock } from "./api/estoques";
import { formatQuantity, intervaloDoMes, localDateString } from "./api/formatacao";
import { getWasteReport } from "./api/relatorios";
import { listRestaurants, updateRestaurant, updateRestaurantSettings } from "./api/restaurantes";
// Tipos (só para o TypeScript; "import type" não gera código).
import type { AlertaValidade } from "./api/tipos/alerta";
import type { FoodItem } from "./api/tipos/alimento";
import type { MotivoDesperdicio, WasteRecord } from "./api/tipos/desperdicio";
import type { EstoqueOrdenado, EstoqueProximo, StockItem } from "./api/tipos/estoque";
import type { RelatorioDesperdicio } from "./api/tipos/relatorio";
import type { Restaurant } from "./api/tipos/restaurante";
import { getCurrentUser, listUsers, createUser } from "./api/usuarios";
import type { User } from "./api/tipos/usuario";
// Componentes visuais: layout, telas e peças globais.
import { AppHeader } from "./components/AppHeader";
import CreateFoodPage from "./components/CreateFoodPage";
import DashboardPage from "./components/DashboardPage";
import InventoryPage from "./components/InventoryPage";
import LoadingPage from "./components/LoadingPage";
import LoginPage from "./components/LoginPage";
import PriorityPage from "./components/PriorityPage";
import ReportsPage from "./components/ReportsPage";
import SettingsPage from "./components/SettingsPage";
import { Sidebar, type SidebarExpiringItem } from "./components/Sidebar";
import { Toast } from "./components/Toast";
import { WasteForm, quantidadeInicialDaBaixa } from "./components/WasteForm";
import WastePage from "./components/WastePage";
import type { ExpiringFood } from "./components/types";

/** Formato do pacote com tudo que vem da API no carregamento inicial. */
type RecursosCarregados = {
  user: User;
  users: User[];
  restaurants: Restaurant[];
  foods: FoodItem[];
  stocks: StockItem[];
  waste: WasteRecord[];
  expiringStocks: EstoqueProximo[];
  vencendoEmBreve: EstoqueProximo[]; // lotes que vencem em até DIAS_DESTAQUE dias (painel da Sidebar)
  usageOrder: EstoqueOrdenado[];
  alerts: AlertaValidade[];
  motivos: MotivoDesperdicio[];
  relatorioMes: RelatorioDesperdicio;
  relatorioMesAnterior: RelatorioDesperdicio; // só o total é usado (comparação na Sidebar)
  restauranteAtivo: number | null; // restaurante cujos dados foram carregados; null na conta comum
};

/**
 * Junta as consultas que as telas compartilham. Cada chamada permanece no setor da rota.
 *
 * A conta e os restaurantes vêm primeiro. Para o superusuário, as demais consultas
 * pedem só o restaurante escolhido. Se qualquer uma falhar, a carga inteira falha
 * (cai no .catch do useEffect).
 */
/** Quantos dias à frente o painel da Sidebar destaca (contagem regressiva). */
const DIAS_DESTAQUE = 3;
/** Restaurante que o superusuário deixou selecionado, para voltar nele ao reabrir o sistema. */
const CHAVE_RESTAURANTE = "foodtrack-restaurante";

/**
 * Escolhe o restaurante cujos dados o superusuário vai ver.
 * A preferência é o id informado na troca, depois o guardado no navegador,
 * e por último o primeiro da lista. Conta comum não escolhe: usa o da própria conta.
 */
function escolherRestaurante(user: User, restaurants: Restaurant[], informado?: number) {
  if (!user.is_superuser) return null;
  const guardado = Number(window.localStorage.getItem(CHAVE_RESTAURANTE) || "");
  const candidatos = [informado, guardado].filter((id): id is number => Boolean(id));
  const escolhido = candidatos.find((id) => restaurants.some((item) => item.id === id)) || restaurants[0]?.id || null;
  if (escolhido) window.localStorage.setItem(CHAVE_RESTAURANTE, String(escolhido));
  return escolhido;
}

async function carregarRecursos(token: string, restauranteInformado?: number): Promise<RecursosCarregados> {
  // A conta e a lista de restaurantes vêm primeiro: o superusuário precisa delas
  // para saber qual restaurante pedir nas demais consultas.
  const [user, restaurants] = await Promise.all([
    getCurrentUser(token),
    listRestaurants(token),
  ]);
  const restauranteAtivo = escolherRestaurante(user, restaurants, restauranteInformado);
  const restaurante = restauranteAtivo ?? undefined;
  const [users, foods, stocks, waste, expiringStocks, vencendoEmBreve, usageOrder, alerts, motivos, relatorioMes, relatorioMesAnterior] = await Promise.all([
    listUsers(token, restaurante),
    listFoods(token, restaurante),
    listStocks(token, restaurante),
    listWaste(token, { restaurante }),
    listExpiringStocks(token, undefined, restaurante),
    // Mesma rota com ?dias=3: ignora o prazo configurado e traz só os próximos 3 dias.
    listExpiringStocks(token, DIAS_DESTAQUE, restaurante),
    listUsageOrder(token, restaurante),
    listExpiryAlerts(token, undefined, restaurante),
    listWasteReasons(token),
    // Relatório do mês atual agrupado por motivo. "...intervaloDoMes()" espalha
    // data_inicio e data_fim dentro deste objeto.
    getWasteReport(token, { ...intervaloDoMes(), agrupar: "motivo", restaurante }),
    // Mês anterior, para o cartão da Sidebar comparar (dia 1 do mês passado).
    getWasteReport(token, { ...intervaloDoMes(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)), agrupar: "motivo", restaurante }),
  ]);
  return { user, users, restaurants, foods, stocks, waste, expiringStocks, vencendoEmBreve, usageOrder, alerts, motivos, relatorioMes, relatorioMesAnterior, restauranteAtivo };
}

/**
 * Descreve o prazo de alerta usado nas mensagens, a partir da configuração do restaurante.
 * Ex.: "até 3 dia(s)". O superusuário (que vê vários restaurantes) recebe um texto genérico.
 */
function textoDoPrazo(user: User, restaurants: Restaurant[], restauranteAtivo: number | null) {
  const proprio = restaurants.find((item) => item.id === (user.restaurante || restauranteAtivo));
  if (proprio) return `até ${proprio.dias_alerta_validade} dia(s)`;
  if (restaurants.length === 1) return `até ${restaurants[0].dias_alerta_validade} dia(s)`;
  return "no prazo de alerta de cada restaurante";
}

// Componente raiz: concentra sessão, dados compartilhados e navegação entre telas.
export default function App() {
  // useState devolve [valor, funçãoQueMudaOValor]. Quando o valor muda, o React
  // redesenha o componente com o valor novo.

  // ---------- Estado da interface e da tela atual ----------
  const [active, setActive] = useState("Dashboard");             // nome da tela visível (navegação)
  const [search, setSearch] = useState("");                      // texto da busca do cabeçalho
  const [mobileMenu, setMobileMenu] = useState(false);           // menu aberto no celular?
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // menu recolhido no desktop?
  const [wasteModal, setWasteModal] = useState(false);           // modal de desperdício aberto?
  const [notificationsOpen, setNotificationsOpen] = useState(false); // painel do sino aberto?
  const [toast, setToast] = useState("");                        // mensagem do Toast ("" = escondido)
  const [wasteForm, setWasteForm] = useState({ estoque: "", quantidade: "", motivo: "outro", descricao: "" }); // campos do modal
  const [wasteError, setWasteError] = useState("");
  // ---------- Sessão ----------
  // A sessão é restaurada do armazenamento local quando a aplicação abre.
  // Passar uma função (() => ...) ao useState faz a leitura acontecer só na primeira renderização.
  const [token, setToken] = useState(() => window.localStorage.getItem("foodtrack-token") || "");
  const [username, setUsername] = useState(() => window.localStorage.getItem("foodtrack-username") || "");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null); // null até os dados chegarem
  // Recursos carregados da API e compartilhados pelas páginas.
  const [users, setUsers] = useState<User[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [wasteRecords, setWasteRecords] = useState<WasteRecord[]>([]);
  const [expiringStocks, setExpiringStocks] = useState<EstoqueProximo[]>([]);
  const [vencendoEmBreve, setVencendoEmBreve] = useState<EstoqueProximo[]>([]);
  const [usageOrder, setUsageOrder] = useState<EstoqueOrdenado[]>([]);
  const [alerts, setAlerts] = useState<AlertaValidade[]>([]);
  const [motivos, setMotivos] = useState<MotivoDesperdicio[]>([]);
  const [relatorioMes, setRelatorioMes] = useState<RelatorioDesperdicio | null>(null);
  const [registrosMesAnterior, setRegistrosMesAnterior] = useState(0);
  // Restaurante cujos dados estão na tela. null para a conta comum, que não escolhe.
  const [restauranteAtivo, setRestauranteAtivo] = useState<number | null>(null);

  // Dia (AAAA-MM-DD) em que os dados foram carregados pela última vez.
  // useRef guarda um valor entre renderizações sem redesenhar a tela quando muda.
  const diaDosDados = useRef("");
  // O mesmo id do estado, lido pelas gravações sem depender da renderização atual.
  const restauranteAtivoRef = useRef<number | undefined>(undefined);

  // Distribui a resposta de cada rota no estado compartilhado pelas telas.
  const aplicarRecursos = (resources: RecursosCarregados) => {
    diaDosDados.current = localDateString();
    setUser(resources.user);
    setRestaurants(resources.restaurants);
    setUsers(resources.users);
    setFoodItems(resources.foods);
    setStockItems(resources.stocks);
    setWasteRecords(resources.waste);
    setExpiringStocks(resources.expiringStocks);
    setVencendoEmBreve(resources.vencendoEmBreve);
    setUsageOrder(resources.usageOrder);
    setAlerts(resources.alerts);
    setMotivos(resources.motivos);
    setRelatorioMes(resources.relatorioMes);
    setRegistrosMesAnterior(resources.relatorioMesAnterior.total_registros);
    restauranteAtivoRef.current = resources.restauranteAtivo ?? undefined;
    setRestauranteAtivo(resources.restauranteAtivo);
  };

  // Recarrega os recursos após gravações, no restaurante que o superusuário está usando.
  const refreshResources = async (sessionToken = token) => {
    aplicarRecursos(await carregarRecursos(sessionToken, restauranteAtivoRef.current));
  };

  // Carrega os dados quando há sessão; evita atualizar estado após desmontar o efeito.
  // useEffect(função, [token]): roda depois de desenhar a tela, e de novo sempre que o token muda
  // (ou seja: ao abrir o app já logado, e logo após fazer login).
  useEffect(() => {
    if (!token) return; // sem login, não há o que carregar
    // "active" (local, não confundir com a tela ativa) vira false se o efeito for cancelado,
    // para não gravar dados de uma sessão antiga.
    let active = true;
    setLoading(true);
    setLoadError("");
    carregarRecursos(token)
      .then((resources) => {
        if (!active) return;
        aplicarRecursos(resources);
      })
      .catch((error: unknown) => {
        if (!active) return;
        // 401 = "não autorizado": o token expirou ou foi apagado. Faz logout local.
        if (error instanceof ApiError && error.status === 401) {
          window.localStorage.removeItem("foodtrack-token");
          window.localStorage.removeItem("foodtrack-username");
          setToken("");
          setLoadError("Sua sessão expirou. Entre novamente.");
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Não foi possível carregar os dados.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    // Limpeza: chamada pelo React antes de rodar o efeito de novo ou ao desmontar.
    return () => { active = false; };
  }, [token]);

  // Virada do dia: a situação de validade ("vencido", último dia, "próximo") é
  // calculada pelo servidor no momento da consulta. Sem recarregar, um lote no
  // último dia continuaria amarelo depois da meia-noite. Então recarregamos:
  // 1. por um timer agendado para 00:00:05 do dia seguinte (horário do navegador);
  // 2. ao voltar para a aba/janela, se o dia mudou enquanto ela estava escondida
  //    ou o computador dormia (o navegador atrasa ou pausa timers nesses casos).
  useEffect(() => {
    if (!token) return;
    let timer = 0;
    let active = true;

    // Recarrega só se o dia dos dados não é mais o dia de hoje.
    const conferirDia = () => {
      if (!active || !diaDosDados.current || diaDosDados.current === localDateString()) return;
      carregarRecursos(token)
        .then((resources) => { if (active) aplicarRecursos(resources); })
        // Falha silenciosa: os dados antigos continuam na tela e a próxima
        // gravação, volta à aba ou F5 tenta de novo.
        .catch(() => undefined);
    };

    // Agenda o próximo disparo para 5 s depois da meia-noite e se reagenda.
    const agendarMeiaNoite = () => {
      const agora = new Date();
      const proximaMeiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1, 0, 0, 5);
      timer = window.setTimeout(() => { conferirDia(); agendarMeiaNoite(); }, proximaMeiaNoite.getTime() - agora.getTime());
    };

    const aoVoltarParaAba = () => { if (document.visibilityState === "visible") conferirDia(); };

    agendarMeiaNoite();
    document.addEventListener("visibilitychange", aoVoltarParaAba);
    window.addEventListener("focus", conferirDia);
    // Limpeza ao sair da conta: cancela o timer e remove os ouvintes.
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoVoltarParaAba);
      window.removeEventListener("focus", conferirDia);
    };
  }, [token]);

  // Exibe uma confirmação temporária na interface (some depois de 3,2 s).
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  };

  // Autentica na API e persiste token e username para restaurar a sessão.
  // Ao trocar o token com setToken, o useEffect acima roda e carrega os dados.
  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); // impede o recarregamento da página pelo <form>
    setLoginError("");
    try {
      const result = await login(username, password);
      window.localStorage.setItem("foodtrack-token", result.token);
      window.localStorage.setItem("foodtrack-username", username);
      setPassword("");
      setActive("Dashboard");
      setToken(result.token);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Não foi possível entrar.");
    }
  };

  // Revoga o token no servidor e só então apaga a sessão guardada no navegador.
  const logout = async () => {
    try {
      await encerrarSessao(token);
    } catch {
      // A sessão local é encerrada mesmo se o token já não existir no servidor.
    }
    window.localStorage.removeItem("foodtrack-token");
    window.localStorage.removeItem("foodtrack-username");
    setToken(""); // sem token, a renderização volta para a LoginPage
    // Limpa todos os dados para não sobrar nada da conta anterior.
    setUser(null);
    setStockItems([]);
    setFoodItems([]);
    setWasteRecords([]);
    setExpiringStocks([]);
    setUsageOrder([]);
    setAlerts([]);
    setMotivos([]);
    setRelatorioMes(null);
    setRestaurants([]);
    setUsers([]);
    setRestauranteAtivo(null);
    restauranteAtivoRef.current = undefined;
    setActive("Dashboard");
  };

  // Troca o restaurante do superusuário e reabre o sistema com os dados dele.
  // A tela de carregamento substitui o restante da interface até a nova carga terminar.
  const trocarRestaurante = async (id: number) => {
    if (!id || id === restauranteAtivoRef.current) return;
    const anterior = restauranteAtivoRef.current;
    const nome = restaurants.find((item) => item.id === id)?.nome || "restaurante";
    window.localStorage.setItem(CHAVE_RESTAURANTE, String(id));
    restauranteAtivoRef.current = id;
    setSearch("");
    setWasteModal(false);
    setNotificationsOpen(false);
    setMobileMenu(false);
    setLoading(true);
    setLoadError("");
    try {
      aplicarRecursos(await carregarRecursos(token, id));
      notify(`Dados de ${nome} carregados.`);
    } catch (error) {
      restauranteAtivoRef.current = anterior;
      if (anterior) window.localStorage.setItem(CHAVE_RESTAURANTE, String(anterior));
      setToast(error instanceof Error ? error.message : "Não foi possível carregar o restaurante.");
      window.setTimeout(() => setToast(""), 3200);
    } finally {
      setLoading(false);
    }
  };

  // ======================================================================
  // FUNÇÕES DE GRAVAÇÃO
  // Padrão de todas: 1) grava na API; 2) recarrega os dados (refreshResources);
  // 3) se algo falhar, lança um Error com mensagem clara. A página que chamou
  // usa try/catch e mostra essa mensagem ao usuário.
  // ======================================================================

  // Cadastro é composto por duas operações: primeiro alimento, depois estoque.
  // categoria e localizacao chegam como ids dos cadastros do restaurante (Configurações).
  const submitFood = async (data: { nome: string; categoria: number; medida: string; quantidade: string; validade: string; localizacao: number; restaurante?: number }) => {
    const food = await createFood(token, {
      nome: data.nome,
      categoria: data.categoria,
      medida: data.medida,
      ...(data.restaurante ? { restaurante: data.restaurante } : {}),
    });
    // O ID retornado ao criar o alimento é usado como relação do novo estoque.
    try {
      await createStock(token, {
        alimento: food.id,
        quantidade_atual: data.quantidade,
        entrada: localDateString(),
        localizacao: data.localizacao,
        validade: data.validade || null,
      });
    } catch (error) {
      let refreshMessage = "";
      // Mesmo se o estoque falhar, tenta refletir o alimento já criado na tela.
      try {
        await refreshResources();
      } catch (refreshError) {
        refreshMessage = ` A lista também não pôde ser atualizada: ${refreshError instanceof Error ? refreshError.message : "falha da API"}`;
      }
      throw new Error(`O alimento foi criado com ID ${food.id}, mas o estoque não foi salvo. Não repita o cadastro do alimento. Erro: ${error instanceof Error ? error.message : "falha da API"}.${refreshMessage}`);
    }
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`Alimento e estoque foram salvos, mas a atualização da tela falhou. Não repita o cadastro; recarregue os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // Grava desperdício e sincroniza os recursos exibidos nas telas.
  const submitWaste = async (data: { motivo: string; descricao: string; quantidade: string; data: string; estoque: number }) => {
    await createWaste(token, data);
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O desperdício foi salvo, mas a atualização da tela falhou. Não repita o registro; recarregue os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // O backend só desconta o lote na criação da baixa. Na edição e na exclusão,
  // o frontend devolve ao lote a quantidade antiga e desconta a nova.
  // As contas usam milésimos inteiros para evitar erro de ponto flutuante.
  // Ex.: "2.5" → 2500 milésimos; 2500 → "2.500". Somar inteiros não tem erro de arredondamento.
  const emMilesimos = (valor: string) => Math.round(Number(valor) * 1000);
  const deMilesimos = (valor: number) => (valor / 1000).toFixed(3);
  // Busca os saldos MAIS RECENTES dos lotes direto da API (não confia na lista em memória,
  // que pode estar desatualizada). Devolve um Map id do lote → saldo em milésimos.
  const saldosAtuais = async () => {
    const lotes = await listStocks(token, restauranteAtivoRef.current);
    return new Map(lotes.map((lote) => [lote.id, emMilesimos(lote.quantidade_atual)]));
  };
  const avisoDeAjuste = (acao: string, error: unknown) => new Error(`O desperdício foi ${acao}, mas o saldo do lote não pôde ser ajustado. Confira a quantidade no Estoque. Erro: ${error instanceof Error ? error.message : "falha da API"}`);

  // Edita uma baixa e reajusta o saldo do lote (ou dos dois lotes, se ele mudou).
  const editWaste = async (original: WasteRecord, data: { motivo: string; descricao: string; quantidade: string; data: string; estoque: number }) => {
    const saldos = await saldosAtuais();
    const antiga = emMilesimos(original.quantidade);
    const nova = emMilesimos(data.quantidade);
    const mesmoLote = original.estoque === data.estoque;
    const saldoDestino = saldos.get(data.estoque);
    if (saldoDestino === undefined) throw new Error("O lote escolhido não foi encontrado.");
    // No mesmo lote, a quantidade antiga "volta" antes de descontar a nova.
    const disponivel = mesmoLote ? saldoDestino + antiga : saldoDestino;
    if (nova > disponivel) throw new Error(`A quantidade não pode ser maior que o saldo disponível no lote (${formatQuantity(deMilesimos(disponivel))}).`);

    await updateWaste(token, original.id, data);
    try {
      // Mesmo lote: saldo = saldo + antiga - nova (só grava se mudou).
      // Lote trocado: devolve a antiga ao lote de origem e desconta a nova do destino.
      if (mesmoLote) {
        if (nova !== antiga) await updateStock(token, data.estoque, { quantidade_atual: deMilesimos(saldoDestino + antiga - nova) });
      } else {
        const saldoOrigem = saldos.get(original.estoque);
        if (saldoOrigem !== undefined) await updateStock(token, original.estoque, { quantidade_atual: deMilesimos(saldoOrigem + antiga) });
        await updateStock(token, data.estoque, { quantidade_atual: deMilesimos(saldoDestino - nova) });
      }
    } catch (error) {
      await refreshResources().catch(() => undefined);
      throw avisoDeAjuste("atualizado", error);
    }
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O desperdício foi atualizado, mas a atualização da tela falhou. Recarregue os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // Exclui uma baixa e devolve a quantidade ao lote.
  const removeWaste = async (record: WasteRecord) => {
    const saldos = await saldosAtuais();
    await deleteWaste(token, record.id);
    try {
      const saldo = saldos.get(record.estoque);
      if (saldo !== undefined) await updateStock(token, record.estoque, { quantidade_atual: deMilesimos(saldo + emMilesimos(record.quantidade)) });
    } catch (error) {
      await refreshResources().catch(() => undefined);
      throw avisoDeAjuste("excluído", error);
    }
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O desperdício foi excluído, mas a atualização da tela falhou. Recarregue os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // Atualiza um estoque existente e recarrega os dados compartilhados.
  const saveStock =async (id: number, data: Partial<Omit<StockItem, "id">>) => {
    await updateStock(token, id, data);
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O estoque foi salvo, mas a atualização da tela falhou. Recarregue os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // Cria usuário e atualiza a lista de equipe.
  const saveUser = async (data: { username: string; nome: string; email: string; perfil: string; password: string; restaurante?: number }) => {
    await createUser(token, data);
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O usuário foi criado, mas a atualização da tela falhou. Não repita o cadastro. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // Atualiza dados do restaurante e sincroniza novamente as listas.
  const saveRestaurant = async (id: number, data: { nome: string; cnpj: string; dias_alerta_validade: number }) => {
    await updateRestaurant(token, id, data);
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O restaurante foi atualizado, mas a tela não pôde recarregar os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
  };

  // Grava só os dias de alerta na configuração do restaurante da conta.
  const saveRestaurantSettings = async (diasAlerta: number, restaurante?: number) => {
    const atualizado = await updateRestaurantSettings(token, { dias_alerta_validade: diasAlerta }, restaurante);
    try {
      await refreshResources();
    } catch (error) {
      throw new Error(`O prazo de alerta foi salvo, mas a tela não pôde recarregar os dados. Erro: ${error instanceof Error ? error.message : "falha da API"}`);
    }
    return atualizado;
  };

  // ======================================================================
  // RENDERIZAÇÃO
  // O componente devolve uma de três telas, nesta ordem de verificação:
  // 1. sem token → Login;  2. carregando ou sem dados → Loading;  3. sistema.
  // ======================================================================

  // Sem token, somente o formulário de login é renderizado.
  if (!token) {
    return (
      <LoginPage
        username={username}
        password={password}
        loginError={loginError}
        loadError={loadError}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onSubmit={submitLogin}
      />
    );
  }

  // Aguarda o carregamento ou apresenta falhas antes de mostrar o sistema.
  if (loading || !user || !relatorioMes) {
    return <LoadingPage loading={loading} loadError={loadError} onLogout={logout} />;
  }

  // Daqui para baixo, user e relatorioMes com certeza existem.
  // Os valores abaixo são DERIVADOS: recalculados a cada renderização a partir do estado.

  // Monta a visão do painel com a classificação que o servidor já calculou.
  // proximos-vencimento e alertas/validade já devolvem categoria e local como texto (nome).
  const foodById = new Map(foodItems.map((food) => [food.id, food]));
  const prazoAlerta = textoDoPrazo(user, restaurants, restauranteAtivo);
  const nomeRestauranteAtivo = user.is_superuser ? restaurants.find((item) => item.id === restauranteAtivo)?.nome : undefined;
  // Converte cada lote próximo do vencimento (formato da API) para o formato do cartão
  // do Dashboard, e depois filtra pela busca do cabeçalho (nome ou local).
  const foodsExpiringToday: ExpiringFood[] = expiringStocks
    .map((stock) => {
      // Cor do quadrado da categoria: carne = vermelho, pescado = azul, hortifruti = verde, resto = índigo.
      const categoryClass = stock.categoria.toLowerCase().includes("carne") ? "cat-red" : stock.categoria.toLowerCase().includes("pesc") ? "cat-blue" : stock.categoria.toLowerCase().includes("hort") ? "cat-green" : "cat-indigo";
      return {
        id: stock.id,
        name: stock.alimento_nome,
        category: stock.categoria.trim(),
        categoryClass,
        // No dia da validade o lote ainda pode ser consumido: amarelo, não vermelho.
        expiry: stock.situacao === "vencido" ? "Vencido" : stock.situacao === "hoje" ? "Último dia para consumo" : `Vence em ${stock.dias_restantes} dia(s)`,
        critical: stock.situacao === "vencido", // vermelho só depois do último dia
        location: stock.localizacao,
        amount: `${formatQuantity(stock.quantidade_atual)} ${stock.medida}`,
      };
    })
    .filter((item) => `${item.name} ${item.location}`.toLowerCase().includes(search.toLowerCase()));
  const expiringSoonCount = expiringStocks.filter((stock) => stock.situacao !== "vencido").length;
  const expiredCount = expiringStocks.filter((stock) => stock.situacao === "vencido").length;
  const wasteThisMonth = relatorioMes.total_registros;
  // Painel da Sidebar: lotes que ainda não venceram e vencem em até 3 dias,
  // do mais urgente (hoje) para o menos urgente. Os vencidos já aparecem no Dashboard.
  const sidebarExpiring: SidebarExpiringItem[] = vencendoEmBreve
    .filter((stock) => stock.situacao !== "vencido" && stock.dias_restantes <= DIAS_DESTAQUE)
    .sort((a, b) => a.dias_restantes - b.dias_restantes)
    .map((stock) => ({
      id: stock.id,
      name: stock.alimento_nome,
      daysLeft: stock.dias_restantes,
      amount: `${formatQuantity(stock.quantidade_atual)} ${stock.medida}`,
    }));
  // Até 5 alertas para o sino do cabeçalho, com a medida do alimento buscada pelo lote.
  const notifications = alerts.slice(0, 5).map((alerta) => {
    const stock = stockItems.find((item) => item.id === alerta.estoque);
    const food = stock ? foodById.get(stock.alimento) : undefined;
    return {
      id: alerta.estoque,
      name: alerta.alimento,
      // A API manda "vence hoje"; na tela trocamos por "último dia para consumo".
      expiry: alerta.situacao === "hoje" ? `${alerta.alimento}: último dia para consumo em ${alerta.localizacao}.` : alerta.mensagem,
      critical: alerta.situacao === "vencido", // vermelho só depois do último dia
      location: alerta.localizacao,
      amount: `${formatQuantity(alerta.quantidade_atual)} ${food?.medida || ""}`.trim(),
    };
  });
  // Abre o formulário de desperdício, opcionalmente pré-selecionando um estoque.
  // Ex.: o botão "Registrar baixa" de um lote chama openWaste(id do lote);
  // o botão geral "Registrar desperdício" chama openWaste() sem lote.
  const openWaste = (stockId?: number) => {
    const lote = stockId ? stockItems.find((stock) => stock.id === stockId) : undefined;
    const saldo = lote ? Number(lote.quantidade_atual) : Number.NaN;
    const medida = lote ? foodItems.find((food) => food.id === lote.alimento)?.medida : undefined;
    setWasteForm({
      estoque: stockId ? String(stockId) : "",
      quantidade: quantidadeInicialDaBaixa(saldo, medida),
      motivo: "outro",
      descricao: "",
    });
    setWasteError("");
    setWasteModal(true);
  };
  // Contrato comum passado às páginas de recursos (tipo PageProps em components/types.ts).
  // Na hora de usar: <InventoryPage {...pageProps} /> espalha cada campo como uma prop.
  const pageProps = {
    page: active,
    navigate: setActive,
    notify,
    openWaste,
    user,
    users,
    token,
    restaurants,
    foods: foodItems,
    stocks: stockItems,
    waste: wasteRecords,
    expiringStocks,
    usageOrder,
    alerts,
    motivos,
    relatorioMes,
    prazoAlerta,
    restauranteAtivo,
    trocarRestaurante,
    saveFood: submitFood,
    saveStock,
    saveWaste: submitWaste,
    updateWaste: editWaste,
    removeWaste,
    saveUser,
    saveRestaurant,
    saveRestaurantSettings,
  };

  // Estrutura compartilhada: menu lateral, cabeçalho, conteúdo e ações globais.
  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Menu lateral fixo à esquerda */}
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenu}
        active={active}
        wasteThisMonth={wasteThisMonth}
        wasteLastMonth={registrosMesAnterior}
        expiringSoon={sidebarExpiring}
        expiringDays={DIAS_DESTAQUE}
        onOpenPriorities={() => { setActive("Prioridades"); setMobileMenu(false); }}
        onNavigate={(label) => { setActive(label); setMobileMenu(false); }}
        onCloseMobile={() => setMobileMenu(false)}
        onCollapse={() => setSidebarCollapsed(true)}
        onExpand={() => setSidebarCollapsed(false)}
        onSupport={() => notify("Central de suporte aberta")}
      />

      {/* Área à direita do menu. O padding-left acompanha a largura do menu (84px ou 268px). */}
      <div className={`transition-[padding] duration-200 ${sidebarCollapsed ? "lg:pl-[84px]" : "lg:pl-[268px]"}`}>
        <AppHeader
          search={search}
          onSearch={setSearch}
          onOpenMenu={() => setMobileMenu(true)}
          notificationsOpen={notificationsOpen}
          onToggleNotifications={() => setNotificationsOpen((current) => !current)}
          alertCount={alerts.length}
          prazoAlerta={prazoAlerta}
          notifications={notifications}
          onOpenStock={() => { setActive("Estoque"); setNotificationsOpen(false); }}
          onOpenPriorities={() => { setActive("Prioridades"); setNotificationsOpen(false); }}
          userName={user.nome}
          userProfile={user.perfil}
          restaurantName={nomeRestauranteAtivo}
          onLogout={logout}
        />
        {/* "Roteador" manual: só a tela cujo nome é igual a "active" é desenhada.
            O Dashboard recebe props específicas; as demais recebem pageProps. */}
        <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 xl:px-10 xl:py-9">
          {active === "Dashboard" && (
            <DashboardPage
              foodsExpiringToday={foodsExpiringToday}
              prazoAlerta={prazoAlerta}
              expiringSoonCount={expiringSoonCount}
              expiredCount={expiredCount}
              wasteThisMonth={wasteThisMonth}
              foodCount={foodItems.length}
              stockCount={stockItems.length}
              stocksWithoutValidity={stockItems.filter((item) => !item.validade).length}
              categoryCount={new Set(foodItems.map((food) => food.categoria_nome)).size}
              navigate={setActive}
              onRegisterWaste={openWaste}
            />
          )}
          {active === "Prioridades" && <PriorityPage {...pageProps} />}
          {active === "Estoque" && <InventoryPage {...pageProps} />}
          {active === "Cadastrar Alimento" && <CreateFoodPage {...pageProps} />}
          {active === "Desperdícios" && <WastePage {...pageProps} />}
          {active === "Relatórios" && <ReportsPage {...pageProps} />}
          {active === "Configurações" && <SettingsPage {...pageProps} />}
        </main>
      </div>

      {/* Modal global de registrar desperdício (pode ser aberto de várias telas) */}
      {wasteModal && (
        <WasteForm
          foods={foodItems}
          stocks={stockItems}
          motivos={motivos}
          form={wasteForm}
          error={wasteError}
          onChange={setWasteForm}
          onError={setWasteError}
          onClose={() => setWasteModal(false)}
          onSubmit={submitWaste}
          onSaved={() => { setWasteModal(false); notify("Desperdício registrado."); }}
        />
      )}
      {/* Mensagem de confirmação no rodapé (só aparece quando toast não está vazio) */}
      <Toast message={toast} />
    </div>
  );
}
