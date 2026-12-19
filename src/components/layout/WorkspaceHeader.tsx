import { ProfileMenu } from './ProfileMenu';
import type { ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { useTr } from '../../i18n/locale';

interface WorkspaceHeaderProps {
  user: User;
  onNavigate?: (tab: string) => void;
  onSignOut: () => void;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  /** TRM, clientes activos, respaldo Sheets, toggle IA, feedback -- lo que hoy vive en el header, sin moverle la logica. */
  extras?: ReactNode;
}

/**
 * Topbar sticky (72-76px) del shell v2: marca, slot de extras (widgets que
 * siguen viviendo -- y calculando su estado -- en App.tsx), chip de perfil
 * y el trigger del menu movil. Puramente presentacional.
 */
export function WorkspaceHeader({ user, onSignOut, mobileMenuOpen, onToggleMobileMenu, extras, onNavigate }: WorkspaceHeaderProps) {
  const tr = useTr();
  const displayName = (user.user_metadata as any)?.full_name || (user.user_metadata as any)?.name || tr('Mi cuenta', 'My account');
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--ferova-line)] bg-[var(--ferova-canvas)]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--ferova-brand)] font-display font-bold uppercase text-white shadow-sm">
            <img src="/brand/ferova-isotipo.png" alt="" width="24" height="30" style={{filter: "brightness(0) invert(1)"}} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-bold tracking-tight text-[var(--fv-ink)]">Ferova One</h1>
            <span className="hidden text-xs text-[var(--fv-muted)] sm:block">{tr('Tu sistema operativo de negocio', 'Your business operating system')}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {extras}
          {onNavigate && <ProfileMenu user={user} onNavigate={onNavigate} onSignOut={onSignOut} />}

          {!onNavigate && <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-1.5 pr-3.5 shadow-sm">
            <div className="grid h-7 w-7 place-items-center rounded-xl border border-[var(--ferova-brand)]/20 bg-[var(--ferova-brand)]/10">
              <UserIcon className="h-3.5 w-3.5 text-[var(--ferova-brand)]" />
            </div>
            <div className="hidden text-left text-[10px] leading-tight md:block">
              <span className="block font-semibold text-[var(--fv-ink)]">{displayName}</span>
              <span className="block max-w-40 truncate font-mono text-[9px] text-[var(--fv-subtle)]">{user.email}</span>
            </div>
            <button
              onClick={onSignOut}
              title={tr('Cerrar sesión', 'Sign out')}
              aria-label={tr('Cerrar sesión', 'Sign out')}
              className="ml-1 rounded-[var(--fv-radius-xs)] border border-[var(--fv-line)] bg-[var(--fv-soft)]/60 p-1.5 text-[var(--fv-subtle)] transition-colors hover:text-[var(--fv-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>}

          <button
            onClick={onToggleMobileMenu}
            className="rounded-[var(--fv-radius-xs)] border border-[var(--fv-line)] bg-[var(--fv-surface)] p-2 text-[var(--fv-muted)] transition-colors hover:bg-[var(--fv-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)] lg:hidden"
            aria-label={mobileMenuOpen ? tr('Cerrar menú', 'Close menu') : tr('Abrir menú', 'Open menu')}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </header>
  );
}

