import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useTr } from '../../i18n/locale';

// Oferta de fundador de Ferova One (misión 4 del plan de 30 días).
// El código vive en Whop (promo_XoiCH3HS1N7M): 25 % en cada pago mientras la
// suscripción siga activa, 20 usos, uno por cliente, solo clientes nuevos,
// planes Medio y Pro (mensual y anual). Whop lo vence el 31-ene-2027 a las
// 23:59 de Bogotá; aquí el bloque se oculta a la misma hora.
export const FOUNDER_CODE = 'FUNDADOR';
export const FOUNDER_DEADLINE = new Date('2027-02-01T04:59:00Z');

export function founderOfferActive(now: Date = new Date()): boolean {
  return now.getTime() < FOUNDER_DEADLINE.getTime();
}

export function FounderOffer() {
  const tr = useTr();
  const [copied, setCopied] = useState(false);
  if (!founderOfferActive()) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(FOUNDER_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* portapapeles no disponible: el código se ve en pantalla */ }
  };

  const points = [
    tr('25 % de descuento en cada pago mientras mantengas tu suscripción, en Medio o Pro, mensual o anual.', '25% off every payment for as long as you keep your subscription, on Medio or Pro, monthly or annual.'),
    tr('Configuración guiada: después de pagar te escribimos al correo de tu compra para dejar tu cuenta lista con tus datos.', 'Guided setup: after you pay, we email you at your purchase address to get your account set up with your data.'),
    tr('El plan Pro incluye 7 días de prueba. Cancelas cuando quieras, sin permanencia.', 'The Pro plan includes a 7-day trial. Cancel anytime, no lock-in.'),
  ];

  return (
    <section aria-labelledby="founder-offer-title" className="mx-auto max-w-3xl rounded-[var(--ferova-radius-card,1rem)] border border-amber-300 bg-amber-50 p-6 text-left">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">{tr('Oferta de fundador · 20 cupos', 'Founder offer · 20 spots')}</p>
      <h2 id="founder-offer-title" className="mt-1 font-display text-xl font-semibold text-[#1f1b16] sm:text-2xl">
        {tr('Para los primeros 20 clientes: 25 % menos, para siempre', 'For the first 20 customers: 25% off, for good')}
      </h2>
      <ul className="mt-4 space-y-2 text-sm text-[#3d3830]">
        {points.map((p) => (
          <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-none text-amber-700" aria-hidden="true" />{p}</li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="text-sm text-[#57524a]">{tr('Escribe este código al pagar:', 'Enter this code at checkout:')}</span>
        <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-full border border-amber-400 bg-white px-4 py-1.5 font-mono text-sm font-semibold text-[#1f1b16] hover:bg-amber-100">
          {FOUNDER_CODE}
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">{tr('Copiar código', 'Copy code')}</span>
        </button>
        <span role="status" className="text-xs text-emerald-700">{copied ? tr('Copiado', 'Copied') : ''}</span>
      </div>
      <p className="mt-3 text-xs text-[#6b655b]">
        {tr('Válido hasta el 31 de enero de 2027 o hasta agotar los 20 cupos, lo que pase primero. Solo para cuentas nuevas, un uso por persona. Precios antes de impuestos.', 'Valid until January 31, 2027 or until the 20 spots are gone, whichever comes first. New accounts only, one use per person. Prices before taxes.')}
      </p>
    </section>
  );
}
