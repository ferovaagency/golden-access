import React, { useState } from 'react';
import { Loader2, Sparkles, WandSparkles } from 'lucide-react';
import { googleSignIn, microsoftSignIn, emailSignIn, emailSignUp, magicLinkSignIn } from '../lib/supabase';
import { trackEvent } from '../lib/analytics';
import { getPlanCatalog } from '../lib/planService';
import { planIntentPath, type PlanIntent } from '../lib/planIntent';
import { useTr } from '../i18n/locale';

// Pantalla de acceso. Tres caminos: Google, correo + contraseña y enlace
// mágico (sin contraseña). Si la persona llegó desde la landing con un plan
// elegido (`intent`), se le muestra el plan y, al entrar, se abre el modal de
// planes con ese plan para pagarlo con Whop (App.tsx).

type Mode = 'signin' | 'signup' | 'magic';

export default function AuthScreen({ intent = null }: { intent?: PlanIntent | null }) {
  const tr = useTr();
  const [mode, setMode] = useState<Mode>(intent ? 'magic' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const planElegido = intent ? getPlanCatalog().find((p) => p.id === intent.plan) ?? null : null;
  // El link del correo vuelve a /app con el plan, por si se abre en otra pestaña.
  const returnPath = intent ? planIntentPath(intent) : '/app';

  const handleGoogle = async () => {
    setError(null);
    // Google redirige la pagina de inmediato -- no hay forma de distinguir
    // signup vs login en este click (recien se sabe al volver, comparando
    // user.created_at). Se cuenta como login_click; signup_complete real
    // solo se rastrea hoy para el flujo de email.
    trackEvent('login_click', { method: 'google' });
    try {
      await googleSignIn();
    } catch (e: any) {
      setError(e.message || tr('Error al autenticar con Google.', 'Error signing in with Google.'));
    }
  };

  const handleMicrosoft = async () => {
    setError(null);
    trackEvent('login_click', { method: 'microsoft' });
    try {
      await microsoftSignIn();
    } catch (e: any) {
      setError(e.message || tr('Error al autenticar con Microsoft.', 'Error signing in with Microsoft.'));
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'magic') {
        trackEvent('login_click', { method: 'magic_link', plan: intent?.plan });
        await magicLinkSignIn(email, returnPath);
        setInfo(tr(`Te enviamos un enlace a ${email}. Ábrelo y entras sin contraseña.`, `We sent a link to ${email}. Open it and you're in, no password needed.`));
      } else if (mode === 'signin') {
        trackEvent('login_click', { method: 'email' });
        await emailSignIn(email, password);
      } else {
        trackEvent('signup_start', { method: 'email' });
        await emailSignUp(email, password, returnPath);
        trackEvent('signup_complete', { method: 'email' });
        setInfo(tr('Revisa tu correo para confirmar tu cuenta antes de iniciar sesión.', 'Check your email to confirm your account before signing in.'));
      }
    } catch (e: any) {
      setError(e.message || tr('No se pudo procesar la solicitud.', 'We could not process the request.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--fv-canvas)] p-4 font-sans text-[var(--fv-ink)] sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,.12),transparent_70%)]" />
      <div className="relative w-full max-w-md space-y-6 rounded-[var(--fv-radius-xl)] border border-[var(--fv-line)] bg-[var(--fv-surface)] p-6 shadow-[var(--fv-shadow-lg)] sm:p-8">
        <div className="absolute inset-x-0 top-0 h-1 rounded-t-[var(--fv-radius-xl)] bg-[var(--fv-brand)]" />

        <div className="space-y-2.5 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-[var(--ferova-brand)] font-display text-lg font-bold text-white shadow-sm">F</span>
          <h1 className="text-balance text-2xl font-bold font-display tracking-tight text-[var(--fv-ink)]">
            Ferova One
          </h1>
          <p className="text-sm text-slate-500">
            {tr('Finanzas, Growth CRM y asistente IA para operar con claridad', 'Finance, Growth CRM and an AI assistant to run your business with clarity')}
          </p>
          {planElegido && (
            <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" /> {tr('Plan', 'Plan')} {planElegido.nombre} · {intent?.periodo === 'anual' ? tr('anual', 'yearly') : tr('mensual', 'monthly')} · {tr('empiezas gratis y lo activas al entrar', 'you start free and activate it when you sign in')}
            </p>
          )}
        </div>

        <button
          onClick={handleGoogle}
          className="flex w-full items-center justify-center gap-3 rounded-[var(--fv-radius-md)] border border-[var(--fv-line)] bg-[var(--fv-surface)] py-3 font-sans font-semibold text-[var(--fv-ink)] shadow-sm transition-colors hover:border-blue-200 hover:bg-[var(--fv-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)] focus-visible:ring-offset-2"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M12 5.04c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24.5 12 .5c-4.7 0-8.75 2.69-10.72 6.61l3.99 3.09C6.21 7.15 8.87 5.04 12 5.04z" />
            <path fill="#4285F4" d="M23.25 12c0-.78-.07-1.62-.23-2.39H12v4.52h6.38c-.28 1.47-1.11 2.7-2.35 3.53l3.65 2.83c2.13-1.97 3.57-4.87 3.57-8.49z" />
            <path fill="#FBBC05" d="M5.27 14.3c-.24-.72-.38-1.5-.38-2.3s.14-1.58.38-2.3L1.28 6.61C.46 8.23 0 10.06 0 12s.46 3.77 1.28 5.39l3.99-3.09z" />
            <path fill="#34A853" d="M12 23.5c3.24 0 5.96-1.07 7.94-2.91l-3.65-2.83c-1.04.7-2.38 1.11-4.29 1.11-3.13 0-5.79-2.11-6.74-5.2l-3.99 3.09C3.25 20.81 7.3 23.5 12 23.5z" />
          </svg>
          <span>{tr('Continuar con Google', 'Continue with Google')}</span>
        </button>

        <button
          onClick={handleMicrosoft}
          className="flex w-full items-center justify-center gap-3 rounded-[var(--fv-radius-md)] border border-[var(--fv-line)] bg-[var(--fv-surface)] py-3 font-sans font-semibold text-[var(--fv-ink)] shadow-sm transition-colors hover:border-blue-200 hover:bg-[var(--fv-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)] focus-visible:ring-offset-2"
        >
          <svg className="w-4 h-4" viewBox="0 0 23 23">
            <path fill="#f35325" d="M1 1h10v10H1z" />
            <path fill="#81bc06" d="M12 1h10v10H12z" />
            <path fill="#05a6f0" d="M1 12h10v10H1z" />
            <path fill="#ffba08" d="M12 12h10v10H12z" />
          </svg>
          <span>{tr('Continuar con Microsoft', 'Continue with Microsoft')}</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <div className="flex-1 h-px bg-slate-200" />{tr('o', 'or')}<div className="flex-1 h-px bg-slate-200" />
        </div>

        <form onSubmit={handleEmail} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="text-xs font-semibold text-[var(--fv-ink-2)]">{tr('Correo de trabajo', 'Work email')}</label>
            <input
            id="auth-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            spellCheck={false}
            placeholder={tr('correo@empresa.com', 'email@company.com')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-[var(--fv-radius-md)] border border-[var(--fv-line)] bg-[var(--fv-surface)] px-3 py-3 text-sm text-[var(--fv-ink)] placeholder:text-[var(--fv-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)] focus-visible:ring-offset-1"
          />
          </div>
          {mode !== 'magic' && <div className="space-y-1.5">
            <label htmlFor="auth-password" className="text-xs font-semibold text-[var(--fv-ink-2)]">{tr('Contraseña', 'Password')}</label>
            <input
            id="auth-password"
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            placeholder={tr('Contraseña', 'Password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-[var(--fv-radius-md)] border border-[var(--fv-line)] bg-[var(--fv-surface)] px-3 py-3 text-sm text-[var(--fv-ink)] placeholder:text-[var(--fv-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)] focus-visible:ring-offset-1"
          />
          </div>}

          {error && (
            <p role="alert" className="rounded-[var(--fv-radius-xs)] border border-red-200 bg-[var(--fv-danger-soft)] p-2.5 text-xs text-[var(--fv-danger)]">
              {error}
            </p>
          )}
          {info && (
            <p role="status" aria-live="polite" className="rounded-[var(--fv-radius-xs)] border border-emerald-200 bg-[var(--fv-success-soft)] p-2.5 text-xs text-[var(--fv-success)]">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-[var(--fv-radius-md)] bg-[var(--fv-brand)] py-3 font-semibold text-white transition-colors hover:bg-[var(--fv-brand-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === 'magic' ? <WandSparkles className="w-4 h-4" /> : null}
            {mode === 'magic' ? tr('Enviarme un enlace de acceso', 'Email me a sign-in link') : mode === 'signin' ? tr('Iniciar sesión', 'Sign in') : planElegido ? tr(`Crear cuenta y probar ${planElegido.nombre}`, `Create account and try ${planElegido.nombre}`) : tr('Crear cuenta', 'Create account')}
          </button>
          {mode === 'magic' && <p className="text-center text-[11px] text-slate-400">{tr('Sin contraseña: te llega un enlace de un solo uso. Si no tienes cuenta, se crea sola.', 'No password: you get a one-time link. If you don\'t have an account, one is created for you.')}</p>}
        </form>

        <div className="flex flex-col items-center gap-1">
          {mode !== 'magic' && (
            <button type="button" onClick={() => { setMode('magic'); setError(null); setInfo(null); }} className="w-full rounded-[var(--fv-radius-xs)] py-1 text-sm text-[var(--fv-muted)] transition-colors hover:text-[var(--fv-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)]">
              {tr('Entrar con un enlace por correo (sin contraseña)', 'Sign in with an email link (no password)')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
              setInfo(null);
            }}
            className="w-full rounded-[var(--fv-radius-xs)] py-1 text-sm text-[var(--fv-muted)] transition-colors hover:text-[var(--fv-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fv-brand)]"
          >
            {mode === 'signin'
              ? tr('¿No tienes cuenta? Regístrate con contraseña', "Don't have an account? Sign up with a password")
              : mode === 'signup' ? tr('¿Ya tienes cuenta? Inicia sesión', 'Already have an account? Sign in') : tr('Prefiero usar contraseña', 'I prefer to use a password')}
          </button>
        </div>

        <p className="text-xs text-slate-400 text-center pt-2 leading-relaxed">
          {tr('Al usar Ferova One puedes consultar la', 'By using Ferova One you can review the')} <a href="/privacidad" target="_blank" rel="noreferrer" className="underline hover:text-blue-700">{tr('Política de Tratamiento de Datos', 'Data Processing Policy')}</a> {tr('y los', 'and the')} <a href="/terminos" target="_blank" rel="noreferrer" className="underline hover:text-blue-700">{tr('Términos y Condiciones', 'Terms and Conditions')}</a>.<br />
          Mafe © 2026 · Bogotá D.C., Colombia
        </p>
      </div>
    </main>
  );
}
