import { useEffect, useState } from 'react';
import { getFiscalProfile, upsertFiscalProfile, type FiscalProfile } from '../lib/fiscalProfileService';

export function useFiscalProfile(userId: string | undefined) {
  const [profile, setProfile] = useState<FiscalProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Otra parte de la app (Configuración → Perfil fiscal) puede cambiar el país:
  // todas las copias del perfil se vuelven a leer para que los cálculos lo usen.
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const onChanged = () => setVersion((v) => v + 1);
    window.addEventListener('ferova:fiscal-profile-changed', onChanged);
    return () => window.removeEventListener('ferova:fiscal-profile-changed', onChanged);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    getFiscalProfile(userId)
      .then((p) => { if (!cancelled) setProfile(p); })
      .catch((e) => { if (!cancelled) setError(String(e?.message || e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [userId, version]);

  const save = async (patch: Partial<FiscalProfile>) => {
    if (!userId) return;
    const next = await upsertFiscalProfile(userId, { ...(profile || {}), ...patch });
    setProfile(next);
    window.dispatchEvent(new Event('ferova:fiscal-profile-changed'));
  };

  return { profile, loading, error, save };
}
