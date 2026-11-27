import foodTrackLogo from "../assets/foodtrack-logo.png";
import { Icon, type IconName } from "./Icon";

/**
 * Itens do menu. O "label" também é o nome da tela: clicar em "Estoque" chama
 * onNavigate("Estoque"), e o App mostra a tela cujo nome é igual a esse texto.
 * Obs.: "Prioridades" não está aqui; ela abre pelo sino de notificações.
 */
const navigation: { label: string; icon: IconName }[] = [
  { label: "Dashboard", icon: "dashboard" },
  { label: "Estoque", icon: "box" },
  { label: "Cadastrar Alimento", icon: "plus" },
  { label: "Desperdícios", icon: "trash" },
  { label: "Relatórios", icon: "chart" },
  { label: "Configurações", icon: "settings" },
];

/** Lote destacado no painel "Vencem em até 3 dias". */
export type SidebarExpiringItem = {
  id: number;        // id do lote
  name: string;      // nome do alimento
  daysLeft: number;  // 0 = hoje é o último dia de consumo
  amount: string;    // quantidade + medida, ex.: "2,5 Kg"
};

// Quantos lotes o painel lista; o resto fica no "Ver todos".
const MAX_ITENS_PAINEL = 3;

/** Texto da contagem regressiva: "Último dia", "Amanhã" ou "N dias". */
function textoContagem(daysLeft: number) {
  if (daysLeft <= 0) return "Último dia";
  if (daysLeft === 1) return "Amanhã";
  return `${daysLeft} dias`;
}

/**
 * Todos ainda podem ser consumidos, então nada fica vermelho (vermelho = vencido).
 * O último dia ganha o amarelo mais forte; os demais, contorno amarelo.
 */
function corContagem(daysLeft: number) {
  return daysLeft <= 0
    ? "border-[var(--warning-border)] bg-[var(--warning-button)] text-[var(--warning-ink)]"
    : "border-[var(--warning-border)] bg-white text-[var(--warning-ink)]";
}

type SidebarProps = {
  collapsed: boolean;      // desktop: menu recolhido (só ícones, 84px)
  mobileOpen: boolean;     // celular: menu aberto por cima da tela
  active: string;          // tela atual, para destacar o item
  wasteThisMonth: number;  // registros de desperdício no mês atual (cartão do rodapé)
  wasteLastMonth: number;  // registros no mês anterior, para comparar
  expiringSoon: SidebarExpiringItem[]; // lotes que vencem em breve, do mais urgente ao menos
  expiringDays: number;    // janela do painel em dias (3)
  onOpenPriorities: () => void;
  onNavigate: (label: string) => void;
  onCloseMobile: () => void;
  onCollapse: () => void;
  onExpand: () => void;
  onSupport: () => void;
};

/**
 * Menu lateral com a navegação principal e o resumo do mês.
 *
 * Comportamento responsivo (o prefixo "lg:" do Tailwind = telas ≥ 1024px):
 * - Celular: o menu fica escondido fora da tela (-translate-x-full) e desliza
 *   para dentro quando mobileOpen = true.
 * - Desktop: o menu fica sempre visível (lg:translate-x-0), largo (268px) ou
 *   recolhido (84px), conforme "collapsed".
 */
