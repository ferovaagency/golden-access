import { Fragment, type ReactNode, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { HelpCircle, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { WorkspaceHeader } from './WorkspaceHeader';
import { ProfileMenu } from './ProfileMenu';
import { openFeedback } from '../FeedbackWidget';
import { PrimaryNavigation } from './PrimaryNavigation';
import { ContextNavigation } from './ContextNavigation';
import { useTr } from '../../i18n/locale';
import { itemContains, itemTarget, type NavigationItem, type NavigationSection } from './navigationTypes';

/** Pestañas internas de una entrada que reúne varios módulos (p. ej. Movimientos). */
function ChildTabs({ item, activeTab, onSelect }: { item: NavigationItem; activeTab: string; onSelect: (id: string) => void }) {
  const tr = useTr();
  if (!item.children || item.children.length < 2) return null;
  return (
    <nav className="fv-child-tabs mt-3 flex flex-wrap gap-x-5 gap-y-1 border-b border-[var(--fv-line)]" aria-label={tr(`Pestañas de ${item.label}`, `${item.label} tabs`)}>
      {item.children.map((child) => {
        const active = child.id === activeTab;
        return (
          <button
            key={child.id}
            type="button"
            onClick={() => onSelect(child.id)}
            aria-current={active ? 'page' : undefined}
            data-tour={`tab-${child.id}`}
            title={child.locked ? tr('Disponible en un plan superior', 'Available on a higher plan') : child.hint}
            className={`-mb-px border-b-2 px-0.5 pb-2 text-[13px] font-medium transition-colors ${active ? 'border-[var(--fv-brand)] text-[var(--fv-ink)]' : 'border-transparent text-[var(--fv-muted)] hover:text-[var(--fv-ink)]'}`}
          >
            {child.label}
          </button>
        );
      })}
    </nav>
  );
}

interface AppShellProps {
  sections: NavigationSection[];
  activeSectionId: string;
  activeTab: string;
  onNavigateTab: (tabId: string) => void;
  user: User;
  onSignOut: () => void;
  headerExtras?: ReactNode;
  topBar?: ReactNode;
  periodBar?: ReactNode;
  aiSidebar?: ReactNode;
  footer?: ReactNode;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
  /** Contenido del modulo activo -- App.tsx ya arma el mismo Suspense/switch que usa el shell actual. */
  children: ReactNode;
}

/**
 * Shell v2 (Manual_Implementacion_Diseno_Ferova_One, Fase 2). Puramente de
 * composicion: recibe secciones, tab activo y callbacks ya resueltos por
 * App.tsx -- no reimplementa permisos, auth ni el switch de modulos. Vive
 * habilitado por defecto; VITE_FEROVA_UI_V2=false conserva el shell anterior.
 */
export function AppShell({
  sections, activeSectionId, activeTab, onNavigateTab, user, onSignOut,
  headerExtras, topBar, periodBar, aiSidebar, footer,
  mobileMenuOpen, onToggleMobileMenu, onCloseMobileMenu, children,
}: AppShellProps) {
  const tr = useTr();
  const activeSection = sections.find((section) => section.id === activeSectionId);
  const activeItem = activeSection?.items.find((item) => itemContains(item, activeTab));
  const activeChild = activeItem?.children?.find((child) => child.id === activeTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="ferova-v2-theme min-h-screen bg-[var(--ferova-canvas)] font-sans text-slate-900">
      <div className="lg:hidden"><WorkspaceHeader onNavigate={onNavigateTab} user={user} onSignOut={onSignOut} mobileMenuOpen={mobileMenuOpen} onToggleMobileMenu={onToggleMobileMenu} extras={headerExtras} /></div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm lg:hidden" onClick={onCloseMobileMenu}>
          <aside
            className="h-full w-[min(88vw,360px)] overflow-y-auto bg-[var(--ferova-surface)] p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            aria-label={tr('Navegación móvil', 'Mobile navigation')}
          >
            <div className="mb-4 flex items-center justify-between border-b border-[var(--ferova-line)] pb-4">
              <p className="font-display text-sm font-semibold text-slate-900">{tr('Menú', 'Menu')}</p>
              <button onClick={onCloseMobileMenu} className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--ferova-soft)] text-slate-500" aria-label={tr('Cerrar menú', 'Close menu')}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-3">
              {sections.map((section) => {
                const Icon = section.icon;
                const isActive = section.id === activeSectionId;
                return (
                  <section key={section.id} className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] p-2">
                    <button
                      onClick={() => section.items[0] && onNavigateTab(itemTarget(section.items[0]))}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold font-display ${
                        isActive ? 'bg-[var(--fv-monolith)] text-white' : 'text-slate-500 hover:bg-[var(--ferova-soft)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" /> {section.label}
                    </button>
                    {isActive && (
                      <div className="space-y-1 pt-2">
                        {section.items.map((item, index) => (
                          <Fragment key={item.id}>
                            {item.group && section.items.findIndex((candidate) => candidate.group === item.group) === index && (
                              <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 first:pt-1">{item.group}</p>
                            )}
                            <button
                              onClick={() => onNavigateTab(itemTarget(item))}
                              className={`min-h-11 w-full rounded-xl px-3 py-2 text-left ${
                                itemContains(item, activeTab) ? 'bg-[var(--ferova-ai)] text-[var(--ferova-navy)]' : 'text-slate-500 hover:bg-[var(--ferova-soft)]'
                              }`}
                            >
                              <span className="block text-xs font-semibold">{item.label}</span>
                              <span className="block text-[11px] opacity-70">{item.hint}</span>
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => { onCloseMobileMenu(); openFeedback(); }}
              className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-slate-500 hover:bg-[var(--ferova-soft)]"
            >
              <HelpCircle className="h-4 w-4" /> {tr('Ayuda: reportar o sugerir', 'Help: report or suggest')}
            </button>
          </aside>
        </div>
      )}

      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[var(--ferova-line)] bg-[var(--ferova-surface)] transition-[width] duration-200 lg:flex ${sidebarCollapsed ? 'w-[72px]' : 'w-60'}`}>
        <div className={`flex h-16 items-center border-b border-[var(--ferova-line)] ${sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-4'}`}>
          <span className="ferova-product-mark"><img src="/brand/ferova-isotipo.png" alt="" width="22" height="28" /></span>
          {!sidebarCollapsed && <div><p className="font-display text-sm font-semibold tracking-tight text-[var(--ferova-ink)]">Ferova One</p><p className="text-[9px] uppercase tracking-[.14em] text-slate-400">Business OS</p></div>}
        </div>
        <div className={`flex-1 overflow-y-auto ${sidebarCollapsed ? 'px-2 py-4' : 'px-3 py-4'}`}>
          {!sidebarCollapsed && <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">{tr('Navegación', 'Navigation')}</p>}
          <PrimaryNavigation
            sections={sections}
            activeSectionId={activeSectionId}
            onSelectSection={(section) => section.items[0] && onNavigateTab(itemTarget(section.items[0]))}
            collapsed={sidebarCollapsed}
          />
        </div>
        <div className={`border-t border-[var(--ferova-line)] ${sidebarCollapsed ? 'p-2' : 'p-3'}`}>
          <ProfileMenu user={user} onNavigate={onNavigateTab} onSignOut={onSignOut} variant="sidebar" collapsed={sidebarCollapsed} />
          <button type="button" onClick={openFeedback} className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-[var(--ferova-soft)] ${sidebarCollapsed ? 'justify-center' : ''}`} title={tr('Ayuda: reportar un problema o enviar una sugerencia', 'Help: report a problem or send a suggestion')}><HelpCircle className="h-4 w-4" />{!sidebarCollapsed && ` ${tr('Ayuda', 'Help')}`}</button>
          <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-[var(--ferova-soft)] ${sidebarCollapsed ? 'justify-center' : ''}`} title={sidebarCollapsed ? tr('Expandir navegación', 'Expand navigation') : tr('Contraer navegación', 'Collapse navigation')}>
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}{!sidebarCollapsed && ` ${tr('Contraer menú', 'Collapse menu')}`}
          </button>
        </div>
      </aside>

      <div className={`min-h-screen transition-[padding] duration-200 ${sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-60'}`}>
        {topBar}
        {periodBar}
        <div className="flex w-full min-w-0 flex-1 gap-4 px-3 pb-5 sm:px-5">
          <main className="min-w-0 flex-1">
            <div className="mx-auto mb-4 max-w-[1380px] border-b border-[var(--ferova-line)] pb-3 pt-4">
              <div className="mb-3 flex items-center gap-2 text-xs text-slate-500" aria-label={tr('Ubicación actual', 'Current location')}>
                <span>Ferova One</span><span aria-hidden="true">/</span><span>{activeSection?.label || tr('Inicio', 'Home')}</span>
                {activeItem && <><span aria-hidden="true">/</span><span className={activeChild ? '' : 'font-medium text-[var(--ferova-ink)]'}>{activeItem.label}</span></>}
                {activeChild && <><span aria-hidden="true">/</span><span className="font-medium text-[var(--ferova-ink)]">{activeChild.label.replace('🔒 ', '')}</span></>}
              </div>
              {activeSection && activeSection.items.length > 1 && <ContextNavigation items={activeSection.items} activeTab={activeTab} onSelectItem={onNavigateTab} />}
              {activeItem && <ChildTabs item={activeItem} activeTab={activeTab} onSelect={onNavigateTab} />}
            </div>
            {children}
          </main>
          {aiSidebar}
        </div>
        {footer}
      </div>
    </div>
  );
}


