import { useEffect, useState } from 'react';
import { useFiscalProfile } from '../hooks/useFiscalProfile';
import { supabase } from '../lib/supabase';
import { useTr } from '../i18n/locale';

export default function FiscalProfileSection({ userId: userIdProp }: { userId?: string } = {}) {
  const tr = useTr();
  const [userId, setUserId] = useState<string | undefined>(userIdProp);
  useEffect(() => {
    if (userIdProp) return;
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id));
  }, [userIdProp]);
  const { profile, save, loading } = useFiscalProfile(userId);
  if (loading || !profile) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="font-semibold text-slate-900">{tr('Perfil fiscal', 'Tax profile')}</h3>
      <p className="text-xs text-slate-500 mb-3">{tr('Determina qué reglas fiscales aplican a tus cálculos. Por ahora solo Colombia tiene reglas cargadas; otros países quedan disponibles para configuración futura.', 'Determines which tax rules apply to your calculations. For now only Colombia has rules loaded; other countries will be available for setup in the future.')}</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-500">{tr('País', 'Country')}</span>
          <select className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" value={profile.country} onChange={(e) => save({ country: e.target.value })}>
            <option value="CO">{tr('Colombia', 'Colombia')}</option>
            <option value="MX">{tr('México (próximamente)', 'Mexico (coming soon)')}</option>
            <option value="AR">{tr('Argentina (próximamente)', 'Argentina (coming soon)')}</option>
            <option value="ES">{tr('España (próximamente)', 'Spain (coming soon)')}</option>
            <option value="US">{tr('Estados Unidos (próximamente)', 'United States (coming soon)')}</option>
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-500">{tr('Tipo de persona', 'Person type')}</span>
          <select className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" value={profile.person_type} onChange={(e) => save({ person_type: e.target.value as any })}>
            <option value="natural">{tr('Persona natural', 'Individual')}</option>
            <option value="juridica">{tr('Persona jurídica', 'Legal entity')}</option>
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-500">{tr('Régimen', 'Tax regime')}</span>
          <select className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" value={profile.regime} onChange={(e) => save({ regime: e.target.value as any })}>
            <option value="simple">{tr('Régimen simple', 'Simple regime (régimen simple)')}</option>
            <option value="ordinario">{tr('Régimen ordinario', 'Ordinary regime (régimen ordinario)')}</option>
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-500">{tr('Moneda base', 'Base currency')}</span>
          <select className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" value={profile.currency_base} onChange={(e) => save({ currency_base: e.target.value })}>
            <option>COP</option><option>USD</option><option>MXN</option><option>ARS</option><option>EUR</option>
          </select>
        </label>
      </div>
    </div>
  );
}