export function Sidebar({ collapsed, mobileOpen, active, wasteThisMonth, wasteLastMonth, expiringSoon, expiringDays, onOpenPriorities, onNavigate, onCloseMobile, onCollapse, onExpand, onSupport }: SidebarProps) {
  const total = expiringSoon.length;
  // Cartão do rodapé: diferença de registros de desperdício contra o mês anterior.
  // Menos registros = bom (verde, seta para baixo); mais = ruim (vermelho, seta para cima).
  const diferenca = wasteThisMonth - wasteLastMonth;
  const hoje = new Date();
  const nomeMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  const comparacao = diferenca < 0
    ? { texto: `${Math.abs(diferenca)} a menos que em ${nomeMesAnterior}`, cor: "text-[var(--brand-dark)]", seta: "-scale-y-100" }
    : diferenca > 0
      ? { texto: `${diferenca} a mais que em ${nomeMesAnterior}`, cor: "text-[var(--danger)]", seta: "" }
      : { texto: `Igual a ${nomeMesAnterior}`, cor: "text-[var(--muted-strong)]", seta: null };
  const titulo = `Vencem em até ${expiringDays} dias`;
  return (
    <>
      {/* Celular: fundo escuro atrás do menu aberto. Clicar nele fecha o menu. */}
      {mobileOpen && <button className="fixed inset-0 z-40 bg-slate-950/35 lg:hidden" aria-label="Fechar menu" onClick={onCloseMobile} />}
      {/* O painel do menu. A largura e a posição mudam conforme collapsed e mobileOpen. */}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-[var(--line)] bg-white transition-[width,transform] duration-200 lg:translate-x-0 ${collapsed ? "lg:w-[84px]" : "lg:w-[268px]"} ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        {/* ---------- Topo: logo e botões de abrir/fechar ---------- */}
        <div className={`flex items-center justify-between px-4 ${collapsed ? "h-[82px] lg:justify-center" : "h-[104px]"}`}>
          {/* Logo: some no desktop quando o menu está recolhido */}
          <div className={collapsed ? "lg:hidden" : ""}>
            <img src={foodTrackLogo} alt="FoodTrack — Controle hoje, menos desperdício amanhã" className="h-[92px] w-[176px] object-contain" />
          </div>
          {/* Desktop recolhido: botão verde de "hambúrguer" para expandir o menu */}
          {collapsed && (
            <button
              onClick={onExpand}
              className="hidden size-11 place-items-center rounded-xl bg-[var(--brand)] text-white shadow-[0_5px_16px_color-mix(in_srgb,var(--brand)_22%,transparent)] transition hover:bg-[var(--brand-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] lg:grid"
              aria-label="Abrir menu lateral"
              aria-expanded="false"
              title="Abrir menu"
            >
              <Icon name="menu" size={21} />
            </button>
          )}
          {/* Celular: botão X para fechar (lg:hidden = some no desktop) */}
          <button onClick={onCloseMobile} className="grid size-11 place-items-center text-[var(--muted)] lg:hidden" aria-label="Fechar navegação"><Icon name="close" /></button>
        </div>
        {/* Desktop expandido: bolinha na borda do menu para recolhê-lo.
            "group" + "group-hover:" mostram a dica "Recolher menu" ao passar o mouse. */}
        <div className={`group absolute -right-4 top-8 z-10 ${collapsed ? "hidden" : "hidden lg:block"}`}>
          <button
            onClick={onCollapse}
            className="grid size-8 place-items-center rounded-full border border-[var(--line)] bg-white text-[var(--brand-dark)] shadow-[0_4px_14px_rgba(15,23,42,0.12)] transition hover:scale-105 hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
            aria-label="Recolher menu lateral"
            aria-expanded="true"
          >
            <Icon name="chevron" size={16} className="rotate-180 transition-transform duration-200" />
          </button>
          <span className="pointer-events-none absolute left-10 top-1/2 w-max -translate-y-1/2 translate-x-1 rounded-lg bg-[var(--ink)] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition group-hover:translate-x-0 group-hover:opacity-100">
            Recolher menu
          </span>
        </div>

        {/* ---------- Itens de navegação ---------- */}
        <nav className="mt-4 min-h-0 flex-1 overflow-y-auto px-4 pb-4" aria-label="Navegação principal">
          <div className="space-y-1.5">
            {/* .map transforma cada item da lista em um <button>. "key" ajuda o
                React a identificar cada item entre renderizações. O item ativo
                ganha fundo verde claro. Recolhido, o texto some e fica só o ícone
                (o title mostra o nome ao passar o mouse). */}
            {navigation.map((item) => (
              <button key={item.label} title={collapsed ? item.label : undefined} onClick={() => onNavigate(item.label)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-4 text-left text-[0.95rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : ""} ${active === item.label ? "bg-[var(--brand-soft)] text-[var(--brand-dark)]" : "text-[var(--muted-strong)] hover:bg-[var(--surface-soft)]"}`}>
                <Icon name={item.icon} size={18} className={active === item.label ? "text-[var(--brand)]" : "text-[var(--icon)]"} />
                <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
              </button>
            ))}
          </div>

          {/* ---------- Painel "Vencem em até 3 dias" ----------
              Usa o espaço livre abaixo do menu para destacar os lotes que viram
              desperdício se não forem usados logo. Recolhido, vira um ícone com o total. */}
          <button
            onClick={onOpenPriorities}
            title={`${total} lote(s) — ${titulo.toLowerCase()}`}
            aria-label={`${titulo}: ${total} lote(s). Ver itens prioritários`}
            className={`relative mx-auto mt-6 hidden size-11 place-items-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--warning)] ${total > 0 ? "border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--warning-strong)] hover:bg-[var(--warning-button)]" : "border-[var(--line)] text-[var(--icon)] hover:bg-[var(--surface-soft)]"} ${collapsed ? "lg:grid" : ""}`}
          >
            <Icon name="calendar" size={18} />
            {total > 0 && <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-[var(--danger)] px-1 text-[0.7rem] font-bold leading-5 text-white">{total}</span>}
          </button>

          <section aria-label={titulo} className={`mt-6 rounded-2xl border p-3 ${total > 0 ? "border-[var(--warning-border)] bg-[var(--warning-soft)]" : "border-[var(--line)] bg-[var(--surface-soft)]"} ${collapsed ? "lg:hidden" : ""}`}>
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className={`flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] ${total > 0 ? "text-[var(--warning-ink)]" : "text-[var(--muted-strong)]"}`}><Icon name="calendar" size={15} /> {titulo}</h2>
              {total > 0 && <span className="grid min-w-6 place-items-center rounded-full bg-[var(--danger)] px-1.5 text-xs font-bold leading-6 text-white">{total}</span>}
            </div>
            {total === 0
              ? <p className="mt-2 px-1 text-xs text-[var(--muted-strong)]">Nenhum lote vence nos próximos {expiringDays} dias.</p>
              : <>
                <ul className="mt-2 space-y-1">
                  {expiringSoon.slice(0, MAX_ITENS_PAINEL).map((item) => (
                    <li key={item.id}>
                      <button onClick={onOpenPriorities} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-[var(--warning)]">
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate text-sm text-[var(--ink)]">{item.name}</strong>
                          <span className="block truncate text-xs text-[var(--muted-strong)]">{item.amount}</span>
                        </span>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-bold ${corContagem(item.daysLeft)}`}>{textoContagem(item.daysLeft)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <button onClick={onOpenPriorities} className="mt-1 flex min-h-10 w-full items-center justify-center gap-1 rounded-lg text-xs font-bold text-[var(--warning-ink)] hover:bg-white/70">
                  {total > MAX_ITENS_PAINEL ? `Ver todos (${total})` : "Ver itens prioritários"} <Icon name="chevron" size={14} />
                </button>
              </>}
          </section>
        </nav>

        {/* ---------- Rodapé: desperdícios do mês comparados com o mês anterior ----------
            Cartão neutro: a cor fica só na comparação. Clicar abre a tela Desperdícios. */}
        <button onClick={() => onNavigate("Desperdícios")} className={`mx-4 mb-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] p-4 text-left transition-colors hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${collapsed ? "lg:hidden" : ""}`}>
          <span className="flex items-center justify-between text-xs font-semibold text-[var(--muted-strong)]"><span>Desperdícios no mês</span><Icon name="trash" size={16} className="text-[var(--icon)]" /></span>
          <span className="mt-3 block text-2xl font-bold tracking-tight text-[var(--ink)]">{wasteThisMonth} <span className="text-sm font-medium text-[var(--muted-strong)]">{wasteThisMonth === 1 ? "registro" : "registros"}</span></span>
          <span className={`mt-1 flex items-center gap-1 text-xs font-semibold ${comparacao.cor}`}>
            {comparacao.seta !== null && <Icon name="trend" size={14} className={comparacao.seta} />}
            {comparacao.texto}
          </span>
        </button>
        {/* Suporte: hoje só mostra um Toast (não abre uma página real) */}
        <button onClick={onSupport} title="Suporte & Documentação" className={`mx-5 mb-5 flex min-h-11 items-center gap-3 text-sm text-[var(--muted-strong)] ${collapsed ? "lg:justify-center lg:gap-0" : ""}`}><Icon name="help" size={18} /> <span className={collapsed ? "lg:hidden" : ""}>Suporte & Documentação</span></button>
      </aside>
    </>
  );
}
