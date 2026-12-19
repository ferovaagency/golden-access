import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { useChat } from '@ai-sdk/react';
import { requestUpgrade } from '../lib/planGate';
import { minimumPlanFor } from '../lib/planService';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { Sparkles, PanelRightClose, PanelRightOpen, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { db } from '../lib/db';
import { trackActivationOnce } from '../lib/analytics';
import type { FinancialMetrics } from '../lib/calculations';
import { getSupabaseFunctionUrl, SUPABASE_PUBLISHABLE_KEY } from '../integrations/supabase/client';
import { Conversation, ConversationContent, ConversationScrollButton } from './ai-elements/conversation';
import { Message, MessageContent, MessageResponse } from './ai-elements/message';
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from './ai-elements/prompt-input';
import { Shimmer } from './ai-elements/shimmer';
import { AiDisclosure } from './AiDisclosure';
import { useTr } from '../i18n/locale';

interface Props {
  user: User;
  collapsed: boolean;
  onToggle: () => void;
  width: number;
  onResize: (w: number) => void;
  currentArea?: string;
  metrics?: FinancialMetrics | null;
}

function getText(message: UIMessage): string {
  return (message.parts || []).map((p: any) => p.type === 'text' ? p.text : '').join('');
}

interface AssistantMessageRow {
  id: string;
  role: string;
  parts: unknown;
  content: string | null;
  created_at: string;
}

export default function AISidebar({ user, collapsed, onToggle, width, onResize, currentArea, metrics }: Props) {
  const tr = useTr();
  // Ref para que el transporte (memoizado) use siempre el idioma actual sin recrearse.
  const trRef = useRef(tr);
  trRef.current = tr;
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const dragRef = useRef<{ startX: number; startW: number } | null>(null);
  // El asistente recibe las MISMAS métricas que calcula el dashboard (no una
  // tabla incompleta). Un ref para que el fetch siempre tome las más recientes.
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await db<AssistantMessageRow>('business_assistant_messages')
        .select('id, role, parts, content, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(80);
      if (cancelled) return;
      const mapped = (data ?? []).reverse().map((m) => ({
        id: m.id,
        role: m.role,
        parts: Array.isArray(m.parts) && m.parts.length ? m.parts : [{ type: 'text', text: m.content || '' }],
      })) as UIMessage[];
      setInitialMessages(mapped);
      setLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [user.id]);

  const transport = useMemo(() => new DefaultChatTransport({
    api: getSupabaseFunctionUrl('business-assistant-chat'),
    fetch: async (input, init) => {
      const t = trRef.current;
      const attempt = async () => {
        const { data } = await supabase.auth.getSession();
        const headers = new Headers(init?.headers);
        // Direct streaming requests do not use the Supabase client's global fetch,
        // so the publishable key must be attached explicitly for the Functions gateway.
        headers.set('apikey', SUPABASE_PUBLISHABLE_KEY);
        if (data.session?.access_token) headers.set('Authorization', `Bearer ${data.session.access_token}`);
        if (currentArea) headers.set('X-Ferova-Context-Area', currentArea);
        const m = metricsRef.current;
        if (m) headers.set('X-Ferova-Metrics', JSON.stringify({
          ingresos: Math.round(m.totalVentas),
          costos_directos: Math.round(m.costosVariables),
          utilidad_bruta: Math.round(m.utilidadBruta),
          gastos_operativos: Math.round(m.gastosOperativos),
          utilidad_operacional: Math.round(m.utilidadOperacional),
          utilidad_operacional_real: Math.round(m.utilidadOperacionalReal),
          sueldo_propuesto: Math.round(m.salarioPropuesto),
          utilidad_antes_impuestos: Math.round(m.utilidadAntesImpuestos),
          impuesto_renta_estimado: Math.round(m.impuestoRentaEstimado),
          utilidad_neta: Math.round(m.utilidadNeta),
          punto_equilibrio_ventas: Math.round(m.puntoEquilibrioVentas),
          egresos_reales_pagados: Math.round(m.totalEgresosReales),
        }));
        return fetch(input, { ...init, headers });
      };
      let response: Response;
      try {
        response = await attempt();
      } catch {
        throw new Error(t('El asistente no está disponible temporalmente. Revisa tu conexión; las demás funciones siguen operando.', 'The assistant is temporarily unavailable. Check your connection; the rest of the app keeps working.'));
      }
      if (response.status === 401) {
        // The access token can expire or get rotated (e.g. another tab refreshing
        // the session) right before this request goes out. Force a refresh and
        // retry once before surfacing an error.
        const { error: refreshError } = await supabase.auth.refreshSession();
        if (!refreshError) {
          try {
            response = await attempt();
          } catch {
            throw new Error(t('El asistente no está disponible temporalmente. Revisa tu conexión; las demás funciones siguen operando.', 'The assistant is temporarily unavailable. Check your connection; the rest of the app keeps working.'));
          }
        }
      }
      if (response.status === 402) {
        // Tope del plan: el modal de upgrade se abre solo y el chat muestra el motivo.
        let detalle = t('Alcanzaste el tope de consultas al asistente de tu plan.', 'You reached your plan\'s limit of assistant queries.');
        try { const body = await response.json(); if (body?.message) detalle = body.message; } catch { /* sin cuerpo */ }
        requestUpgrade({ motivo: detalle, planSugerido: minimumPlanFor({ limit: 'consultas_ia_mes' }), limit: 'consultas_ia_mes' });
        throw new Error(detalle);
      }
      if (!response.ok) {
        const status = response.status;
        // Never surface raw provider errors ("LOVABLE_API_KEY missing", "Failed to fetch").
        // Map HTTP status to a functional Spanish message.
        const friendly =
          status === 401 || status === 403
            ? t('Tu sesión expiró. Recarga la página para volver a iniciar sesión.', 'Your session expired. Reload the page to sign in again.')
            : status === 404
              ? t('El asistente no está disponible temporalmente. Las demás funciones siguen operando.', 'The assistant is temporarily unavailable. The rest of the app keeps working.')
              : status === 429
                ? t('El asistente recibió muchas consultas seguidas. Intenta de nuevo en un minuto.', 'The assistant received too many requests in a row. Try again in a minute.')
                : status >= 500
                  ? t('El asistente no está disponible temporalmente. Las demás funciones siguen operando.', 'The assistant is temporarily unavailable. The rest of the app keeps working.')
                  : t('El asistente no pudo responder ahora. Intenta reformular tu pregunta.', 'The assistant could not answer right now. Try rephrasing your question.');
        throw new Error(friendly);
      }
      return response;
    },
  }), [currentArea]);

  const { messages, setMessages, sendMessage, status, stop, error } = useChat({
    id: `business-assistant-${user.id}`,
    transport,
  });

  useEffect(() => { if (loaded) setMessages(initialMessages); }, [loaded, initialMessages, setMessages]);
  useEffect(() => { if (!collapsed) setTimeout(() => textareaRef.current?.focus(), 80); }, [collapsed, status]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || status === 'submitted' || status === 'streaming') return;
    setInput('');
    // Momento de valor: la primera consulta real al asistente (el diferenciador).
    trackActivationOnce('primer_uso_asistente');
    await sendMessage({ text });
    textareaRef.current?.focus();
  };

  const clearHistory = async () => {
    const { error: deleteError } = await db('business_assistant_messages')
      .delete()
      .eq('user_id', user.id);
    if (deleteError) return;
    setMessages([]);
    setInitialMessages([]);
  };

  const onDragStart = (e: React.MouseEvent) => {
    dragRef.current = { startX: e.clientX, startW: width };
    const move = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const delta = dragRef.current.startX - ev.clientX;
      onResize(Math.min(440, Math.max(300, dragRef.current.startW + delta)));
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  // Colapsado no renderiza nada: el asistente se reabre desde el botón
  // "Asistente" del header (TopBar). Antes había un rail con dos controles a
  // la derecha (uno abría el asistente, el otro era decorativo y no hacía nada).
  if (collapsed) return null;

  return (
    <aside className="fixed inset-y-2 right-2 z-40 flex w-[min(340px,calc(100vw-1rem))] flex-col rounded-2xl border border-[var(--line)] bg-white shadow-2xl lg:sticky lg:top-24 lg:inset-auto lg:h-[calc(100vh-7rem)] lg:max-h-[820px] lg:w-auto lg:shrink-0 lg:self-start lg:rounded-2xl lg:shadow-sm" style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? width : undefined }}>
      <div
        onMouseDown={onDragStart}
        className="absolute left-0 top-0 hidden h-full w-1 cursor-col-resize hover:bg-blue-200/60 lg:block"
        title={tr('Arrastra para redimensionar', 'Drag to resize')}
      />
      <header className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-700">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 font-display">{tr('Asistente Ferova', 'Ferova assistant')}</h2>
            <p className="text-[11px] text-slate-500">{currentArea ? `${tr('Contexto', 'Context')}: ${currentArea}` : tr('Contexto de tu negocio', 'Your business context')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={clearHistory} className="grid h-8 w-8 place-items-center rounded-xl text-slate-500 hover:bg-slate-100" title={tr('Borrar conversación', 'Clear conversation')} aria-label={tr('Borrar conversación', 'Clear conversation')}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={onToggle} className="grid h-8 w-8 place-items-center rounded-xl text-slate-500 hover:bg-slate-100" title={tr('Colapsar', 'Collapse')} aria-label={tr('Colapsar asistente', 'Collapse assistant')}>
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col px-3">
        <div className="pt-3"><AiDisclosure variant="banner" /></div>
        <Conversation>
          <ConversationContent>
            {!loaded && <Shimmer>{tr('Cargando historial…', 'Loading history…')}</Shimmer>}
            {loaded && messages.length === 0 && (
              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                {tr('Preguntame por rentabilidad, pipeline, reseñas, clientes, gastos o el siguiente paso del negocio.', 'Ask me about profitability, pipeline, reviews, clients, expenses or the next step for your business.')}
              </div>
            )}
            {messages.map((m) => (
              <Message key={m.id} from={m.role}>
                <MessageContent from={m.role}>
                  <MessageResponse>{getText(m)}</MessageResponse>
                  {m.role === 'assistant' && <AiDisclosure />}
                </MessageContent>
              </Message>
            ))}
            {status === 'submitted' && <Shimmer>{tr('Pensando con datos del negocio…', 'Thinking with your business data…')}</Shimmer>}
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error.message}</p>}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div className="pb-3">
          <PromptInput onSubmit={submit}>
            <PromptInputTextarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tr('Pregúntame sobre tu negocio…', 'Ask me about your business…')}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e as any); }}
            />
            <PromptInputFooter className="justify-between">
              <span className="text-[10px] text-slate-400">{tr('Asistente de IA: responde con tus datos reales y puede equivocarse. Verifica antes de decidir.', 'AI assistant: answers with your real data and can make mistakes. Double-check before deciding.')}</span>
              <PromptInputSubmit status={status} disabled={!input.trim()} onStop={stop} />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </aside>
  );
}
