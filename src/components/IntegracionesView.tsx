import { useEffect, useState } from 'react';
import { useTr } from '../i18n/locale';
import { fetchGoogleConnection, type GoogleConnection } from '../lib/googleConnectionService';
import { Calendar, FileSpreadsheet, Mail, MessageSquare, Sparkles, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';

interface Props {
  hasGoogleToken: boolean;
  connectingGoogle: boolean;
  isTeam: boolean;
  onConnectGoogle: () => void;
  onNavigate: (tab: string) => void;
}

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
    <path fill="#EA4335" d="M12 5.04c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24.5 12 .5c-4.7 0-8.75 2.69-10.72 6.61l3.99 3.09C6.21 7.15 8.87 5.04 12 5.04z" />
    <path fill="#4285F4" d="M23.25 12c0-.78-.07-1.62-.23-2.39H12v4.52h6.38c-.28 1.47-1.11 2.7-2.35 3.53l3.65 2.83c2.13-1.97 3.57-4.87 3.57-8.49z" />
    <path fill="#FBBC05" d="M5.27 14.3c-.24-.72-.38-1.5-.38-2.3s.14-1.58.38-2.3L1.28 6.61C.46 8.23 0 10.06 0 12s.46 3.77 1.28 5.39l3.99-3.09z" />
    <path fill="#34A853" d="M12 23.5c3.24 0 5.96-1.07 7.94-2.91l-3.65-2.83c-1.04.7-2.38 1.11-4.29 1.11-3.13 0-5.79-2.11-6.74-5.2l-3.99 3.09C3.25 20.81 7.3 23.5 12 23.5z" />
  </svg>
);

function StatusPill({ on, labelOn, labelOff }: { on: boolean; labelOn?: string; labelOff?: string }) {
  const tr = useTr();
  labelOn = labelOn ?? tr('Conectado', 'Connected');
  labelOff = labelOff ?? tr('Sin conectar', 'Not connected');
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${on ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-500'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-emerald-500' : 'bg-slate-400'}`} /> {on ? labelOn : labelOff}
    </span>
  );
}

export default function IntegracionesView({ hasGoogleToken, connectingGoogle, isTeam, onConnectGoogle, onNavigate }: Props) {
  // La conexión guardada: `hasGoogleToken` sólo es cierto mientras dura el token
  // en memoria, así que al recargar la página la pantalla decía "sin conectar"
  // aunque la persona hubiera conectado hace un minuto.
  const tr = useTr();
  const [conexion, setConexion] = useState<GoogleConnection | null>(null);
  useEffect(() => { fetchGoogleConnection().then(setConexion).catch(() => setConexion(null)); }, [hasGoogleToken]);
  const conectadoAlgunaVez = !!conexion?.connected;
  const necesitaReconectar = conectadoAlgunaVez && !hasGoogleToken;

  return (
    <div className="mx-auto max-w-3xl space-y-6 text-slate-900">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{tr('Integraciones', 'Integrations')}</h1>
        <p className="text-sm text-slate-500">{tr('Conecta tus herramientas para que Ferova trabaje con lo que ya usas. Todo opcional: la app funciona sin conectar nada.', 'Connect your tools so Ferova works with what you already use. Everything is optional: the app works without connecting anything.')}</p>
      </header>

      {/* Google Workspace: no disponible. El login de Lovable Cloud le pide a
          Google sólo openid/email/profile (los permisos de Sheets, Drive,
          Calendar y Gmail se descartan antes de llegar a Google), así que el
          botón "Conectar" nunca podía dar acceso. Se muestra el estado real en
          vez de un botón que no hace nada. */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-200"><GoogleIcon /></div>
            <div>
              <h2 className="text-base font-semibold">Google Workspace</h2>
              <p className="text-xs text-slate-500">{tr('Calendar, Sheets, Drive y Gmail.', 'Calendar, Sheets, Drive and Gmail.')}</p>
            </div>
          </div>
          <StatusPill on={false} labelOff={tr('Próximamente', 'Coming soon')} />
        </div>
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <p>
            {tr('La conexión directa con tu cuenta de Google todavía no está disponible. Mientras tanto, tus datos de Google Sheets entran por ', 'Connecting directly to your Google account is not available yet. In the meantime, your Google Sheets data comes in through ')}
            <strong>{tr('Configuración → Migrar mis datos', 'Settings → Migrate my data')}</strong>
            {tr(' pegando el enlace de tu hoja.', ' by pasting your sheet link.')}
          </p>
          <button onClick={() => onNavigate('ajustes')} className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800">
            {tr('Ir a Migrar mis datos', 'Go to Migrate my data')} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Apollo: enriquecimiento */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 ring-1 ring-violet-200"><Sparkles className="h-5 w-5 text-violet-600" /></div>
            <div>
              <h2 className="text-base font-semibold">{tr('Apollo · Enriquecimiento de contactos', 'Apollo · Contact enrichment')}</h2>
              <p className="text-xs text-slate-500">{tr('Desde el CRM, genera un playbook de contacto (correo, LinkedIn, WhatsApp) para cada prospecto.', 'From the CRM, generate an outreach playbook (email, LinkedIn, WhatsApp) for each prospect.')}</p>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => onNavigate(isTeam ? 'ventas-crm' : 'clientes')} className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800">
            {tr('Ir al CRM', 'Go to CRM')} <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <span className="text-[11px] text-slate-400">{tr('Se activa desde el panel; si no aparece, escríbenos para habilitarlo.', 'It is turned on from the panel; if it does not show up, contact us to enable it.')}</span>
        </div>
      </section>

      {/* WhatsApp: para equipos/agencias */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 ring-1 ring-green-200"><MessageSquare className="h-5 w-5 text-green-600" /></div>
            <div>
              <h2 className="text-base font-semibold">{tr('WhatsApp · Bot de ventas', 'WhatsApp · Sales bot')}</h2>
              <p className="text-xs text-slate-500">{tr('Un asistente que responde a tus prospectos por WhatsApp con el conocimiento de tu negocio.', 'An assistant that answers your prospects on WhatsApp using your business knowledge.')}</p>
            </div>
          </div>
          <StatusPill on={false} labelOff={isTeam ? tr('Configurable', 'Configurable') : tr('Para equipos', 'For teams')} />
        </div>
        {isTeam ? (
          <button onClick={() => onNavigate('crm-bot')} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800">
            {tr('Configurar el bot de WhatsApp', 'Set up the WhatsApp bot')} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <p className="mt-4 text-[11px] text-slate-400">{tr('Disponible para cuentas de equipo/agencia. Escríbenos si te interesa activarlo.', 'Available for team/agency accounts. Contact us if you want to turn it on.')}</p>
        )}
      </section>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <div className="mt-0.5">{icon}</div>
      <div>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        <p className="text-[11px] leading-4 text-slate-500">{desc}</p>
      </div>
    </div>
  );
}
