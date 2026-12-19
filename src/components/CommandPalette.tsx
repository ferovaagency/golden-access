import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTr } from '../i18n/locale';
import { Search, ArrowRight, Command as CommandIcon, Zap, LayoutGrid, FileText, CalendarCheck, Users, Wallet, Target, MessageCircle, Star, Sparkles } from 'lucide-react';

export type CommandItem = {
  id: string;
  label: string;
  hint?: string;
  group: 'Navegar' | 'Acciones' | 'CRM' | 'Finanzas' | 'Datos';
  icon?: any;
  keywords?: string;
  run: () => void;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
  isTeam: boolean;
  hasFinance: boolean;
  onOpenAI?: () => void;
  onOpenNotifications?: () => void;
  /** Datos de trabajo indexables: se mantienen locales, nunca se envÃ­an a un proveedor externo. */
  searchEntries?: Array<{ id: string; label: string; hint: string; tab: string; keywords?: string }>;
};

const GROUP_LABEL: Record<CommandItem['group'], [string, string]> = {
  Navegar: ['Navegar', 'Navigate'],
  Acciones: ['Acciones', 'Actions'],
  CRM: ['CRM', 'CRM'],
  Finanzas: ['Finanzas', 'Finance'],
  Datos: ['Datos', 'Data'],
};

