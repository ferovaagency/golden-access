import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackEvent } from './analytics';
import { localizePath, useLocale } from '../i18n/locale';

/** Dispara page_view en cada cambio de ruta -- montar una sola vez, dentro del Router. */
export function usePageView() {
  const location = useLocation();
  const locale = useLocale();
  useEffect(() => {
    trackEvent('page_view', { path: localizePath(location.pathname, locale) });
  }, [location.pathname, locale]);
}
