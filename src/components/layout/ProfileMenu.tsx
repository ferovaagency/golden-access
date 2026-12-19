import { useEffect, useRef, useState } from "react";
import { CreditCard, Languages, LogOut, Settings, UserRound } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { useLocale, useTr } from "../../i18n/locale";
import { useSetAppLocale } from "../../i18n/appLocale";
export function ProfileMenu({
  user,
  onNavigate,
  onSignOut,
  variant = "topbar",
  collapsed = false,
}: {
  user: User;
  onNavigate: (tab: string) => void;
  onSignOut?: () => void;
  /** "sidebar": botón a lo ancho de la barra lateral y menú que abre hacia arriba. */
  variant?: "topbar" | "sidebar";
  collapsed?: boolean;
}) {
  const tr = useTr();
  const locale = useLocale();
  const setLocale = useSetAppLocale();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", click);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const sidebar = variant === "sidebar";
  const choose = (tab: string) => {
    setOpen(false);
    onNavigate(tab);
  };
  return (
    <div ref={root} className={sidebar ? "relative w-full" : "relative shrink-0"}>
      <button
        ref={trigger}
        type="button"
        className={sidebar
          ? `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-[var(--ferova-soft)] ${collapsed ? "justify-center" : ""}`
          : "flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"}
        aria-label={tr("Mi perfil", "My profile")}
        title={sidebar && collapsed ? tr("Mi perfil", "My profile") : undefined}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <UserRound className={sidebar ? "h-4 w-4" : "h-3.5 w-3.5"} />
        {sidebar ? (!collapsed && <span className="truncate">{tr("Mi perfil", "My profile")}</span>) : <span className="hidden xl:inline">{tr("Mi perfil", "My profile")}</span>}
      </button>
      {open && (
        <div role="menu" className={`absolute z-50 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg ${sidebar ? "bottom-[calc(100%+8px)] left-0" : "right-0 top-[calc(100%+8px)]"}`}>
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-900">{user.user_metadata?.full_name || user.email?.split("@")[0] || tr("Mi cuenta", "My account")}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="p-1.5">
            <button role="menuitem" onClick={() => choose("ajustes")} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"><Settings className="h-4 w-4 text-slate-400" /> {tr("Configuración del negocio", "Business settings")}</button>
            <button role="menuitem" onClick={() => choose("plan")} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"><CreditCard className="h-4 w-4 text-slate-400" /> {tr("Plan y suscripción", "Plan and subscription")}</button>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
            <span className="flex items-center gap-2.5 text-sm text-slate-700"><Languages className="h-4 w-4 text-slate-400" /> {tr("Idioma", "Language")}</span>
            <div role="group" aria-label={tr("Idioma", "Language")} className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs font-semibold">
              {(["es", "en"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  lang={option}
                  aria-pressed={locale === option}
                  onClick={() => setLocale(option)}
                  className={`rounded-md px-2.5 py-1 ${locale === option ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                >
                  {option === "es" ? "Español" : "English"}
                </button>
              ))}
            </div>
          </div>
          {onSignOut && (
            <div className="border-t border-slate-100 p-1.5">
              <button role="menuitem" onClick={() => { setOpen(false); onSignOut(); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" /> {tr("Cerrar sesión", "Log out")}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