export default function CommandPalette({ open, onClose, onNavigate, isTeam, hasFinance, onOpenAI, onOpenNotifications, searchEntries = [] }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandItem[] = useMemo(() => {
    const t = (es: string, en: string) => (locale === 'en' ? en : es);
    const go = (id: string) => () => { onNavigate(id); onClose(); };
    const base: CommandItem[] = [
      { id: 'nav:home', label: t('Ir a Inicio', 'Go to Home'), group: 'Navegar', icon: LayoutGrid, run: go('dashboard') },
      { id: 'nav:planner', label: t('Planificador', 'Planner'), group: 'Navegar', icon: CalendarCheck, run: go('planner') },
      { id: 'nav:reports', label: t('Reportes CEO', 'CEO reports'), group: 'Navegar', icon: FileText, run: go('reports') },
      { id: 'nav:proyectos', label: t('Proyectos', 'Projects'), group: 'Navegar', icon: LayoutGrid, run: go('proyectos') },
    ];
    if (hasFinance) {
      base.push(
        { id: 'nav:dashboard', label: t('Finanzas · Dashboard', 'Finance · Dashboard'), group: 'Finanzas', icon: Wallet, run: go('dashboard') },
        { id: 'nav:ventas', label: t('Ingresos', 'Income'), group: 'Finanzas', icon: Wallet, run: go('ventas') },
        { id: 'nav:pagos', label: t('Pagos', 'Payments'), group: 'Finanzas', icon: Wallet, run: go('pagosEgresos') },
        { id: 'nav:gastos', label: t('Costos fijos', 'Fixed costs'), group: 'Finanzas', icon: Wallet, run: go('gastos') },
        { id: 'nav:caja', label: t('Caja y bancos', 'Cash and banks'), group: 'Finanzas', icon: Wallet, run: go('finCaja') },
        { id: 'nav:cobrar', label: t('Cobrar y pagar', 'Receivables and payables'), group: 'Finanzas', icon: Wallet, run: go('finCobrar') },
        { id: 'nav:estado', label: t('Estado y presupuesto', 'Statement and budget'), group: 'Finanzas', icon: Wallet, run: go('finEstado') },
        { id: 'nav:horas', label: t('Horas', 'Hours'), group: 'Finanzas', icon: Wallet, run: go('horas') },
        { id: 'nav:clientes', label: t('Clientes', 'Clients'), group: 'Finanzas', icon: Users, run: go('clientes') },
        { id: 'nav:servicios', label: t('Servicios', 'Services'), group: 'Finanzas', icon: Wallet, run: go('servicios') },
        { id: 'nav:iva', label: t('IVA', 'VAT (IVA)'), group: 'Finanzas', icon: Wallet, run: go('iva') },
        { id: 'nav:alertas', label: t('Alertas DIAN', 'DIAN alerts'), group: 'Finanzas', icon: Wallet, run: go('alertas') },
        { id: 'nav:equilibrioGlobal', label: t('Punto de equilibrio', 'Break-even point'), group: 'Finanzas', icon: Target, run: go('equilibrioGlobal') },
        { id: 'nav:equilibrioServicio', label: t('Rentabilidad por servicio', 'Profitability by service'), group: 'Finanzas', icon: Target, run: go('equilibrioServicio') },
        { id: 'nav:ajustes', label: t('Negocio y equipo', 'Business and team'), group: 'Navegar', icon: LayoutGrid, run: go('ajustes') },
      );
    }
    if (isTeam) {
      base.push(
        { id: 'nav:crm', label: t('CRM y Ventas', 'CRM and Sales'), group: 'CRM', icon: Target, run: go('ventas-crm') },
        { id: 'nav:citas', label: t('CRM · Citas', 'CRM · Appointments'), group: 'CRM', icon: CalendarCheck, run: go('crm-citas') },
        { id: 'nav:bot', label: t('CRM · Bot WhatsApp', 'CRM · WhatsApp bot'), group: 'CRM', icon: MessageCircle, run: go('crm-bot') },
      );
    }
    base.push(...searchEntries.map((entry) => ({
      id: `data:${entry.id}`,
      label: entry.label,
      hint: entry.hint,
      keywords: entry.keywords,
      group: 'Datos' as const,
      icon: entry.tab === 'clientes' ? Users : entry.tab === 'servicios' ? Wallet : LayoutGrid,
      run: go(entry.tab),
    })));
    base.push(
      { id: 'act:ai', label: t('Preguntar a la IA ejecutiva', 'Ask the executive AI'), group: 'Acciones', icon: Sparkles, hint: t('Abre el asistente', 'Opens the assistant'), run: () => { onOpenAI?.(); onClose(); } },
      { id: 'act:notifs', label: t('Ver notificaciones y puntos ciegos', 'View notifications and blind spots'), group: 'Acciones', icon: Zap, run: () => { onOpenNotifications?.(); onClose(); } },
      { id: 'act:report', label: t('Generar reporte CEO ahora', 'Generate CEO report now'), group: 'Acciones', icon: FileText, run: go('reports') },
    );
    return base;
  }, [isTeam, hasFinance, onNavigate, onClose, onOpenAI, onOpenNotifications, searchEntries, locale]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter(i => (i.label + ' ' + (i.keywords || '') + ' ' + i.group + ' ' + tr(...GROUP_LABEL[i.group])).toLowerCase().includes(s));
  }, [q, items, locale]);

  useEffect(() => { setIdx(0); }, [q, open]);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else setQ('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(filtered.length - 1, i + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(0, i - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); filtered[idx]?.run(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, idx, onClose]);

  if (!open) return null;

  // Group items visually
  const grouped: Record<string, CommandItem[]> = {};
  filtered.forEach(i => { (grouped[i.group] = grouped[i.group] || []).push(i); });

  let running = -1;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-24 px-4 bg-slate-900/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            ref={inputRef}
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={tr('Buscar o ejecutar una acción…', 'Search or run an action…')}
            className="flex-1 bg-transparent outline-none text-sm text-slate-900 placeholder:text-slate-400"
          />
          <kbd className="text-[10px] font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">ESC</kbd>
        </div>
        <div className="max-h-[400px] overflow-y-auto py-2">
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-xs text-slate-400">{tr('Sin resultados', 'No results')}</p>
          )}
          {Object.entries(grouped).map(([group, list]) => (
            <div key={group} className="mb-1">
              <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{GROUP_LABEL[group as CommandItem['group']] ? tr(...GROUP_LABEL[group as CommandItem['group']]) : group}</p>
              {list.map((i) => {
                running++;
                const active = running === idx;
                const Icon = i.icon || ArrowRight;
                return (
                  <button
                    key={i.id}
                    onMouseEnter={() => setIdx(running)}
                    onClick={() => i.run()}
                    className={`w-full flex items-center gap-2.5 px-4 py-2 text-left text-sm transition ${active ? 'bg-blue-50 text-blue-900' : 'text-slate-700 hover:bg-slate-50'}`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span className="flex-1 truncate">{i.label}</span>
                    {i.hint && <span className="text-[11px] text-slate-400">{i.hint}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="border-t border-slate-100 px-4 py-2 flex items-center justify-between text-[10px] text-slate-400 bg-slate-50">
          <span className="flex items-center gap-1"><CommandIcon className="w-3 h-3" /> {tr('K para abrir en cualquier momento', 'K to open anytime')}</span>
          <span>{tr('↑↓ navegar · ↵ ejecutar', '↑↓ navigate · ↵ run')}</span>
        </div>
      </div>
    </div>
  );
}
