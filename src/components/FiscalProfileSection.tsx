import { useEffect, useState } from 'react';
import { useFiscalProfile } from '../hooks/useFiscalProfile';
import { supabase } from '../lib/supabase';
import { useTr } from '../i18n/locale';
import { PAISES_FISCALES, paisFiscal } from '../lib/parametrosPaises';

interface FiscalProfileSectionProps {
  userId?: string;
  /** País del perfil al cargarlo (para mostrar los parámetros de ese país). */
  onCountryLoaded?: (codigo: string) => void;
  /** Se llama después de guardar un país nuevo, para cargar sus parámetros legales. */
  onCountryChange?: (codigo: string) => Promise<void> | void;
}

export default function FiscalProfileSection({ userId: userIdProp, onCountryLoaded, onCountryChange }: FiscalProfileSectionProps = {}) {
  const tr = useTr();
  const [userId, setUserId] = useState<string | undefined>(userIdProp);
  useEffect(() => {
    if (userIdProp) return;
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id));
  }, [userIdProp]);
  const { profile, save, loading } = useFiscalProfile(userId);
  const loadedCountry = profile?.country;
  useEffect(() => {
    if (loadedCountry) onCountryLoaded?.(paisFiscal(loadedCountry).codigo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedCountry]);
  if (loading || !profile) return null;
  const changeCountry = async (codigo: string) => {
    const pais = paisFiscal(codigo);
    // La moneda base sigue al país; "Otro país" conserva la que había.
    await save({ country: codigo, currency_base: pais.moneda || profile.currency_base });
    await onCountryChange?.(codigo);
  };
  const monedas = Array.from(new Set([...PAISES_FISCALES.map((p) => p.moneda).filter(Boolean), profile.currency_base]));
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="font-semibold text-slate-900">{tr('Perfil fiscal', 'Tax profile')}</h3>
      <p className="text-xs text-slate-500 mb-3">{tr('Determina qué reglas fiscales aplican a tus cálculos. Al cambiar de país cargamos los valores legales de ese país (salario mínimo, unidad tributaria, IVA y retenciones), nunca los de Colombia. Fuera de Colombia debes verificarlos, y los que no tenemos quedan en 0.', 'Determines which tax rules apply to your calculations. When you change country we load that country\'s legal values (minimum wage, tax unit, VAT and withholding), never Colombia\'s. Outside Colombia you must verify them, and the ones we don\'t have are set to 0.')}</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-500">{tr('País', 'Country')}</span>
          <select className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" value={paisFiscal(profile.country).codigo} onChange={(e) => changeCountry(e.target.value)}>
            {PAISES_FISCALES.map((p) => (
              <option key={p.codigo} value={p.codigo}>{tr(...p.nombre)}</option>
            ))}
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
            {monedas.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}
