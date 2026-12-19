import React from 'react';
import { useTr } from '../../i18n/locale';

export function Shimmer({ children }: React.PropsWithChildren) {
  const tr = useTr();
  return <span className="animate-pulse text-sm text-slate-500">{children ?? tr('Pensando...', 'Thinking...')}</span>;
}