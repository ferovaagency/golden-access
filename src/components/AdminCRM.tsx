import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import { Loader2, LogOut, Ban, Plus, ExternalLink, Trash2, Send, Bot, CalendarPlus, XCircle, Sparkles, Download, MessageSquare, Zap, Search, Star, RefreshCw, CheckCircle2, Link2, Bell } from 'lucide-react';
import { getAccessToken, linkGoogleIdentity, logout, saveGoogleLinkReturnTab, GOOGLE_SCOPES_BASE, GOOGLE_SCOPE_GMAIL } from '../lib/supabase';
import { copyText } from '../lib/clipboard';
import { PIPELINE_STAGES } from './crm/constants';
import { PlaybookCard } from './crm/PlaybookCard';
import AdminFeedbackPanel from './AdminFeedbackPanel';
import AdminFeatures from './AdminFeatures';
import AdminDeepAnalytics from './AdminDeepAnalytics';
import {
  isTeamMember,
  listOportunidades,
  upsertOportunidad,
  deleteOportunidad,
  listCitas,
  listContenidoPotencial,
  upsertContenidoPotencial,
  getBotConfig,
  saveBotConfig,
  listKnowledge,
  addKnowledge,
  deleteKnowledge,
  assistWhatsappBot,
  sendWhatsapp,
  bookCita,
  cancelCita,
  syncBookingLinkCitas,
  previewBookingLinkCitas,
  BookingCandidate,
  analyzeContenido,
  listServiciosCatalogo,
  fetchSubredditPosts,
  searchRedditByKeywords,
  searchLinkedInByKeywords,
  enrichOportunidadApollo,
  importApolloList,
  ApolloImportResult,
  scanSortlistLeads,
  ServicioCatalogo,
  EstadoOportunidad,
  Oportunidad,
  CitaDiagnostico,
  ContenidoPotencial,
  BotConfig,
  KnowledgeItem,
  RedditPost,
  LinkedInSearchResult,
  listResenas,
  scanResenas,
  markResenaRespondida,
  confirmarResena,
  confirmarOportunidad,
  Resena,
  listReviewSources,
  upsertReviewSource,
  deleteReviewSource,
  ReviewSource,
  getWhatsappInstance,
  connectWhatsappInstance,
  WhatsappInstance,
  getMyNotificationPhone,
  setMyNotificationPhone,
  listAcquisitionChannels,
  createAcquisitionChannel,
  updateAcquisitionChannel,
  AcquisitionChannel,
} from '../lib/crmService';
import {
  AdminCustomer,
  FeedbackItem,
  getMyTeamRole,
  listCustomers,
  setCustomerPlan,
  revokeCustomerAccess,
  deleteCustomer,
  grantCourtesyAccess,
  listFeedback,
  updateFeedbackStatus,
} from '../lib/adminService';
import type { PlanId } from '../lib/planService';
import { useToast, errMsg } from './ui/toast';
import { useTr, useLocale } from '../i18n/locale';
import { intlLocale } from '../i18n/appLocale';
import { getBusinessProfile, upsertBusinessProfile } from '../lib/businessProfileService';
import { crearClienteYVentaDesdeOportunidad } from '../lib/financeService';

export type CRMTab = 'pipeline' | 'citas' | 'contenido' | 'bot' | 'resenas' | 'clientes' | 'feedback' | 'analitica' | 'funciones';

// Etiquetas visibles de valores guardados en la base (el valor almacenado no cambia).
const ESTADO_OPORTUNIDAD_LABEL: Record<EstadoOportunidad, [string, string]> = {
  nuevo: ['nuevo', 'New'],
  contactado: ['contactado', 'Contacted'],
  calificando: ['calificando', 'Qualifying'],
  propuesta_enviada: ['propuesta_enviada', 'Proposal sent'],
  negociacion: ['negociacion', 'Negotiation'],
  ganado: ['ganado', 'Won'],
  perdido: ['perdido', 'Lost'],
};
const ESTADO_CITA_LABEL: Record<string, [string, string]> = {
  agendada: ['agendada', 'Scheduled'],
  confirmada: ['confirmada', 'Confirmed'],
  completada: ['completada', 'Completed'],
  cancelada: ['cancelada', 'Canceled'],
  no_asistio: ['no_asistio', 'No-show'],
};
const FEEDBACK_TIPO_LABEL: Record<string, [string, string]> = {
  bug: ['bug', 'Bug'],
  sugerencia: ['sugerencia', 'Suggestion'],
  otro: ['otro', 'Other'],
};
const FEEDBACK_ESTADO_LABEL: Record<string, [string, string]> = {
  nuevo: ['nuevo', 'new'],
  revisado: ['revisado', 'reviewed'],
  resuelto: ['resuelto', 'resolved'],
};
// Textos de estado de comentarios que devuelve el servidor (en español).
const COMMENT_STATUS_LABEL: Record<string, string> = {
  'Comentarios cerrados': 'Comments closed',
  'Publicación archivada': 'Post archived',
  'Publicación eliminada': 'Post deleted',
  'Comentarios habilitados (verificado)': 'Comments enabled (verified)',
  'No fue posible verificar los comentarios en tiempo real': 'Could not verify comments in real time',
};

interface Props {
  user: User;
  embedded?: boolean;
  tab?: CRMTab;
  onTabChange?: (t: CRMTab) => void;
}

export default function AdminCRM({ user, embedded = false, tab: controlledTab, onTabChange }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const { success: toastOk, error: toastErr, confirm: askConfirm } = useToast();
  const apolloError = (error: unknown) => {
    const message = errMsg(error);
    if (/invalid api key|401|403/i.test(message)) return tr('La clave de Apollo no es válida. Un administrador debe actualizar APOLLO_API_KEY en los secretos del proyecto.', 'The Apollo key is not valid. An administrator must update APOLLO_API_KEY in the project secrets.');
    if (/not enough credits|payment_required|402/i.test(message)) return tr('Apollo no tiene créditos disponibles. Recarga créditos o mejora el plan de Apollo antes de enriquecer prospectos.', 'Apollo has no credits left. Add credits or upgrade your Apollo plan before enriching prospects.');
    return message;
  };
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [internalTab, setInternalTab] = useState<CRMTab>('clientes');
  const tab: CRMTab = controlledTab ?? internalTab;
  const setTab = (t: CRMTab) => { if (onTabChange) onTabChange(t); else setInternalTab(t); };
  const [oportunidades, setOportunidades] = useState<Oportunidad[]>([]);
  const [citas, setCitas] = useState<CitaDiagnostico[]>([]);
  const [contenido, setContenido] = useState<ContenidoPotencial[]>([]);
  const [botConfig, setBotConfig] = useState<BotConfig | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [reviewSources, setReviewSources] = useState<ReviewSource[]>([]);
  const [scanningResenas, setScanningResenas] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [sourcePlatform, setSourcePlatform] = useState('google');
  const [sourceName, setSourceName] = useState('Google Business Profile');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [savingSource, setSavingSource] = useState(false);

  const [nombreContacto, setNombreContacto] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [canalOrigen, setCanalOrigen] = useState('linkedin');
  const [fuenteUrl, setFuenteUrl] = useState('');
  const [telefono, setTelefono] = useState('');
  const [nuevoEmail, setNuevoEmail] = useState('');
  const [nuevoSitioWeb, setNuevoSitioWeb] = useState('');
  const [pipelineView, setPipelineView] = useState<'lista' | 'kanban' | 'origen'>('lista');
  const [nuevaServicioId, setNuevaServicioId] = useState('');
  const [nuevaValorEstimado, setNuevaValorEstimado] = useState<string>('');
  const [nuevaMoneda, setNuevaMoneda] = useState<'COP' | 'USD'>('COP');
  const [servicios, setServicios] = useState<ServicioCatalogo[]>([]);
  const [channels, setChannels] = useState<AcquisitionChannel[]>([]);
  const [newChannel, setNewChannel] = useState('');
  const [newVendedor, setNewVendedor] = useState('');
  const [newCommissionPercent, setNewCommissionPercent] = useState('');

  const [promptDraft, setPromptDraft] = useState('');
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [assistingPrompt, setAssistingPrompt] = useState(false);
  const [newKnowledge, setNewKnowledge] = useState('');
  const [newKnowledgeSource, setNewKnowledgeSource] = useState('');
  const [savingKnowledge, setSavingKnowledge] = useState(false);
  const [assistingKnowledge, setAssistingKnowledge] = useState(false);

  const [whatsappDrafts, setWhatsappDrafts] = useState<Record<string, string>>({});
  const [sendingWhatsapp, setSendingWhatsapp] = useState<string | null>(null);
  const [whatsappInstance, setWhatsappInstance] = useState<WhatsappInstance | null>(null);
  const [whatsappQrSrc, setWhatsappQrSrc] = useState<string | null>(null);
  const [whatsappQrError, setWhatsappQrError] = useState<string | null>(null);
  const [connectingWhatsapp, setConnectingWhatsapp] = useState(false);
  const [notifyPhoneInput, setNotifyPhoneInput] = useState('');
  const [notifyPhoneSaved, setNotifyPhoneSaved] = useState<string | null>(null);
  const [savingNotifyPhone, setSavingNotifyPhone] = useState(false);

  // Portal de administración: clientes (planes/suscripción), cortesía, feedback
  const [teamRole, setTeamRole] = useState<string | null>(null);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [savingPlanFor, setSavingPlanFor] = useState<string | null>(null);
  const [courtesyEmail, setCourtesyEmail] = useState('');
  const [courtesyPlan, setCourtesyPlan] = useState<PlanId>('full');
  const [courtesyNotas, setCourtesyNotas] = useState('');
  const [grantingCourtesy, setGrantingCourtesy] = useState(false);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<'todos' | FeedbackItem['estado']>('nuevo');
  const [clientesLoaded, setClientesLoaded] = useState(false);

  // Booking form
  const [bookNombre, setBookNombre] = useState('');
  const [bookEmail, setBookEmail] = useState('');
  const [bookTelefono, setBookTelefono] = useState('');
  const [bookOportunidadId, setBookOportunidadId] = useState('');
  const [bookFecha, setBookFecha] = useState('');
  const [bookDuracion, setBookDuracion] = useState(30);
  const [bookNotas, setBookNotas] = useState('');
  const [booking, setBooking] = useState(false);
  const [syncingBookings, setSyncingBookings] = useState(false);
  const [bookingCandidates, setBookingCandidates] = useState<BookingCandidate[] | null>(null);
  const [bookingLink, setBookingLink] = useState('');
  const [savingBookingLink, setSavingBookingLink] = useState(false);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(new Set());
  const [importingCandidates, setImportingCandidates] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Content analyzer
  const [anaUrl, setAnaUrl] = useState('');
  const [anaAutor, setAnaAutor] = useState('');
  const [anaPlataforma, setAnaPlataforma] = useState<'linkedin' | 'reddit'>('linkedin');
  const [anaTexto, setAnaTexto] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  // Reddit subreddit fetcher
  const [subInput, setSubInput] = useState('');
  const [subListing, setSubListing] = useState<'new' | 'hot' | 'top' | 'rising'>('new');
  const [subLimit, setSubLimit] = useState(15);
  const [subTimeframe, setSubTimeframe] = useState<'hour' | 'day' | 'week' | 'month' | 'year' | 'all'>('week');
  const [subPosts, setSubPosts] = useState<RedditPost[]>([]);
  const [fetchingSub, setFetchingSub] = useState(false);
  const [analyzingPostId, setAnalyzingPostId] = useState<string | null>(null);

  // Reddit keyword search
  const DEFAULT_KEYWORDS = 'SEO, GEO, AIO, e-commerce, Shopify, automatización IA, agente IA, asesoría marketing';
  const DEFAULT_SUBS = 'SEO, bigseo, digitalmarketing, ecommerce, shopify, marketing, emprendedores, Colombia';
  const [kwInput, setKwInput] = useState(DEFAULT_KEYWORDS);
  const [kwSubs, setKwSubs] = useState(DEFAULT_SUBS);
  const [kwSort, setKwSort] = useState<'relevance' | 'new' | 'hot' | 'top' | 'comments'>('new');
  const [kwTimeframe, setKwTimeframe] = useState<'day' | 'week' | 'month' | 'year' | 'all'>('month');
  const [kwLimit, setKwLimit] = useState(20);
  const [kwPosts, setKwPosts] = useState<RedditPost[]>([]);
  const [searchingKw, setSearchingKw] = useState(false);

  // LinkedIn public discovery
  const [liInput, setLiInput] = useState(DEFAULT_KEYWORDS);
  const [liLimit, setLiLimit] = useState(12);
  const [liTimeframe, setLiTimeframe] = useState<'day' | 'week' | 'month' | 'year' | 'all'>('month');
  const [liResults, setLiResults] = useState<LinkedInSearchResult[]>([]);
  const [searchingLi, setSearchingLi] = useState(false);
  const [liWarning, setLiWarning] = useState<string | null>(null);
  const [kwWarning, setKwWarning] = useState<string | null>(null);

  // Apollo + playbook por oportunidad
  const [enrichingId, setEnrichingId] = useState<string | null>(null);
  const [expandedPlaybookId, setExpandedPlaybookId] = useState<string | null>(null);
  const [apolloTitles, setApolloTitles] = useState('');
  const [apolloKeywords, setApolloKeywords] = useState('');
  const [apolloDomains, setApolloDomains] = useState('');
  const [apolloLocations, setApolloLocations] = useState('');
  const [apolloMaxResults, setApolloMaxResults] = useState(25);
  const [importingApollo, setImportingApollo] = useState(false);
  const [apolloImportResult, setApolloImportResult] = useState<ApolloImportResult | null>(null);
  const [scanningSortlistLeads, setScanningSortlistLeads] = useState(false);
  const [sortlistLeadsResult, setSortlistLeadsResult] = useState<string | null>(null);
  const [enrichInputs, setEnrichInputs] = useState<Record<string, { linkedin_url: string; dominio: string; contexto: string }>>({});
  const getEnrichInput = (id: string) => enrichInputs[id] || { linkedin_url: '', dominio: '', contexto: '' };
  const setEnrichInput = (id: string, patch: Partial<{ linkedin_url: string; dominio: string; contexto: string }>) =>
    setEnrichInputs({ ...enrichInputs, [id]: { ...getEnrichInput(id), ...patch } });

  // Auto-enriquecimiento con Apollo tras analizar contenido calificado
  const APOLLO_AUTO_THRESHOLD = 60;
  const [autoEnriching, setAutoEnriching] = useState(false);
  const [autoEnrichNotice, setAutoEnrichNotice] = useState<string | null>(null);

  const looksLikeRealName = (autor: string | null | undefined): boolean => {
    if (!autor) return false;
    const a = autor.trim();
    if (!a) return false;
    // Descarta handles tipo "u/usuario · r/subreddit" — no son nombres reales, Apollo no los puede enriquecer.
    if (/^u\//i.test(a)) return false;
    return true;
  };

  // Si el análisis detectó una oportunidad calificada (score alto) y tenemos un
  // nombre de autor usable, dispara automáticamente el enriquecimiento con Apollo
  // + generación de playbook, en vez de dejarlo como un paso manual separado.
  const maybeAutoEnrichApollo = async (opts: {
    plataforma: 'linkedin' | 'reddit';
    url: string;
    autor: string | null | undefined;
    texto: string;
    score: number | null;
  }) => {
    if (opts.score === null || opts.score < APOLLO_AUTO_THRESHOLD) return;
    if (!looksLikeRealName(opts.autor)) {
      setAutoEnrichNotice(tr('Score alto, pero no hay un nombre de contacto identificable para enriquecer con Apollo automáticamente. Créalo manualmente en el Pipeline si tienes más datos.', 'High score, but there is no identifiable contact name to enrich with Apollo automatically. Create it manually in the Pipeline if you have more details.'));
      return;
    }
    setAutoEnriching(true);
    setAutoEnrichNotice(null);
    try {
      const updated = await enrichOportunidadApollo({
        nombre_contacto: opts.autor!.trim(),
        linkedin_url: opts.plataforma === 'linkedin' ? opts.url : undefined,
        fuente_url: opts.url,
        canal_origen: opts.plataforma,
        contexto_publicacion: opts.texto,
        score_potencial: opts.score ?? undefined,
      });
      setOportunidades((prev) => [updated, ...prev.filter((x) => x.id !== updated.id)]);
      setExpandedPlaybookId(updated.id);
      setAutoEnrichNotice(tr(`✓ "${updated.nombre_contacto}" enriquecido con Apollo y playbook generado — revísalo en la pestaña Pipeline.`, `✓ "${updated.nombre_contacto}" enriched with Apollo and playbook generated — check it in the Pipeline tab.`));
    } catch (err: any) {
      setAutoEnrichNotice(tr(`No se pudo enriquecer automáticamente con Apollo: ${errMsg(err)}`, `Could not enrich automatically with Apollo: ${errMsg(err)}`));
    } finally {
      setAutoEnriching(false);
    }
  };

  useEffect(() => {
    (async () => {
      const ok = await isTeamMember(user.email || '');
      // Cada cuenta con el módulo CRM trabaja sobre sus propias filas mediante
      // RLS. La validación de equipo solo conserva las herramientas internas.
      setAuthorized(true);
      await refreshAll();
      if (ok) setTeamRole(await getMyTeamRole(user.email || ''));
    })();
  }, [user.email]);

  useEffect(() => { void getBusinessProfile(user.id).then((profile) => setBookingLink(profile?.booking_calendar_url || '')).catch(() => undefined); }, [user.id]);

  const saveBookingLink = async () => {
    const normalized = bookingLink.trim();
    if (normalized && !/^https:\/\//i.test(normalized)) { toastErr(tr('Pega una URL HTTPS de tu página de reservas.', 'Paste an HTTPS URL for your booking page.')); return; }
    setSavingBookingLink(true);
    try {
      await upsertBusinessProfile(user.id, { booking_calendar_url: normalized || null });
      toastOk(normalized ? tr('Link de reservas guardado para esta cuenta.', 'Booking link saved for this account.') : tr('Link de reservas eliminado.', 'Booking link removed.'));
    } catch (err: any) { toastErr(tr(`No se pudo guardar el link de reservas: ${errMsg(err)}`, `Could not save the booking link: ${errMsg(err)}`)); }
    finally { setSavingBookingLink(false); }
  };

  const refreshClientesTab = async () => {
    setLoadingCustomers(true);
    try {
      const [c, f] = await Promise.all([listCustomers(), listFeedback()]);
      setCustomers(c);
      setFeedbackList(f);
    } catch (err: any) {
      toastErr(tr(`Error cargando el portal de clientes: ${errMsg(err)}`, `Error loading the customer portal: ${errMsg(err)}`));
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    if (tab === 'clientes' && authorized && !clientesLoaded) {
      setClientesLoaded(true);
      refreshClientesTab();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, authorized]);

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [o, c, k, bc, kn, srv, r, rs, wi, notifyPhone, acquisitionChannels] = await Promise.all([
        listOportunidades(),
        listCitas(),
        listContenidoPotencial(),
        getBotConfig(),
        listKnowledge(),
        listServiciosCatalogo(user.id).catch(() => [] as ServicioCatalogo[]),
        listResenas().catch(() => [] as Resena[]),
        listReviewSources().catch(() => [] as ReviewSource[]),
        getWhatsappInstance().catch(() => null),
        getMyNotificationPhone(user.email || '').catch(() => null),
        listAcquisitionChannels().catch(() => [] as AcquisitionChannel[]),
      ]);
      setOportunidades(o);
      setCitas(c);
      setContenido(k);
      setBotConfig(bc);
      setPromptDraft(bc.custom_prompt || '');
      setKnowledge(kn);
      setServicios(srv);
      setResenas(r);
      setReviewSources(rs);
      setWhatsappInstance(wi);
      setNotifyPhoneSaved(notifyPhone);
      setNotifyPhoneInput(notifyPhone || '');
      setChannels(acquisitionChannels);
    } catch (err: any) {
      toastErr(tr(`Error cargando el CRM: ${errMsg(err)}`, `Error loading the CRM: ${errMsg(err)}`));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBot = async () => {
    if (!botConfig) return;
    try {
      const updated = await saveBotConfig({ bot_enabled: !botConfig.bot_enabled });
      setBotConfig(updated);
    } catch (err: any) {
      toastErr(tr(`Error activando/desactivando el bot: ${errMsg(err)}`, `Error turning the bot on/off: ${errMsg(err)}`));
    }
  };

  const handleSavePrompt = async () => {
    setSavingPrompt(true);
    try {
      const updated = await saveBotConfig({ custom_prompt: promptDraft });
      setBotConfig(updated);
    } catch (err: any) {
      toastErr(tr(`Error guardando el prompt: ${errMsg(err)}`, `Error saving the prompt: ${errMsg(err)}`));
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleAssistPrompt = async () => {
    if (!promptDraft.trim()) { toastErr(tr('Escribe una idea del prompt antes de mejorarla con IA.', 'Write a prompt idea before improving it with AI.')); return; }
    setAssistingPrompt(true);
    try {
      setPromptDraft(await assistWhatsappBot('prompt', promptDraft.trim()));
    } catch (err: any) {
      toastErr(tr(`Error mejorando el prompt: ${errMsg(err)}`, `Error improving the prompt: ${errMsg(err)}`));
    } finally {
      setAssistingPrompt(false);
    }
  };

  const handleAssistKnowledge = async () => {
    if (!newKnowledge.trim()) { toastErr(tr('Escribe una idea antes de mejorarla con IA.', 'Write an idea before improving it with AI.')); return; }
    setAssistingKnowledge(true);
    try {
      setNewKnowledge(await assistWhatsappBot('knowledge', newKnowledge.trim()));
    } catch (err: any) {
      toastErr(tr(`Error mejorando el texto: ${errMsg(err)}`, `Error improving the text: ${errMsg(err)}`));
    } finally {
      setAssistingKnowledge(false);
    }
  };

  const handleAddKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKnowledge.trim()) return;
    setSavingKnowledge(true);
    try {
      await addKnowledge(newKnowledge.trim(), newKnowledgeSource.trim() || undefined);
      setNewKnowledge('');
      setNewKnowledgeSource('');
      setKnowledge(await listKnowledge());
    } catch (err: any) {
      toastErr(tr(`Error entrenando al bot: ${errMsg(err)}`, `Error training the bot: ${errMsg(err)}`));
    } finally {
      setSavingKnowledge(false);
    }
  };

  const handleDeleteKnowledge = async (id: string) => {
    try {
      await deleteKnowledge(id);
      setKnowledge(knowledge.filter((k) => k.id !== id));
    } catch (err: any) {
      toastErr(tr(`Error eliminando: ${errMsg(err)}`, `Error deleting: ${errMsg(err)}`));
    }
  };

  const handleSendWhatsapp = async (oportunidadId: string) => {
    const text = whatsappDrafts[oportunidadId]?.trim();
    if (!text) return;
    setSendingWhatsapp(oportunidadId);
    try {
      await sendWhatsapp(oportunidadId, text);
      setWhatsappDrafts({ ...whatsappDrafts, [oportunidadId]: '' });
    } catch (err: any) {
      toastErr(tr(`Error enviando WhatsApp: ${errMsg(err)}`, `Error sending WhatsApp: ${errMsg(err)}`));
    } finally {
      setSendingWhatsapp(null);
    }
  };

  const handleBookCita = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookNombre.trim() || !bookFecha) return;
    setBooking(true);
    try {
      const created = await bookCita({
        oportunidad_id: bookOportunidadId || null,
        nombre_prospecto: bookNombre.trim(),
        email_prospecto: bookEmail.trim() || null,
        telefono_prospecto: bookTelefono.trim() || null,
        fecha_hora: new Date(bookFecha).toISOString(),
        duracion_min: Number(bookDuracion) || 30,
        notas: bookNotas.trim() || null,
      });
      setCitas([created, ...citas].sort((a, b) => new Date(a.fecha_hora).getTime() - new Date(b.fecha_hora).getTime()));
      setBookNombre(''); setBookEmail(''); setBookTelefono('');
      setBookOportunidadId(''); setBookFecha(''); setBookNotas('');
    } catch (err: any) {
      toastErr(tr(`Error agendando la cita: ${errMsg(err)}`, `Error scheduling the appointment: ${errMsg(err)}`));
    } finally {
      setBooking(false);
    }
  };

  const handleCancelCita = async (id: string) => {
    if (!(await askConfirm({ description: tr('¿Cancelar esta cita y eliminarla del calendario?', 'Cancel this appointment and remove it from the calendar?'), destructive: true, confirmText: tr('Sí, continuar', 'Yes, continue') }))) return;
    setCancellingId(id);
    try {
      const updated = await cancelCita(id);
      setCitas(citas.map((c) => (c.id === id ? updated : c)));
    } catch (err: any) {
      toastErr(tr(`Error cancelando: ${errMsg(err)}`, `Error canceling: ${errMsg(err)}`));
    } finally {
      setCancellingId(null);
    }
  };

  const handleSyncBookingLink = async () => {
    setSyncingBookings(true);
    setBookingCandidates(null);
    try {
      const { scanned, candidates } = await previewBookingLinkCitas(30);
      setBookingCandidates(candidates);
      setSelectedCandidateIds(new Set(candidates.map((c) => c.event_id)));
      if (candidates.length === 0) toastOk(tr(`Reservas revisadas: ${scanned}. No hay reservas nuevas para importar.`, `Bookings reviewed: ${scanned}. There are no new bookings to import.`));
    } catch (err: any) {
      toastErr(tr(`Error buscando reservas: ${errMsg(err)}`, `Error searching for bookings: ${errMsg(err)}`));
    } finally {
      setSyncingBookings(false);
    }
  };

  const toggleCandidateSelection = (eventId: string) => {
    setSelectedCandidateIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId); else next.add(eventId);
      return next;
    });
  };

  const handleImportSelectedCandidates = async () => {
    if (selectedCandidateIds.size === 0) return;
    setImportingCandidates(true);
    try {
      const result = await syncBookingLinkCitas(30, Array.from(selectedCandidateIds));
      const [freshCitas, freshOpps] = await Promise.all([listCitas(), listOportunidades()]);
      setCitas(freshCitas);
      setOportunidades(freshOpps);
      toastOk(tr(`Importadas ${result.inserted} citas nuevas.`, `Imported ${result.inserted} new appointments.`));
      setBookingCandidates(null);
    } catch (err: any) {
      toastErr(tr(`Error importando reservas: ${errMsg(err)}`, `Error importing bookings: ${errMsg(err)}`));
    } finally {
      setImportingCandidates(false);
    }
  };

  const handleConnectWhatsapp = async () => {
    setConnectingWhatsapp(true);
    setWhatsappQrError(null);
    try {
      const instance = await connectWhatsappInstance();
      setWhatsappInstance(instance);
    } catch (err: any) {
      toastErr(tr(`Error generando QR: ${errMsg(err)}`, `Error generating QR: ${errMsg(err)}`));
    } finally {
      setConnectingWhatsapp(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const value = whatsappInstance?.qr_code?.trim();
    setWhatsappQrError(null);

    if (!value) {
      setWhatsappQrSrc(null);
      return;
    }

    if (value.startsWith('data:image/')) {
      setWhatsappQrSrc(value);
      return;
    }

    const compact = value.replace(/\s/g, '');
    const looksLikeImageBase64 = /^(iVBORw0KGgo|\/9j\/|R0lGODlh|R0lGODdh|PHN2Zy)/.test(compact);
    if (looksLikeImageBase64) {
      setWhatsappQrSrc(`data:image/png;base64,${compact}`);
      return;
    }

    QRCode.toDataURL(value, { width: 240, margin: 1, errorCorrectionLevel: 'M' })
      .then((src) => {
        if (!cancelled) setWhatsappQrSrc(src);
      })
      .catch(() => {
        if (!cancelled) {
          setWhatsappQrSrc(null);
          setWhatsappQrError(tr('El servidor devolvió el código de conexión, pero no pude convertirlo en QR visible. Pulsa “Actualizar QR”.', 'The server returned the connection code, but I could not turn it into a visible QR. Click “Refresh QR”.'));
        }
      });

    return () => { cancelled = true; };
  }, [whatsappInstance?.qr_code]);

  const handleSaveNotifyPhone = async () => {
    setSavingNotifyPhone(true);
    try {
      const saved = await setMyNotificationPhone(notifyPhoneInput.trim());
      setNotifyPhoneSaved(saved);
      setNotifyPhoneInput(saved || '');
    } catch (err: any) {
      toastErr(tr(`Error guardando el teléfono de notificaciones: ${errMsg(err)}`, `Error saving the notification phone: ${errMsg(err)}`));
    } finally {
      setSavingNotifyPhone(false);
    }
  };

  const handleSetPlan = async (customer: AdminCustomer, newPlan: PlanId) => {
    setSavingPlanFor(customer.user_id);
    try {
      await setCustomerPlan(customer.user_id, newPlan);
      setCustomers((prev) => prev.map((c) => (c.user_id === customer.user_id ? { ...c, plan: newPlan } : c)));
    } catch (err: any) {
      toastErr(tr(`Error cambiando el plan: ${errMsg(err)}`, `Error changing the plan: ${errMsg(err)}`));
    } finally {
      setSavingPlanFor(null);
    }
  };

  const handleRevokeAccess = async (customer: AdminCustomer) => {
    if (!(await askConfirm({
      title: tr('Revocar acceso', 'Revoke access'),
      description: tr(
        `Esto cancela el acceso de ${customer.nombre_negocio || customer.email} (${customer.estado_suscripcion === 'cortesia' ? 'cortesía' : 'suscripción activa'}). Sus datos NO se borran y puedes volver a darle acceso después. ¿Continuar?`,
        `This cancels access for ${customer.nombre_negocio || customer.email} (${customer.estado_suscripcion === 'cortesia' ? 'courtesy' : 'active subscription'}). Their data is NOT deleted and you can grant access again later. Continue?`,
      ),
      destructive: true,
      confirmText: tr('Sí, revocar', 'Yes, revoke'),
    }))) return;
    setSavingPlanFor(customer.user_id);
    try {
      await revokeCustomerAccess(customer.user_id);
      setCustomers((prev) => prev.map((c) => (c.user_id === customer.user_id ? { ...c, estado_suscripcion: 'sin_pago' as const } : c)));
      toastOk(tr('Acceso revocado.', 'Access revoked.'));
    } catch (err: any) {
      toastErr(tr(`Error revocando el acceso: ${errMsg(err)}`, `Error revoking access: ${errMsg(err)}`));
    } finally {
      setSavingPlanFor(null);
    }
  };

  const handleDeleteCustomer = async (customer: AdminCustomer) => {
    if (!(await askConfirm({
      title: tr('Eliminar cliente', 'Delete customer'),
      description: tr(
        `Vas a ELIMINAR por completo a ${customer.nombre_negocio || customer.email}: su cuenta y sus datos. Esto es IRREVERSIBLE. ¿Continuar?`,
        `You are about to completely DELETE ${customer.nombre_negocio || customer.email}: their account and data. This is IRREVERSIBLE. Continue?`,
      ),
      destructive: true,
      confirmText: tr('Sí, eliminar definitivamente', 'Yes, delete permanently'),
    }))) return;
    setSavingPlanFor(customer.user_id);
    try {
      await deleteCustomer(customer.user_id);
      setCustomers((prev) => prev.filter((c) => c.user_id !== customer.user_id));
      toastOk(tr('Cliente eliminado.', 'Customer deleted.'));
    } catch (err: any) {
      toastErr(tr(`Error eliminando el cliente: ${errMsg(err)}`, `Error deleting the customer: ${errMsg(err)}`));
    } finally {
      setSavingPlanFor(null);
    }
  };

  const handleGrantCourtesy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courtesyEmail.trim()) return;
    setGrantingCourtesy(true);
    try {
      await grantCourtesyAccess(courtesyEmail.trim().toLowerCase(), courtesyPlan, courtesyNotas.trim() || undefined);
      setCourtesyEmail('');
      setCourtesyNotas('');
      await refreshClientesTab();
      toastOk(tr('Acceso de cortesía otorgado.', 'Courtesy access granted.'));
    } catch (err: any) {
      toastErr(tr(`Error dando acceso de cortesía: ${errMsg(err)}`, `Error granting courtesy access: ${errMsg(err)}`));
    } finally {
      setGrantingCourtesy(false);
    }
  };

  const handleUpdateFeedbackStatus = async (item: FeedbackItem, estado: FeedbackItem['estado']) => {
    try {
      await updateFeedbackStatus(item.id, estado);
      setFeedbackList((prev) => prev.map((f) => (f.id === item.id ? { ...f, estado } : f)));
    } catch (err: any) {
      toastErr(tr(`Error actualizando el feedback: ${errMsg(err)}`, `Error updating the feedback: ${errMsg(err)}`));
    }
  };

  const handleAnalyzeContenido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anaUrl.trim() || anaTexto.trim().length < 30) {
      toastErr(tr('Pega la URL y al menos 30 caracteres del texto de la publicación.', 'Paste the URL and at least 30 characters of the post text.'));
      return;
    }
    setAnalyzing(true);
    try {
      const created = await analyzeContenido({
        plataforma: anaPlataforma,
        url_publicacion: anaUrl.trim(),
        autor: anaAutor.trim() || null,
        texto: anaTexto.trim(),
      });
      setContenido([created, ...contenido]);
      const { url: capturedUrl, autor: capturedAutor, texto: capturedTexto } = { url: anaUrl.trim(), autor: anaAutor.trim() || null, texto: anaTexto.trim() };
      setAnaUrl(''); setAnaAutor(''); setAnaTexto('');
      await maybeAutoEnrichApollo({ plataforma: anaPlataforma, url: capturedUrl, autor: capturedAutor, texto: capturedTexto, score: created.score_potencial });
    } catch (err: any) {
      toastErr(tr(`Error analizando: ${errMsg(err)}`, `Error analyzing: ${errMsg(err)}`));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFetchSubreddit = async () => {
    const sub = subInput.trim().replace(/^r\//i, '');
    if (!sub) { toastErr(tr('Escribe el nombre del subreddit (ej. SEO, digitalmarketing, colombia).', 'Enter the subreddit name (e.g. SEO, digitalmarketing, colombia).')); return; }
    setFetchingSub(true);
    try {
      const posts = await fetchSubredditPosts({ subreddit: sub, listing: subListing, limit: subLimit, timeframe: subTimeframe });
      setSubPosts(posts);
    } catch (err: any) {
      toastErr(tr(`Error trayendo r/${sub}: ${errMsg(err)}`, `Error fetching r/${sub}: ${errMsg(err)}`));
    } finally {
      setFetchingSub(false);
    }
  };

  const handleAnalyzeRedditPost = async (post: RedditPost) => {
    const texto = `${post.title}\n\n${post.selftext || '(publicación sin texto propio; probable link o imagen)'}`;
    if (texto.length < 30) { toastErr(tr('La publicación es demasiado corta para analizar.', 'The post is too short to analyze.')); return; }
    setAnalyzingPostId(post.id);
    try {
      const created = await analyzeContenido({
        plataforma: 'reddit',
        url_publicacion: post.url,
        autor: `u/${post.author} · r/${post.subreddit}`,
        texto,
      });
      setContenido([created, ...contenido]);
      // Los handles de Reddit (u/usuario) no son nombres reales: maybeAutoEnrichApollo
      // los descarta automáticamente y solo avisa si el score era alto.
      await maybeAutoEnrichApollo({ plataforma: 'reddit', url: post.url, autor: `u/${post.author}`, texto, score: created.score_potencial });
    } catch (err: any) {
      toastErr(tr(`Error analizando: ${errMsg(err)}`, `Error analyzing: ${errMsg(err)}`));
    } finally {
      setAnalyzingPostId(null);
    }
  };

  const handleSearchRedditKw = async () => {
    const keywords = kwInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (keywords.length === 0) { toastErr(tr('Escribe al menos una palabra clave.', 'Enter at least one keyword.')); return; }
    const subreddits = kwSubs.split(',').map((s) => s.trim().replace(/^r\//i, '')).filter(Boolean);
    setSearchingKw(true);
    setKwWarning(null);
    try {
      const { posts, warning } = await searchRedditByKeywords({ keywords, subreddits, sort: kwSort, timeframe: kwTimeframe, limit: kwLimit });
      setKwPosts(posts);
      setKwWarning(warning);
    } catch (err: any) {
      toastErr(tr(`Error buscando: ${errMsg(err)}`, `Error searching: ${errMsg(err)}`));
    } finally {
      setSearchingKw(false);
    }
  };

  const handleSearchLinkedIn = async () => {
    const keywords = liInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (keywords.length === 0) { toastErr(tr('Escribe al menos una palabra clave.', 'Enter at least one keyword.')); return; }
    setSearchingLi(true);
    setLiWarning(null);
    try {
      const { results, warning } = await searchLinkedInByKeywords({ keywords, limit: liLimit, timeframe: liTimeframe });
      setLiResults(results);
      setLiWarning(warning);
    } catch (err: any) {
      toastErr(tr(`Error buscando en LinkedIn: ${errMsg(err)}`, `Error searching LinkedIn: ${errMsg(err)}`));
    } finally {
      setSearchingLi(false);
    }
  };

  const handleAnalyzeLinkedInResult = async (result: LinkedInSearchResult) => {
    const texto = `${result.title}\n\n${result.snippet}`;
    if (texto.trim().length < 30) { toastErr(tr('El resultado no trae suficiente texto para analizar.', 'The result does not have enough text to analyze.')); return; }
    setAnalyzingPostId(result.id);
    try {
      const created = await analyzeContenido({
        plataforma: 'linkedin',
        url_publicacion: result.url,
        autor: result.author || null,
        texto,
      });
      setContenido([created, ...contenido]);
      await maybeAutoEnrichApollo({ plataforma: 'linkedin', url: result.url, autor: result.author, texto, score: created.score_potencial });
    } catch (err: any) {
      toastErr(tr(`Error analizando: ${errMsg(err)}`, `Error analyzing: ${errMsg(err)}`));
    } finally {
      setAnalyzingPostId(null);
    }
  };

  const handleEnrichApollo = async (o: Oportunidad) => {
    const inp = getEnrichInput(o.id);
    setEnrichingId(o.id);
    try {
      const updated = await enrichOportunidadApollo({
        oportunidad_id: o.id,
        linkedin_url: inp.linkedin_url.trim() || undefined,
        dominio: inp.dominio.trim() || undefined,
        contexto_publicacion: inp.contexto.trim() || undefined,
      });
      setOportunidades(oportunidades.map((x) => (x.id === o.id ? updated : x)));
      setExpandedPlaybookId(o.id);
    } catch (err: any) {
      toastErr(`Apollo: ${apolloError(err)}`);
    } finally {
      setEnrichingId(null);
    }
  };

  const handleImportApollo = async (e: React.FormEvent) => {
    e.preventDefault();
    const titles = apolloTitles.split(',').map((t) => t.trim()).filter(Boolean);
    const domains = apolloDomains.split(',').map((d) => d.trim()).filter(Boolean);
    const locations = apolloLocations.split(',').map((l) => l.trim()).filter(Boolean);
    if (!titles.length && !apolloKeywords.trim() && !domains.length && !locations.length) {
      toastErr(tr('Define al menos un filtro: cargo, palabra clave, dominio o ubicación.', 'Set at least one filter: job title, keyword, domain or location.'));
      return;
    }
    setImportingApollo(true);
    setApolloImportResult(null);
    try {
      const result = await importApolloList({
        titles: titles.length ? titles : undefined,
        keywords: apolloKeywords.trim() || undefined,
        domains: domains.length ? domains : undefined,
        locations: locations.length ? locations : undefined,
        max_results: apolloMaxResults,
      });
      setApolloImportResult(result);
      if (result.oportunidades.length) setOportunidades([...result.oportunidades, ...oportunidades]);
    } catch (err: any) {
      toastErr(`Apollo: ${apolloError(err)}`);
    } finally {
      setImportingApollo(false);
    }
  };

  const handleScanSortlistLeads = async () => {
    setScanningSortlistLeads(true);
    setSortlistLeadsResult(null);
    try {
      if (!getAccessToken()) {
        // Necesita scopes de Workspace (Gmail), no solo identidad -- googleSignIn()
        // no los pide y dejaba este flujo sin permiso real tras "reconectar".
        if (embedded) saveGoogleLinkReturnTab(`crm-${tab}`);
        // Este escaneo LEE CORREO: es de los únicos que necesitan el permiso de
        // Gmail, que Google trata como restringido y por eso va aparte.
        await linkGoogleIdentity([...GOOGLE_SCOPES_BASE, GOOGLE_SCOPE_GMAIL]);
        return;
      }
      const res = await scanSortlistLeads(30);
      setSortlistLeadsResult(tr(`Escaneados ${res.scanned} correos · ${res.inserted} lead(s) nuevo(s) importados · ${res.already_saved} ya procesados · ${res.skipped} sin lead.`, `Scanned ${res.scanned} emails · ${res.inserted} new lead(s) imported · ${res.already_saved} already processed · ${res.skipped} without a lead.`));
      if (res.oportunidades.length) setOportunidades([...res.oportunidades, ...oportunidades]);
    } catch (err: any) {
      toastErr(tr(`Error escaneando leads de Sortlist: ${errMsg(err)}`, `Error scanning Sortlist leads: ${errMsg(err)}`));
    } finally {
      setScanningSortlistLeads(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    await copyText(text);
  };

  const handleScanResenas = async () => {
    setScanningResenas(true);
    setScanResult(null);
    try {
      if (!getAccessToken()) {
        // Necesita scopes de Workspace (Gmail), no solo identidad -- googleSignIn()
        // no los pide y dejaba este flujo sin permiso real tras "reconectar".
        if (embedded) saveGoogleLinkReturnTab(`crm-${tab}`);
        await linkGoogleIdentity([...GOOGLE_SCOPES_BASE, GOOGLE_SCOPE_GMAIL]);
        return;
      }
      const res = await scanResenas(30);
      setScanResult(tr(`Escaneados ${res.scanned} correos · ${res.inserted} nuevas reseñas · ${res.already_saved} ya guardadas · ${res.skipped} sin reseña.`, `Scanned ${res.scanned} emails · ${res.inserted} new reviews · ${res.already_saved} already saved · ${res.skipped} without a review.`));
      setResenas(await listResenas());
      setReviewSources(await listReviewSources());
    } catch (err: any) {
      toastErr(tr(`Error escaneando Gmail: ${errMsg(err)}`, `Error scanning Gmail: ${errMsg(err)}`));
    } finally {
      setScanningResenas(false);
    }
  };

  const handleAddReviewSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceName.trim() || !sourceUrl.trim()) return;
    setSavingSource(true);
    try {
      const created = await upsertReviewSource({
        plataforma: sourcePlatform.trim().toLowerCase(),
        nombre: sourceName.trim(),
        profile_url: sourceUrl.trim(),
        gmail_query: sourceQuery.trim() || null,
        enabled: true,
      });
      setReviewSources([created, ...reviewSources.filter((s) => s.id !== created.id)]);
      setSourceUrl('');
      setSourceQuery('');
    } catch (err: any) {
      toastErr(tr(`Error guardando fuente: ${errMsg(err)}`, `Error saving source: ${errMsg(err)}`));
    } finally {
      setSavingSource(false);
    }
  };

  const handleDeleteReviewSource = async (id: string) => {
    try {
      await deleteReviewSource(id);
      setReviewSources(reviewSources.filter((s) => s.id !== id));
    } catch (err: any) {
      toastErr(tr(`Error eliminando fuente: ${errMsg(err)}`, `Error deleting source: ${errMsg(err)}`));
    }
  };

  const handleToggleRespondida = async (r: Resena) => {
    try {
      await markResenaRespondida(r.id, !r.respondida);
      setResenas(resenas.map((x) => (x.id === r.id ? { ...x, respondida: !r.respondida } : x)));
    } catch (err: any) {
      toastErr(tr(`Error actualizando: ${errMsg(err)}`, `Error updating: ${errMsg(err)}`));
    }
  };

  const handleConfirmarOportunidad = async (o: Oportunidad) => {
    try {
      await confirmarOportunidad(o.id);
      setOportunidades(oportunidades.map((x) => (x.id === o.id ? { ...x, confirmada: true } : x)));
    } catch (err: any) {
      toastErr(tr(`Error confirmando: ${errMsg(err)}`, `Error confirming: ${errMsg(err)}`));
    }
  };

  const handleConfirmarResena = async (r: Resena) => {
    try {
      await confirmarResena(r.id);
      setResenas(resenas.map((x) => (x.id === r.id ? { ...x, confirmada: true } : x)));
    } catch (err: any) {
      toastErr(tr(`Error confirmando: ${errMsg(err)}`, `Error confirming: ${errMsg(err)}`));
    }
  };

  const handleCreateOportunidad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreContacto.trim()) return;
    try {
      const valor = nuevaValorEstimado.trim() ? Number(nuevaValorEstimado) : null;
      const created = await upsertOportunidad({
        nombre_contacto: nombreContacto.trim(),
        empresa: empresa.trim() || null,
        canal_origen: canalOrigen as any,
        estado: 'nuevo',
        fuente_url: fuenteUrl.trim() || null,
        sitio_web: nuevoSitioWeb.trim() || null,
        email: nuevoEmail.trim() || null,
        telefono: telefono.trim() || null,
        servicio_id: nuevaServicioId || null,
        valor_estimado: valor,
        moneda: valor != null ? nuevaMoneda : null,
        vendedor: newVendedor.trim() || null,
        comision_porcentaje: newCommissionPercent ? Number(newCommissionPercent) : null,
        comision_valor: valor != null && newCommissionPercent ? valor * Number(newCommissionPercent) / 100 : null,
      });
      setOportunidades([created, ...oportunidades]);
      setNombreContacto('');
      setEmpresa('');
      setFuenteUrl('');
      setTelefono('');
      setNuevoEmail('');
      setNuevoSitioWeb('');
      setNuevaServicioId('');
      setNuevaValorEstimado('');
      setNewVendedor('');
      setNewCommissionPercent('');
    } catch (err: any) {
      toastErr(tr(`Error creando oportunidad: ${errMsg(err)}`, `Error creating opportunity: ${errMsg(err)}`));
    }
  };

  const handleChangeEstado = async (o: Oportunidad, estado: EstadoOportunidad) => {
    try {
      const updated = await upsertOportunidad({ id: o.id, estado });
      setOportunidades(oportunidades.map((x) => (x.id === o.id ? updated : x)));
      // Puente CRM -> Finanzas: al ganar, ofrecer crear el cliente (y la venta si hay valor).
      if (estado === 'ganado' && o.estado !== 'ganado') {
        const cliente = o.empresa?.trim() || o.nombre_contacto?.trim() || tr('este contacto', 'this contact');
        const conVenta = Boolean(o.servicio_id && o.valor_estimado != null);
        const ok = await askConfirm({
          description: conVenta
            ? tr(
              `¡Felicidades! ¿Creo el cliente "${cliente}" en Finanzas y le registro la venta por ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: o.moneda || 'COP', maximumFractionDigits: 0 }).format(Number(o.valor_estimado))} (pendiente de pago)?`,
              `Congratulations! Should I create the client "${cliente}" in Finance and record the sale for ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: o.moneda || 'COP', maximumFractionDigits: 0 }).format(Number(o.valor_estimado))} (pending payment)?`,
            )
            : tr(
              `¡Felicidades! ¿Creo el cliente "${cliente}" en Finanzas? (Sin servicio/valor no registro venta; la puedes agregar luego.)`,
              `Congratulations! Should I create the client "${cliente}" in Finance? (Without a service/value I won't record a sale; you can add it later.)`,
            ),
          confirmText: tr('Sí, crear en Finanzas', 'Yes, create in Finance'),
        });
        if (ok) {
          try {
            const res = await crearClienteYVentaDesdeOportunidad(user.id, {
              nombre_contacto: o.nombre_contacto,
              empresa: o.empresa,
              servicio_id: o.servicio_id,
              valor_estimado: o.valor_estimado,
              moneda: o.moneda,
              telefono: o.telefono,
              email: o.email,
              notas: o.notas,
            });
            toastOk(
              `${res.clienteReutilizado ? tr('Cliente vinculado', 'Client linked') : tr('Cliente creado', 'Client created')}: ${res.clienteNombre}.` +
              (res.ventaCreada ? tr(' Venta registrada (pendiente de pago).', ' Sale recorded (pending payment).') : tr(' Sin venta (agrégala en Finanzas cuando quieras).', ' No sale (add it in Finance whenever you want).'))
            );
          } catch (bridgeErr: any) {
            toastErr(tr(`Se marcó como ganado, pero no se pudo crear en Finanzas: ${errMsg(bridgeErr)}`, `Marked as won, but it could not be created in Finance: ${errMsg(bridgeErr)}`));
          }
        }
      }
    } catch (err: any) {
      toastErr(tr(`Error actualizando estado: ${errMsg(err)}`, `Error updating status: ${errMsg(err)}`));
    }
  };

  const handleChangeCanal = async (o: Oportunidad, canal_origen: Oportunidad['canal_origen']) => {
    try {
      const updated = await upsertOportunidad({ id: o.id, canal_origen });
      setOportunidades(oportunidades.map((x) => (x.id === o.id ? updated : x)));
    } catch (err: any) {
      toastErr(tr(`Error actualizando canal: ${errMsg(err)}`, `Error updating channel: ${errMsg(err)}`));
    }
  };

  const handleCommercialUpdate = async (o: Oportunidad, patch: Partial<Pick<Oportunidad, 'vendedor' | 'comision_porcentaje' | 'comision_valor'>>) => {
    try {
      const next = { ...patch };
      if ('comision_porcentaje' in next && o.valor_estimado != null && next.comision_porcentaje != null) next.comision_valor = o.valor_estimado * next.comision_porcentaje / 100;
      const updated = await upsertOportunidad({ id: o.id, ...next });
      setOportunidades((current) => current.map((item) => item.id === o.id ? updated : item));
    } catch (err: any) {
      toastErr(tr(`Error actualizando comisión: ${errMsg(err)}`, `Error updating commission: ${errMsg(err)}`));
    }
  };

  const handleAddChannel = async () => {
    if (!newChannel.trim()) return;
    try {
      const created = await createAcquisitionChannel(newChannel);
      setChannels((current) => [...current, created].sort((a, b) => a.label.localeCompare(b.label)));
      setNewChannel('');
      setCanalOrigen(created.slug);
    } catch (err: any) {
      toastErr(tr(`Error creando canal: ${errMsg(err)}`, `Error creating channel: ${errMsg(err)}`));
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await askConfirm({ description: tr('¿Eliminar esta oportunidad?', 'Delete this opportunity?'), destructive: true, confirmText: tr('Sí, continuar', 'Yes, continue') }))) return;
    try {
      await deleteOportunidad(id);
      setOportunidades(oportunidades.filter((o) => o.id !== id));
    } catch (err: any) {
      toastErr(tr(`Error eliminando: ${errMsg(err)}`, `Error deleting: ${errMsg(err)}`));
    }
  };

  const handleMarkContenido = async (c: ContenidoPotencial, estado: ContenidoPotencial['estado']) => {
    try {
      const updated = await upsertContenidoPotencial({ id: c.id, estado });
      setContenido(contenido.map((x) => (x.id === c.id ? updated : x)));
    } catch (err: any) {
      toastErr(tr(`Error actualizando contenido: ${errMsg(err)}`, `Error updating content: ${errMsg(err)}`));
    }
  };

  if (authorized === null) {
    return (
      <div className={`${embedded ? 'py-12' : 'min-h-screen'} bg-[#f7f8fb] flex items-center justify-center text-slate-700`}>
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className={`${embedded ? 'py-12' : 'min-h-screen'} bg-[#f7f8fb] flex flex-col items-center justify-center gap-4 text-slate-700 p-6 text-center`}>
        <Ban className="w-10 h-10 text-red-600" />
        <p className="font-mono text-sm">{tr('No autorizado.', 'Not authorized.')} {user.email} {tr('no está en el equipo de Ferova.', 'is not on the Ferova team.')}</p>
        {!embedded && (
          <button onClick={() => logout()} className="text-blue-600 underline text-xs font-mono">
            {tr('Cerrar sesión', 'Sign out')}
          </button>
        )}
      </div>
    );
  }

  const bodyClass = embedded ? '' : 'p-6 max-w-6xl mx-auto';
  const outerClass = embedded ? '' : 'ferova-light-theme min-h-screen bg-[#f7f8fb] text-slate-900 font-sans';
  const kpis = [
    { label: tr('Pipeline', 'Pipeline'), value: oportunidades.length, accent: '#c9a961' },
    { label: tr('Citas activas', 'Active appointments'), value: citas.filter((c) => c.estado !== 'cancelada').length, accent: '#7ab5c9' },
    { label: tr('Contenido analizado', 'Content analyzed'), value: contenido.length, accent: '#a8c98a' },
    { label: tr('Reseñas sin responder', 'Unanswered reviews'), value: resenas.filter((r) => !r.respondida).length, accent: '#c97a61' },
  ];

  return (
    <div className={outerClass}>
      {!embedded && (
        <>
          <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-lg font-display font-bold text-blue-600">Ferova Growth OS</h1>
              <span className="text-[10px] font-mono text-[#8a8377] uppercase tracking-wider">{tr('CRM interno · no visible para clientes', 'Internal CRM · not visible to customers')}</span>
            </div>
            <div className="flex items-center gap-4">
              <a href="/app" className="text-[#8a8377] hover:text-blue-700 flex items-center gap-1 text-xs font-mono">{tr('← Volver a Ferova One', '← Back to Ferova One')}</a>
              <button onClick={() => logout()} className="text-[#8a8377] hover:text-red-600 flex items-center gap-1 text-xs font-mono">
                <LogOut className="w-3.5 h-3.5" /> {tr('Cerrar sesión', 'Sign out')}
              </button>
            </div>
          </header>

          <nav className="flex gap-2 px-6 py-3 border-b border-slate-200 text-xs font-mono">
            {(['clientes', 'feedback', 'analitica', 'funciones'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded uppercase tracking-wider font-semibold ${
                  tab === t ? 'bg-blue-50 text-blue-600 border border-blue-500/40' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {t === 'clientes' ? tr('Clientes', 'Customers') : t === 'feedback' ? tr('Feedback & Uso', 'Feedback & usage') : t === 'analitica' ? tr('Analítica profunda', 'Deep analytics') : tr('Funciones', 'Features')}
              </button>
            ))}
          </nav>
        </>
      )}

      <main className={bodyClass}>
        {loading && (
          <div className="flex items-center gap-2 text-blue-600 text-xs font-mono mb-4">
            <Loader2 className="w-4 h-4 animate-spin" /> {tr('Sincronizando...', 'Syncing...')}
          </div>
        )}

        <section className="mb-6 grid grid-cols-1 lg:grid-cols-[1.4fr_2fr] gap-4">
          <div className="border border-slate-200 rounded-lg p-5 bg-white">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8a8377]">Growth cockpit</p>
            <h2 className="text-2xl font-display font-semibold text-slate-900 mt-2">{tr('CRM interno de Ferova', 'Ferova internal CRM')}</h2>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {tr('Captura demanda, analiza señales, agenda diagnósticos y centraliza reseñas sin enviar nada automáticamente.', 'Capture demand, analyze signals, schedule diagnostics and centralize reviews without sending anything automatically.')}
            </p>
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {kpis.map((item) => (
              <div key={item.label} className="bg-white border border-slate-200 rounded-lg p-4">
                <span className="text-[9px] font-mono uppercase tracking-wider text-[#8a8377]">{item.label}</span>
                <div className="text-2xl font-display font-bold mt-2" style={{ color: item.accent }}>{item.value}</div>
              </div>
            ))}
          </div>
        </section>


        {tab === 'pipeline' && (
          <div className="space-y-6">
          {/* CRM + Citas juntos: las próximas citas se ven aquí mismo. */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold"><CalendarPlus className="w-3.5 h-3.5" /> {tr('Próximas citas', 'Upcoming appointments')}</div>
              <button type="button" onClick={() => setTab('citas')} className="text-[11px] font-semibold text-blue-600 hover:text-blue-800">{tr('Gestionar citas →', 'Manage appointments →')}</button>
            </div>
            {citas.filter((c) => c.estado !== 'cancelada').length === 0 ? (
              <p className="text-xs text-slate-400">{tr('No tienes citas próximas.', 'You have no upcoming appointments.')} <button type="button" onClick={() => setTab('citas')} className="font-semibold text-blue-600">{tr('Agenda una →', 'Schedule one →')}</button></p>
            ) : (
              <ul className="space-y-1.5">
                {citas.filter((c) => c.estado !== 'cancelada').slice(0, 4).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{c.nombre_prospecto}</span>
                    <span className="shrink-0 text-slate-500">{new Date(c.fecha_hora).toLocaleString(intlLocale(locale), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    {c.meet_link && <a href={c.meet_link} target="_blank" rel="noreferrer" className="shrink-0 font-semibold text-blue-600">{tr('unirse', 'join')}</a>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <form onSubmit={handleImportApollo} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">
              <Search className="w-3.5 h-3.5" /> {tr('Importar lista desde Apollo', 'Import list from Apollo')}
            </div>
            <p className="text-[10px] text-slate-400">{tr('Busca prospectos en Apollo.io por cargo, palabra clave, dominio o ubicación, y los agrega al pipeline evitando duplicados por email/LinkedIn/nombre+dominio. No genera el playbook automáticamente — eso se hace por oportunidad con "Enriquecer con Apollo".', 'Search prospects on Apollo.io by job title, keyword, domain or location and add them to the pipeline, avoiding duplicates by email/LinkedIn/name+domain. It does not generate the playbook automatically — that is done per opportunity with "Enrich with Apollo".')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Cargos (separados por coma)', 'Job titles (comma-separated)')}</label>
                <input value={apolloTitles} onChange={(e) => setApolloTitles(e.target.value)} placeholder={tr('CEO, Director de Marketing', 'CEO, Marketing Director')} className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900" />
              </div>
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Palabras clave', 'Keywords')}</label>
                <input value={apolloKeywords} onChange={(e) => setApolloKeywords(e.target.value)} placeholder={tr('agencia SEO Colombia', 'SEO agency Colombia')} className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900" />
              </div>
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Dominios (separados por coma)', 'Domains (comma-separated)')}</label>
                <input value={apolloDomains} onChange={(e) => setApolloDomains(e.target.value)} placeholder={tr('empresa.com', 'company.com')} className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900" />
              </div>
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Ubicaciones (separadas por coma)', 'Locations (comma-separated)')}</label>
                <input value={apolloLocations} onChange={(e) => setApolloLocations(e.target.value)} placeholder={tr('Bogotá, Colombia', 'Bogotá, Colombia')} className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900" />
              </div>
            </div>
            <div className="flex items-end gap-3">
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Máximo de resultados', 'Maximum results')}</label>
                <input type="number" min={1} max={100} value={apolloMaxResults} onChange={(e) => setApolloMaxResults(Math.max(1, Math.min(100, Number(e.target.value) || 25)))} className="w-24 bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900" />
              </div>
              <button type="submit" disabled={importingApollo} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded disabled:opacity-50 flex items-center gap-2">
                {importingApollo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                {importingApollo ? tr('Importando…', 'Importing…') : tr('Buscar e importar', 'Search and import')}
              </button>
            </div>
            {apolloImportResult && (
              <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-[11px] text-blue-800">
                {tr(
                  `${apolloImportResult.imported} importado(s) de ${apolloImportResult.fetched} encontrado(s) (${apolloImportResult.total_found} disponibles en Apollo) · ${apolloImportResult.skipped_duplicates} duplicado(s) omitido(s).`,
                  `${apolloImportResult.imported} imported out of ${apolloImportResult.fetched} found (${apolloImportResult.total_found} available in Apollo) · ${apolloImportResult.skipped_duplicates} duplicate(s) skipped.`,
                )}
              </div>
            )}
          </form>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">
              <Bell className="w-3.5 h-3.5" /> {tr('Leads del Radar de Sortlist', 'Sortlist Radar leads')}
            </div>
            <p className="text-[10px] text-slate-400">{tr('Sortlist no tiene API pública para leer el Radar directamente, así que esto escanea las notificaciones de leads nuevos que Sortlist envía por correo a tu Gmail conectado y las importa al pipeline. Requiere Google Workspace conectado con permiso Gmail.', 'Sortlist has no public API to read the Radar directly, so this scans the new-lead notifications Sortlist emails to your connected Gmail and imports them into the pipeline. Requires Google Workspace connected with Gmail permission.')}</p>
            <button type="button" onClick={handleScanSortlistLeads} disabled={scanningSortlistLeads} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded disabled:opacity-50 flex items-center gap-2">
              {scanningSortlistLeads ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
              {scanningSortlistLeads ? tr('Escaneando…', 'Scanning…') : tr('Buscar leads nuevos en Gmail', 'Find new leads in Gmail')}
            </button>
            {sortlistLeadsResult && (
              <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-[11px] text-blue-800">{sortlistLeadsResult}</div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleCreateOportunidad} className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs h-fit">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">{tr('Nueva oportunidad', 'New opportunity')}</h3>
              <div>
                <label htmlFor="op-nombre" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Nombre de contacto', 'Contact name')}</label>
                <input
                  id="op-nombre"
                  value={nombreContacto}
                  onChange={(e) => setNombreContacto(e.target.value)}
                  placeholder={tr('Nombre de contacto', 'Contact name')}
                  required
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="op-empresa" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Empresa (opcional)', 'Company (optional)')}</label>
                <input
                  id="op-empresa"
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value)}
                  placeholder={tr('Empresa', 'Company')}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="op-canal" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Canal de origen', 'Source channel')}</label>
                <select
                  id="op-canal"
                  value={canalOrigen}
                  onChange={(e) => setCanalOrigen(e.target.value)}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                >
                  {(channels.length ? channels.filter((channel) => channel.active) : [{ slug: 'linkedin', label: 'LinkedIn' }, { slug: 'otro', label: tr('Otro', 'Other') }]).map((channel) => (
                    <option key={channel.slug} value={channel.slug}>{channel.label}</option>
                  ))}
                </select>
                <div className="mt-2 flex gap-2">
                  <input value={newChannel} onChange={(event) => setNewChannel(event.target.value)} placeholder={tr('Agregar canal…', 'Add channel…')} className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-900" />
                  <button type="button" onClick={handleAddChannel} className="rounded border border-blue-200 px-2 py-1 text-[10px] font-semibold text-blue-700">{tr('Crear', 'Create')}</button>
                </div>
                {channels.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{channels.map((channel) => <button type="button" key={channel.id} onClick={async () => { const updated = await updateAcquisitionChannel(channel.id, { active: !channel.active }); setChannels((current) => current.map((item) => item.id === updated.id ? updated : item)); }} className={`rounded-full border px-2 py-0.5 text-[9px] ${channel.active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-400 line-through'}`} title={tr('Activar o desactivar canal', 'Enable or disable channel')}>{channel.label}</button>)}</div>}
              </div>
              <div>
                <label htmlFor="op-fuente" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Link de la publicación/perfil (opcional)', 'Post/profile link (optional)')}</label>
                <input
                  id="op-fuente"
                  value={fuenteUrl}
                  onChange={(e) => setFuenteUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="op-telefono" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('WhatsApp (opcional)', 'WhatsApp (optional)')}</label>
                <input
                  id="op-telefono"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="573001234567"
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block"><span className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Email (opcional)', 'Email (optional)')}</span><input type="email" value={nuevoEmail} onChange={(e) => setNuevoEmail(e.target.value)} placeholder={tr('contacto@empresa.com', 'contact@company.com')} className="w-full rounded border border-slate-200 bg-slate-50/50 p-2 text-slate-900" /></label>
                <label className="block"><span className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Sitio web (opcional)', 'Website (optional)')}</span><input value={nuevoSitioWeb} onChange={(e) => setNuevoSitioWeb(e.target.value)} placeholder={tr('empresa.com', 'company.com')} className="w-full rounded border border-slate-200 bg-slate-50/50 p-2 text-slate-900" /></label>
              </div>
              <div>
                <label htmlFor="op-servicio" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Servicio del catálogo (opcional)', 'Catalog service (optional)')}</label>
                <select
                  id="op-servicio"
                  value={nuevaServicioId}
                  onChange={(e) => setNuevaServicioId(e.target.value)}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                >
                  <option value="">{tr('Sin servicio asociado', 'No linked service')}</option>
                  {servicios.map((s) => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="op-valor" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Valor estimado (opcional)', 'Estimated value (optional)')}</label>
                <div className="flex gap-2">
                  <input
                    id="op-valor"
                    type="number"
                    min={0}
                    value={nuevaValorEstimado}
                    onChange={(e) => setNuevaValorEstimado(e.target.value)}
                    placeholder="0"
                    aria-label={tr('Valor estimado', 'Estimated value')}
                    className="flex-1 bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  />
                  <select
                    value={nuevaMoneda}
                    onChange={(e) => setNuevaMoneda(e.target.value as 'COP' | 'USD')}
                    aria-label={tr('Moneda', 'Currency')}
                    className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  >
                    <option value="COP">COP</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block"><span className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Vendedor / comisionista', 'Salesperson / commission agent')}</span><input value={newVendedor} onChange={(event) => setNewVendedor(event.target.value)} placeholder={tr('Nombre', 'Name')} className="w-full rounded border border-slate-200 bg-slate-50/50 p-2 text-slate-900" /></label>
                <label className="block"><span className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Comisión %', 'Commission %')}</span><input type="number" min="0" max="100" step="0.1" value={newCommissionPercent} onChange={(event) => setNewCommissionPercent(event.target.value)} placeholder="0" className="w-full rounded border border-slate-200 bg-slate-50/50 p-2 text-slate-900" /></label>
              </div>
              {Number(nuevaValorEstimado) > 0 && Number(newCommissionPercent) > 0 && <p className="rounded-lg bg-blue-50 px-3 py-2 text-[10px] text-blue-700">{tr('Comisión estimada:', 'Estimated commission:')} {new Intl.NumberFormat('es-CO', { style: 'currency', currency: nuevaMoneda, maximumFractionDigits: 0 }).format(Number(nuevaValorEstimado) * Number(newCommissionPercent) / 100)}</p>}
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> {tr('Crear', 'Create')}
              </button>
            </form>

            <div className="lg:col-span-8 space-y-2">
              {/* Selector de vista del pipeline */}
              <div className="flex items-center gap-1.5 pb-1">
                <span className="text-[10px] font-mono uppercase text-slate-400 mr-1">{tr('Vista:', 'View:')}</span>
                {([['lista', 'Lista', 'List'], ['kanban', 'Por estado', 'By status'], ['origen', 'Por origen', 'By source']] as const).map(([v, labelEs, labelEn]) => (
                  <button
                    key={v}
                    onClick={() => setPipelineView(v)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${pipelineView === v ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                  >
                    {tr(labelEs, labelEn)}
                  </button>
                ))}
                {pipelineView !== 'lista' && <span className="text-[10px] text-slate-400 ml-1">{tr('agrupadas por', 'grouped by')} {pipelineView === 'kanban' ? tr('etapa del pipeline', 'pipeline stage') : tr('canal de origen', 'source channel')}</span>}
              </div>
              {oportunidades.length === 0 && !loading && (
                <p className="text-[#8a8377] text-xs font-mono text-center py-10">{tr('Sin oportunidades todavía.', 'No opportunities yet.')}</p>
              )}
              {(() => {
                const stageIndex = (e: string) => { const i = PIPELINE_STAGES.indexOf(e as EstadoOportunidad); return i < 0 ? 99 : i; };
                const displayedOpps = pipelineView === 'lista'
                  ? oportunidades
                  : [...oportunidades].sort((a, b) => pipelineView === 'origen'
                    ? String(a.canal_origen || 'otro').localeCompare(String(b.canal_origen || 'otro'))
                    : stageIndex(a.estado) - stageIndex(b.estado));
                return displayedOpps.map((o) => {
                const srv = o.servicio_id ? servicios.find((s) => s.id === o.servicio_id) : null;
                const valor = o.valor_estimado ?? null;
                let margen: { abs: number; pct: number; color: string } | null = null;
                if (srv && valor != null && valor > 0) {
                  const abs = valor - srv.costo_unitario;
                  const pct = (abs / valor) * 100;
                  const color = pct >= 50 ? '#a8c98a' : pct >= 20 ? '#c9a961' : '#c97a61';
                  margen = { abs, pct, color };
                }
                const fmt = (n: number, m: 'COP' | 'USD') =>
                  m === 'USD'
                    ? `US$ ${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
                    : `$ ${n.toLocaleString('es-CO', { maximumFractionDigits: 0 })}`;
                // Clasificación Hot/Warm/Cold (marco del skill de prospecting): Hot >=70,
                // Warm 40-69, Cold <40. Usa `probabilidad`, que se llena sola con el
                // score_potencial del análisis de contenido que originó el lead (si vino
                // de ahí) o manualmente por el equipo.
                const tier = o.probabilidad == null
                  ? null
                  : o.probabilidad >= 70
                    ? { label: 'Hot', color: 'var(--danger)' }
                    : o.probabilidad >= 40
                      ? { label: 'Warm', color: 'var(--warning)' }
                      : { label: 'Cold', color: 'var(--muted)' };
                return (
                  <div key={o.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[160px]">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          {o.nombre_contacto}
                          {tier && (
                            <span
                              className="text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border"
                              style={{ color: tier.color, borderColor: `${tier.color}66` }}
                              title={tr(`Score/probabilidad: ${o.probabilidad}`, `Score/probability: ${o.probabilidad}`)}
                            >
                              {tier.label}
                            </span>
                          )}
                        </div>
                        <div className="text-[#8a8377] font-mono text-[10px]">
                          {o.empresa || tr('Sin empresa', 'No company')} · {o.canal_origen}{o.telefono ? ` · ${o.telefono}` : ''}
                        </div>
                        {o.confirmada === false && (
                          <div className="mt-1.5 space-y-1.5">
                            <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5 leading-snug">
                              {tr('Extraída por IA de un correo. Verifica que sea real antes de confirmarla; hasta entonces no se usa en métricas ni en el asistente.', 'Extracted by AI from an email. Check that it is real before confirming it; until then it is not used in metrics or by the assistant.')}
                            </p>
                            <button
                              onClick={() => handleConfirmarOportunidad(o)}
                              className="text-[10px] font-mono px-2 py-1 rounded border flex items-center gap-1 text-amber-700 border-amber-500/40 hover:bg-amber-500/10"
                            >
                              <CheckCircle2 className="w-3 h-3" /> {tr('Confirmar oportunidad', 'Confirm opportunity')}
                            </button>
                          </div>
                        )}
                        {(srv || valor != null) && (
                          <div className="text-slate-500 font-mono text-[10px] mt-1">
                            {srv && <span className="text-blue-600">{srv.nombre}</span>}
                            {srv && valor != null && ' · '}
                            {valor != null && o.moneda && <span>{fmt(valor, o.moneda)}</span>}
                          </div>
                        )}
                      </div>
                      {margen && (
                        <div
                          className="text-right font-mono text-[10px] px-2 py-1 rounded border"
                          style={{ color: margen.color, borderColor: `${margen.color}66`, background: 'rgba(255,255,255,0.02)' }}
                          title={tr(`Margen bruto estimado: ${fmt(margen.abs, o.moneda || 'COP')}`, `Estimated gross margin: ${fmt(margen.abs, o.moneda || 'COP')}`)}
                        >
                          <div className="font-bold">{margen.pct.toFixed(0)}%</div>
                          <div className="text-[9px] opacity-80">{tr('margen', 'margin')}</div>
                        </div>
                      )}
                      {o.fuente_url && (
                        <a href={o.fuente_url} target="_blank" rel="noreferrer" className="text-blue-600 flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" /> {tr('ver', 'view')}
                        </a>
                      )}
                      {o.sitio_web && (
                        <a href={/^https?:\/\//i.test(o.sitio_web) ? o.sitio_web : `https://${o.sitio_web}`} target="_blank" rel="noreferrer" className="text-emerald-600 flex items-center gap-1" title={tr('Sitio web del lead', 'Lead website')}>
                          <ExternalLink className="w-3 h-3" /> {tr('web', 'web')}
                        </a>
                      )}
                      <select
                        value={o.estado}
                        onChange={(e) => handleChangeEstado(o, e.target.value as EstadoOportunidad)}
                        className="bg-slate-50/60 border border-slate-200 rounded px-2 py-1 text-slate-500 font-mono text-[10px]"
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s} value={s}>{tr(...ESTADO_OPORTUNIDAD_LABEL[s])}</option>
                        ))}
                      </select>
                      <select
                        value={o.canal_origen}
                        onChange={(e) => handleChangeCanal(o, e.target.value as Oportunidad['canal_origen'])}
                        aria-label={tr(`Canal de ${o.nombre_contacto}`, `Channel for ${o.nombre_contacto}`)}
                        className="bg-slate-50/60 border border-slate-200 rounded px-2 py-1 text-slate-500 font-mono text-[10px]"
                      >
                        {(channels.length ? channels : [{ slug: o.canal_origen, label: o.canal_origen } as AcquisitionChannel]).map((channel) => (
                          <option key={channel.slug} value={channel.slug}>{channel.label}</option>
                        ))}
                      </select>
                      <button onClick={() => handleDelete(o.id)} className="text-red-600 hover:text-[#e08970]">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                    <label className="text-[9px] font-mono uppercase text-slate-500">{tr('Vendedor', 'Salesperson')}<input defaultValue={o.vendedor || ''} onBlur={(event) => handleCommercialUpdate(o, { vendedor: event.target.value.trim() || null })} className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs normal-case text-slate-900" /></label>
                    <label className="text-[9px] font-mono uppercase text-slate-500">{tr('Comisión %', 'Commission %')}<input type="number" min="0" max="100" step="0.1" defaultValue={o.comision_porcentaje ?? ''} onBlur={(event) => handleCommercialUpdate(o, { comision_porcentaje: event.target.value ? Number(event.target.value) : null })} className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900" /></label>
                    <div className="text-[9px] font-mono uppercase text-slate-500">{tr('Comisión calculada', 'Calculated commission')}<p className="mt-1 text-sm font-bold normal-case text-slate-900">{o.comision_valor != null ? fmt(Number(o.comision_valor), o.moneda || 'COP') : '—'}</p></div>
                  </div>

                  {o.telefono && (
                    <div className="flex gap-2">
                      <input
                        value={whatsappDrafts[o.id] || ''}
                        onChange={(e) => setWhatsappDrafts({ ...whatsappDrafts, [o.id]: e.target.value })}
                        placeholder={tr('Escribe un mensaje de WhatsApp...', 'Write a WhatsApp message...')}
                        className="flex-1 bg-slate-50/50 border border-slate-200 p-1.5 rounded text-slate-900"
                      />
                      <button
                        onClick={() => handleSendWhatsapp(o.id)}
                        disabled={sendingWhatsapp === o.id || !whatsappDrafts[o.id]?.trim()}
                        className="px-2.5 py-1.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 rounded flex items-center gap-1 disabled:opacity-40"
                      >
                        <Send className="w-3 h-3" /> {sendingWhatsapp === o.id ? tr('Enviando...', 'Sending...') : tr('Enviar', 'Send')}
                      </button>
                    </div>
                  )}

                  {/* Apollo + Playbook */}
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono uppercase text-[#8a8377]">
                        {o.apollo_enriched_at ? tr(`Enriquecido con Apollo · ${new Date(o.apollo_enriched_at).toLocaleString(intlLocale(locale))}`, `Enriched with Apollo · ${new Date(o.apollo_enriched_at).toLocaleString(intlLocale(locale))}`) : tr('Enriquecer con Apollo + generar playbook de contacto', 'Enrich with Apollo + generate contact playbook')}
                      </span>
                      {o.playbook_generated_at && (
                        <button
                          onClick={() => setExpandedPlaybookId(expandedPlaybookId === o.id ? null : o.id)}
                          className="text-[9px] font-mono text-blue-600 uppercase hover:text-[#e8c481]"
                        >
                          {expandedPlaybookId === o.id ? tr('Ocultar playbook', 'Hide playbook') : tr('Ver playbook', 'View playbook')}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <input
                        value={getEnrichInput(o.id).linkedin_url}
                        onChange={(e) => setEnrichInput(o.id, { linkedin_url: e.target.value })}
                        placeholder={tr('LinkedIn URL (opcional)', 'LinkedIn URL (optional)')}
                        className="bg-slate-50/50 border border-slate-200 p-1.5 rounded text-slate-900 text-[11px]"
                      />
                      <input
                        value={getEnrichInput(o.id).dominio}
                        onChange={(e) => setEnrichInput(o.id, { dominio: e.target.value })}
                        placeholder={tr('Dominio empresa (opcional)', 'Company domain (optional)')}
                        className="bg-slate-50/50 border border-slate-200 p-1.5 rounded text-slate-900 text-[11px]"
                      />
                      <button
                        onClick={() => handleEnrichApollo(o)}
                        disabled={enrichingId === o.id}
                        className="px-2.5 py-1.5 bg-blue-50 border border-blue-500/40 text-blue-600 rounded text-[10px] font-mono flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        <Zap className="w-3 h-3" /> {enrichingId === o.id ? tr('Procesando...', 'Processing...') : 'Apollo + Playbook'}
                      </button>
                    </div>
                    <textarea
                      value={getEnrichInput(o.id).contexto}
                      onChange={(e) => setEnrichInput(o.id, { contexto: e.target.value })}
                      placeholder={tr('Contexto de la publicación / comentario original (opcional pero muy recomendado)', 'Context of the original post / comment (optional but highly recommended)')}
                      rows={2}
                      className="w-full bg-slate-50/50 border border-slate-200 p-1.5 rounded text-slate-900 text-[11px] font-mono"
                    />

                    {expandedPlaybookId === o.id && o.playbook_generated_at && (
                      <div className="space-y-2 pt-2">
                        {o.siguiente_accion && (
                          <PlaybookCard label={tr('Plan de acción', 'Action plan')} text={o.siguiente_accion} onCopy={copyToClipboard} accent="#c9a961" />
                        )}
                        {o.playbook_email && (
                          <PlaybookCard label={tr('Correo en frío', 'Cold email')} text={o.playbook_email} onCopy={copyToClipboard} accent="#a8c98a" />
                        )}
                        {o.playbook_linkedin_conectar && o.playbook_linkedin_nota && (
                          <PlaybookCard label={tr('LinkedIn · Nota de conexión', 'LinkedIn · Connection note')} text={o.playbook_linkedin_nota} onCopy={copyToClipboard} accent="#7ab5c9" />
                        )}
                        {o.playbook_linkedin_mensaje && (
                          <PlaybookCard label={o.playbook_linkedin_conectar ? tr('LinkedIn · Mensaje tras conectar', 'LinkedIn · Message after connecting') : 'LinkedIn · DM'} text={o.playbook_linkedin_mensaje} onCopy={copyToClipboard} accent="#7ab5c9" />
                        )}
                        {o.playbook_whatsapp_mensaje ? (
                          <PlaybookCard label="WhatsApp" text={o.playbook_whatsapp_mensaje} onCopy={copyToClipboard} accent="#a8c98a" />
                        ) : (
                          <p className="text-[10px] font-mono text-[#8a8377]">{tr('Apollo no devolvió teléfono → sin mensaje de WhatsApp.', 'Apollo did not return a phone number → no WhatsApp message.')}</p>
                        )}
                        {o.apollo_data && (
                          <details className="text-[10px] font-mono text-[#8a8377]">
                            <summary className="cursor-pointer hover:text-slate-500">{tr('Ver datos crudos de Apollo', 'View raw Apollo data')}</summary>
                            <pre className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded overflow-x-auto max-h-64 text-[10px]">{JSON.stringify(o.apollo_data, null, 2)}</pre>
                          </details>
                        )}
                      </div>
                    )}
                  </div>
                  </div>
                );
              });
              })()}
            </div>
          </div>
          </div>
        )}

        {tab === 'citas' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleBookCita} className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs h-fit">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                <CalendarPlus className="w-3.5 h-3.5" /> {tr('Agendar cita de diagnóstico', 'Schedule diagnostic appointment')}
              </h3>
              <input
                value={bookNombre}
                onChange={(e) => setBookNombre(e.target.value)}
                placeholder={tr('Nombre del prospecto', 'Prospect name')}
                required
                className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
              />
              <input
                type="email"
                value={bookEmail}
                onChange={(e) => setBookEmail(e.target.value)}
                placeholder={tr('Email (recibe invitación de Calendar)', 'Email (receives Calendar invitation)')}
                className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
              />
              <input
                value={bookTelefono}
                onChange={(e) => setBookTelefono(e.target.value)}
                placeholder={tr('WhatsApp (opcional)', 'WhatsApp (optional)')}
                className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
              />
              <select
                value={bookOportunidadId}
                onChange={(e) => setBookOportunidadId(e.target.value)}
                className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
              >
                <option value="">{tr('Sin vincular a oportunidad', 'Not linked to an opportunity')}</option>
                {oportunidades.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre_contacto}{o.empresa ? ` · ${o.empresa}` : ''}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={bookFecha}
                onChange={(e) => setBookFecha(e.target.value)}
                required
                className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
              />
              <div className="flex items-center gap-2">
                <label className="text-[#8a8377] font-mono text-[10px]">{tr('Duración (min)', 'Duration (min)')}</label>
                <input
                  type="number"
                  min={15}
                  step={15}
                  value={bookDuracion}
                  onChange={(e) => setBookDuracion(Number(e.target.value))}
                  className="w-20 bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <textarea
                value={bookNotas}
                onChange={(e) => setBookNotas(e.target.value)}
                rows={3}
                placeholder={tr('Notas / agenda de la reunión (opcional)', 'Notes / meeting agenda (optional)')}
                className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
              />
              <button
                type="submit"
                disabled={booking}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> {booking ? tr('Creando evento...', 'Creating event...') : tr('Agendar y crear Google Meet', 'Schedule and create Google Meet')}
              </button>
              <p className="text-[9px] text-[#8a8377] font-mono leading-relaxed">
                {tr('Se crea el evento en el Google Calendar del equipo de Ferova, se genera un link de Meet y se envía la invitación al email del prospecto.', 'The event is created in the Ferova team Google Calendar, a Meet link is generated and the invitation is sent to the prospect\'s email.')}
              </p>
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <p className="text-[9px] text-slate-500 font-mono leading-relaxed">
                  {tr('También reconoce reservas hechas desde tu link público y crea prospecto + oportunidad en pipeline.', 'It also recognizes bookings made from your public link and creates a prospect + opportunity in the pipeline.')}
                </p>
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                  <label className="block text-[10px] font-mono text-slate-600">{tr('Tu link público de reservas', 'Your public booking link')}
                    <input value={bookingLink} onChange={(event) => setBookingLink(event.target.value)} placeholder="https://calendar.app.google/..." className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-900" />
                  </label>
                  <div className="flex items-center justify-between gap-2"><p className="text-[9px] text-slate-500">{tr('Se guarda solo para tu cuenta; conecta Google para consultar sus reservas.', 'Saved only for your account; connect Google to check its bookings.')}</p><button type="button" onClick={() => void saveBookingLink()} disabled={savingBookingLink} className="shrink-0 rounded bg-blue-600 px-2 py-1.5 text-[10px] font-bold text-white disabled:opacity-50">{savingBookingLink ? tr('Guardando…', 'Saving…') : tr('Guardar link', 'Save link')}</button></div>
                  <button type="button" onClick={() => { if (embedded) saveGoogleLinkReturnTab(`crm-${tab}`); void linkGoogleIdentity(); }} className="w-full rounded border border-blue-200 bg-blue-50 px-2 py-2 text-[10px] font-bold text-blue-700 hover:bg-blue-100">{getAccessToken() ? tr('Google Workspace conectado · Reautorizar', 'Google Workspace connected · Reauthorize') : tr('Conectar Google Calendar y Drive', 'Connect Google Calendar and Drive')}</button>
                  {bookingLink && <a href={bookingLink} target="_blank" rel="noreferrer" className="block truncate text-[10px] font-mono text-blue-600 hover:underline">{tr('Abrir mi página de reservas', 'Open my booking page')}</a>}
                </div>
                <button
                  type="button"
                  onClick={handleSyncBookingLink}
                  disabled={syncingBookings}
                  className="w-full bg-emerald-50 border border-emerald-100 text-emerald-700 font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingBookings ? 'animate-spin' : ''}`} />
                  {syncingBookings ? tr('Buscando reservas...', 'Searching for bookings...') : tr('Buscar reservas nuevas', 'Find new bookings')}
                </button>
                {bookingCandidates && bookingCandidates.length > 0 && (
                  <div className="border border-emerald-200 rounded-lg p-3 space-y-2 bg-emerald-50/40">
                    <p className="text-[9px] text-slate-600 font-mono uppercase tracking-wider">{tr('Elige cuáles traer a Citas', 'Choose which to bring into Appointments')} ({selectedCandidateIds.size}/{bookingCandidates.length})</p>
                    <div className="max-h-56 overflow-y-auto space-y-1.5">
                      {bookingCandidates.map((c) => (
                        <label key={c.event_id} className="flex items-start gap-2 bg-white border border-slate-200 rounded p-2 cursor-pointer">
                          <input type="checkbox" className="mt-0.5" checked={selectedCandidateIds.has(c.event_id)} onChange={() => toggleCandidateSelection(c.event_id)} />
                          <span className="flex-1 min-w-0">
                            <span className="block font-semibold text-slate-900 truncate">{c.nombre}</span>
                            <span className="block text-[9px] text-slate-500 font-mono">
                              {new Date(c.fecha_hora).toLocaleString(intlLocale(locale))} · {c.duracion_min} min{c.ya_paso ? tr(' · ya pasó', ' · already past') : ''}{c.email ? ` · ${c.email}` : ''}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={handleImportSelectedCandidates} disabled={importingCandidates || selectedCandidateIds.size === 0} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded text-[11px] disabled:opacity-50">
                        {importingCandidates ? tr('Importando...', 'Importing...') : tr(`Importar seleccionadas (${selectedCandidateIds.size})`, `Import selected (${selectedCandidateIds.size})`)}
                      </button>
                      <button type="button" onClick={() => setBookingCandidates(null)} className="px-3 py-2 rounded border border-slate-200 text-slate-600 text-[11px] font-semibold hover:bg-slate-50">
                        {tr('Cancelar', 'Cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 space-y-2">
              {citas.length === 0 && !loading && (
                <p className="text-[#8a8377] text-xs font-mono text-center py-10">{tr('Sin citas agendadas todavía.', 'No appointments scheduled yet.')}</p>
              )}
              {citas.map((c) => (
                <div key={c.id} className={`bg-white border rounded-lg p-4 flex flex-wrap items-center gap-3 text-xs ${c.estado === 'cancelada' ? 'border-slate-200 opacity-60' : 'border-slate-200'}`}>
                  <div className="flex-1 min-w-[160px]">
                    <div className="font-semibold text-slate-900">{c.nombre_prospecto}</div>
                    <div className="text-[#8a8377] font-mono text-[10px]">
                      {new Date(c.fecha_hora).toLocaleString(intlLocale(locale))} · {c.duracion_min} min
                      {c.email_prospecto ? ` · ${c.email_prospecto}` : ''}
                    </div>
                  </div>
                  <span className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded border ${
                    c.estado === 'cancelada'
                      ? 'bg-rose-500/10 text-red-600 border-rose-500/30'
                      : 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                  }`}>
                    {ESTADO_CITA_LABEL[c.estado] ? tr(...ESTADO_CITA_LABEL[c.estado]) : c.estado}
                  </span>
                  {c.es_pagada && <span className="text-[10px] font-mono text-emerald-600">{tr('Pagada', 'Paid')}</span>}
                  {c.meet_link && c.estado !== 'cancelada' && (
                    <a href={c.meet_link} target="_blank" rel="noreferrer" className="text-blue-600 flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" /> {tr('unirse', 'join')}
                    </a>
                  )}
                  {c.estado !== 'cancelada' && (
                    <button
                      onClick={() => handleCancelCita(c.id)}
                      disabled={cancellingId === c.id}
                      className="text-red-600 hover:text-[#e08970] flex items-center gap-1 text-[10px] font-mono disabled:opacity-40"
                    >
                      <XCircle className="w-3.5 h-3.5" /> {cancellingId === c.id ? tr('Cancelando...', 'Canceling...') : tr('Cancelar', 'Cancel')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}


        {tab === 'contenido' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {(autoEnriching || autoEnrichNotice) && (
              <div className="lg:col-span-12 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs flex items-center gap-2">
                {autoEnriching ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                    <span className="text-blue-700">{tr('Score alto detectado — enriqueciendo con Apollo y preparando el playbook de contacto...', 'High score detected — enriching with Apollo and preparing the contact playbook...')}</span>
                  </>
                ) : (
                  <span className="text-blue-700">{autoEnrichNotice}</span>
                )}
              </div>
            )}
            <div className="lg:col-span-12 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" /> {tr('Buscar publicaciones públicas de LinkedIn', 'Search public LinkedIn posts')}
              </h3>
              <p className="text-[#8a8377] font-mono text-[10px] leading-relaxed">
                {tr('Funciona igual que Reddit: busca automáticamente señales públicas relacionadas con servicios de Ferova. Luego eliges qué resultado analizar y guardar.', 'Works like Reddit: it automatically searches for public signals related to Ferova services. Then you choose which result to analyze and save.')}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_130px_90px_150px] gap-2">
                <input
                  value={liInput}
                  onChange={(e) => setLiInput(e.target.value)}
                  placeholder={tr('SEO, Shopify, automatización IA', 'SEO, Shopify, AI automation')}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900 font-mono"
                />
                <select value={liTimeframe} onChange={(e) => setLiTimeframe(e.target.value as any)} className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900">
                  <option value="day">{tr('Último día', 'Last day')}</option>
                  <option value="week">{tr('Semana', 'Week')}</option>
                  <option value="month">{tr('Mes', 'Month')}</option>
                  <option value="year">{tr('Año', 'Year')}</option>
                  <option value="all">{tr('Siempre', 'Always')}</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={liLimit}
                  onChange={(e) => setLiLimit(Math.max(1, Math.min(30, Number(e.target.value) || 12)))}
                  className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
                <button
                  onClick={handleSearchLinkedIn}
                  disabled={searchingLi}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Search className={`w-3.5 h-3.5 ${searchingLi ? 'animate-pulse' : ''}`} /> {searchingLi ? tr('Buscando...', 'Searching...') : tr('Buscar LinkedIn', 'Search LinkedIn')}
                </button>
              </div>
              {liWarning && (
                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2 leading-relaxed">{liWarning}</p>
              )}
              {liResults.length > 0 && (
                <div className="pt-2 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto">
                  <p className="md:col-span-2 text-[9px] font-mono uppercase text-[#8a8377]">{liResults.length} {tr('resultados públicos', 'public results')}</p>
                  {liResults.map((result) => (
                    <div key={result.id} className="bg-slate-50/50 border border-slate-200 rounded p-3 space-y-1.5">
                      <a href={result.url} target="_blank" rel="noreferrer" className="text-slate-900 hover:text-blue-600 font-semibold text-[11px] leading-snug block">
                        {result.title}
                      </a>
                      {result.author && <p className="text-[9px] font-mono text-blue-600">{result.author}</p>}
                      {result.snippet && <p className="text-[10px] text-slate-500 line-clamp-3">{result.snippet}</p>}
                      <button
                        onClick={() => handleAnalyzeLinkedInResult(result)}
                        disabled={analyzingPostId === result.id}
                        className="w-full mt-1 px-2 py-1 bg-blue-50 border border-blue-500/40 text-blue-600 rounded text-[10px] font-mono flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        <Sparkles className="w-2.5 h-2.5" /> {analyzingPostId === result.id ? tr('Evaluando...', 'Evaluating...') : tr('Evaluar intención', 'Evaluate intent')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-12 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" /> {tr('Buscar hilos de Reddit por palabras clave', 'Search Reddit threads by keywords')}
              </h3>
              <p className="text-[#8a8377] font-mono text-[10px] leading-relaxed">
                {tr('Busca en varios subreddits a la vez. Deja subreddits vacío para buscar en todo Reddit. Palabras clave por defecto están alineadas a servicios de Ferova.', 'Search several subreddits at once. Leave subreddits empty to search all of Reddit. Default keywords are aligned with Ferova services.')}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  <label className="text-[9px] font-mono text-[#8a8377] uppercase">{tr('Palabras clave (separadas por coma)', 'Keywords (comma-separated)')}</label>
                  <input
                    value={kwInput}
                    onChange={(e) => setKwInput(e.target.value)}
                    placeholder="SEO, GEO, ecommerce"
                    className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-mono text-[#8a8377] uppercase">{tr('Subreddits (opcional, separados por coma)', 'Subreddits (optional, comma-separated)')}</label>
                  <input
                    value={kwSubs}
                    onChange={(e) => setKwSubs(e.target.value)}
                    placeholder="SEO, digitalmarketing, ecommerce"
                    className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <select value={kwSort} onChange={(e) => setKwSort(e.target.value as any)} className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900">
                  <option value="new">{tr('Nuevos', 'New')}</option>
                  <option value="relevance">{tr('Relevancia', 'Relevance')}</option>
                  <option value="hot">Hot</option>
                  <option value="top">Top</option>
                  <option value="comments">{tr('Más comentarios', 'Most comments')}</option>
                </select>
                <select value={kwTimeframe} onChange={(e) => setKwTimeframe(e.target.value as any)} className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900">
                  <option value="day">{tr('Último día', 'Last day')}</option>
                  <option value="week">{tr('Semana', 'Week')}</option>
                  <option value="month">{tr('Mes', 'Month')}</option>
                  <option value="year">{tr('Año', 'Year')}</option>
                  <option value="all">{tr('Siempre', 'Always')}</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={kwLimit}
                  onChange={(e) => setKwLimit(Math.max(1, Math.min(50, Number(e.target.value) || 20)))}
                  className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
                <button
                  onClick={handleSearchRedditKw}
                  disabled={searchingKw}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Search className={`w-3.5 h-3.5 ${searchingKw ? 'animate-pulse' : ''}`} /> {searchingKw ? tr('Buscando...', 'Searching...') : tr('Buscar', 'Search')}
                </button>
              </div>
              {kwWarning && (
                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2 leading-relaxed">{kwWarning}</p>
              )}
              {kwPosts.length > 0 && (
                <div className="pt-2 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[520px] overflow-y-auto">
                  <p className="md:col-span-2 text-[9px] font-mono uppercase text-[#8a8377]">{kwPosts.length} {tr('resultados', 'results')}</p>
                  {kwPosts.map((p) => (
                    <div key={p.id} className="bg-slate-50/50 border border-slate-200 rounded p-3 space-y-1.5">
                      <a href={p.url} target="_blank" rel="noreferrer" className="text-slate-900 hover:text-blue-600 font-semibold text-[11px] leading-snug block">
                        {p.title}
                      </a>
                      <div className="flex items-center gap-3 text-[9px] font-mono text-[#8a8377] flex-wrap">
                        <span className="text-blue-600">r/{p.subreddit}</span>
                        <span>u/{p.author}</span>
                        <span>▲ {p.score}</span>
                        <span className="flex items-center gap-0.5"><MessageSquare className="w-2.5 h-2.5" /> {p.num_comments}</span>
                      </div>
                      {p.selftext && <p className="text-[10px] text-slate-500 line-clamp-3">{p.selftext.slice(0, 220)}{p.selftext.length > 220 ? '…' : ''}</p>}
                      <button
                        onClick={() => handleAnalyzeRedditPost(p)}
                        disabled={analyzingPostId === p.id}
                        className="w-full mt-1 px-2 py-1 bg-blue-50 border border-blue-500/40 text-blue-600 rounded text-[10px] font-mono flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        <Sparkles className="w-2.5 h-2.5" /> {analyzingPostId === p.id ? tr('Evaluando...', 'Evaluating...') : tr('Evaluar intención', 'Evaluate intent')}
                      </button>
                      <RedditCommentability post={p} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleAnalyzeContenido} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs h-fit">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> {tr('Analizar publicación', 'Analyze post')}
              </h3>
              <p className="text-[#8a8377] font-mono text-[10px] leading-relaxed">
                {tr('Pegá el link y el texto de una publicación de LinkedIn o Reddit. La IA la puntúa (0-100), explica por qué y redacta un comentario sugerido para que lo publiques manualmente.', 'Paste the link and text of a LinkedIn or Reddit post. The AI scores it (0-100), explains why and drafts a suggested comment for you to post manually.')}
              </p>
              <div className="flex gap-2">
                <div>
                  <label htmlFor="ana-plataforma" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Plataforma', 'Platform')}</label>
                  <select
                    id="ana-plataforma"
                    value={anaPlataforma}
                    onChange={(e) => setAnaPlataforma(e.target.value as 'linkedin' | 'reddit')}
                    className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  >
                    <option value="linkedin">LinkedIn</option>
                    <option value="reddit">Reddit</option>
                  </select>
                </div>
                <div className="flex-1">
                  <label htmlFor="ana-autor" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Autor (opcional)', 'Author (optional)')}</label>
                  <input
                    id="ana-autor"
                    value={anaAutor}
                    onChange={(e) => setAnaAutor(e.target.value)}
                    placeholder={tr('Nombre del autor', 'Author name')}
                    className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ana-url" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('URL de la publicación', 'Post URL')}</label>
                <input
                  id="ana-url"
                  value={anaUrl}
                  onChange={(e) => setAnaUrl(e.target.value)}
                  placeholder="https://..."
                  required
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="ana-texto" className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Texto de la publicación', 'Post text')}</label>
                <textarea
                  id="ana-texto"
                  value={anaTexto}
                  onChange={(e) => setAnaTexto(e.target.value)}
                  rows={8}
                  placeholder={tr('Pegá acá el texto completo de la publicación...', 'Paste the full text of the post here...')}
                  required
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900 font-mono text-[11px] leading-relaxed"
                />
              </div>
              <button
                type="submit"
                disabled={analyzing}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" /> {analyzing ? tr('Evaluando...', 'Evaluating...') : tr('Evaluar y guardar', 'Evaluate and save')}
              </button>
            </form>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs h-fit">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> {tr('Traer hilos de un subreddit', 'Fetch threads from a subreddit')}
              </h3>
              <p className="text-[#8a8377] font-mono text-[10px] leading-relaxed">
                {tr('Escribe el nombre de una comunidad (ej.', 'Enter the name of a community (e.g.')} <span className="text-blue-600">SEO</span>, <span className="text-blue-600">digitalmarketing</span>, <span className="text-blue-600">{tr('emprendedores', 'entrepreneurs')}</span>{tr('). Traemos los hilos más recientes/populares y podés analizar cualquiera con un click.', '). We fetch the newest/most popular threads and you can analyze any of them with one click.')}
              </p>
              <div className="flex gap-2">
                <span className="bg-slate-50/50 border border-r-0 border-slate-200 p-2 rounded-l text-[#8a8377] font-mono">r/</span>
                <input
                  value={subInput}
                  onChange={(e) => setSubInput(e.target.value)}
                  placeholder="SEO"
                  className="flex-1 bg-slate-50/50 border border-slate-200 border-l-0 p-2 rounded-r text-slate-900 font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={subListing}
                  onChange={(e) => setSubListing(e.target.value as any)}
                  className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                >
                  <option value="new">{tr('Nuevos', 'New')}</option>
                  <option value="hot">Hot</option>
                  <option value="top">Top</option>
                  <option value="rising">Rising</option>
                </select>
                {subListing === 'top' ? (
                  <select
                    value={subTimeframe}
                    onChange={(e) => setSubTimeframe(e.target.value as any)}
                    className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  >
                    <option value="day">{tr('Hoy', 'Today')}</option>
                    <option value="week">{tr('Semana', 'Week')}</option>
                    <option value="month">{tr('Mes', 'Month')}</option>
                    <option value="year">{tr('Año', 'Year')}</option>
                    <option value="all">{tr('Siempre', 'Always')}</option>
                  </select>
                ) : (
                  <div className="bg-slate-50/20 border border-dashed border-slate-200 p-2 rounded text-[#8a8377] font-mono text-[10px] text-center">—</div>
                )}
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={subLimit}
                  onChange={(e) => setSubLimit(Math.max(1, Math.min(50, Number(e.target.value) || 15)))}
                  className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
              </div>
              <button
                onClick={handleFetchSubreddit}
                disabled={fetchingSub}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Download className={`w-3.5 h-3.5 ${fetchingSub ? 'animate-pulse' : ''}`} /> {fetchingSub ? tr('Trayendo...', 'Fetching...') : tr('Traer hilos', 'Fetch threads')}
              </button>

              {subPosts.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-2 max-h-[520px] overflow-y-auto">
                  <p className="text-[9px] font-mono uppercase text-[#8a8377]">{subPosts.length} {tr('hilos', 'threads')} · r/{subPosts[0]?.subreddit}</p>
                  {subPosts.map((p) => (
                    <div key={p.id} className="bg-slate-50/50 border border-slate-200 rounded p-3 space-y-1.5">
                      <a href={p.url} target="_blank" rel="noreferrer" className="text-slate-900 hover:text-blue-600 font-semibold text-[11px] leading-snug block">
                        {p.title}
                      </a>
                      <div className="flex items-center gap-3 text-[9px] font-mono text-[#8a8377] flex-wrap">
                        <span>u/{p.author}</span>
                        <span>▲ {p.score}</span>
                        <span className="flex items-center gap-0.5"><MessageSquare className="w-2.5 h-2.5" /> {p.num_comments}</span>
                        <span>{Math.round(p.upvote_ratio * 100)}% ↑</span>
                        {p.link_flair_text && <span className="bg-blue-500/10 text-blue-600 px-1.5 rounded">{p.link_flair_text}</span>}
                        {!p.is_self && <span className="text-red-600">{tr('link externo', 'external link')}</span>}
                      </div>
                      {p.selftext && <p className="text-[10px] text-slate-500 line-clamp-3">{p.selftext.slice(0, 260)}{p.selftext.length > 260 ? '…' : ''}</p>}
                      <button
                        onClick={() => handleAnalyzeRedditPost(p)}
                        disabled={analyzingPostId === p.id}
                        className="w-full mt-1 px-2 py-1 bg-blue-50 border border-blue-500/40 text-blue-600 rounded text-[10px] font-mono flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        <Sparkles className="w-2.5 h-2.5" /> {analyzingPostId === p.id ? tr('Evaluando...', 'Evaluating...') : tr('Evaluar intención', 'Evaluate intent')}
                      </button>
                      <RedditCommentability post={p} />
                    </div>

                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-12 space-y-2">
              <h3 className="text-slate-500 font-mono uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200 pb-2">
                {tr('Historial analizado', 'Analyzed history')} ({contenido.length})
              </h3>
              {contenido.length === 0 && !loading && (
                <p className="text-[#8a8377] text-xs font-mono text-center py-10">
                  {tr('Sin contenido analizado todavía. Busca en LinkedIn/Reddit y analiza los resultados que tengan potencial.', 'No content analyzed yet. Search LinkedIn/Reddit and analyze the results that look promising.')}
                </p>
              )}
              {contenido.map((c) => (
                <div key={c.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <a href={c.url_publicacion} target="_blank" rel="noreferrer" className="text-blue-600 flex items-center gap-1 font-semibold">
                      <ExternalLink className="w-3 h-3" /> {c.plataforma} · {c.autor || tr('autor desconocido', 'unknown author')}
                    </a>
                    <span
                      className="text-[9px] font-mono uppercase px-2 py-0.5 rounded border"
                      style={{
                        color: (c.score_potencial ?? 0) >= 70 ? 'var(--success)' : (c.score_potencial ?? 0) >= 40 ? 'var(--warning)' : 'var(--muted)',
                        borderColor: (c.score_potencial ?? 0) >= 70 ? 'var(--success)' : (c.score_potencial ?? 0) >= 40 ? 'var(--warning)' : 'var(--line)',
                        backgroundColor: 'transparent',
                      }}
                    >
                      score {c.score_potencial ?? '-'}
                    </span>
                  </div>
                  {c.resumen && <p className="text-slate-500">{c.resumen}</p>}
                  {c.razon && <p className="text-[#8a8377] italic text-[11px]">{tr('Por qué:', 'Why:')} {c.razon}</p>}
                  {c.comentario_sugerido && (
                    <div className="bg-slate-50/50 border border-slate-200 rounded p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-mono uppercase text-[#8a8377]">{tr('Comentario sugerido:', 'Suggested comment:')}</span>
                        <button
                          onClick={() => copyToClipboard(c.comentario_sugerido || '')}
                          className="text-[9px] font-mono text-blue-600 hover:text-[#e8c481] uppercase"
                        >
                          {tr('Copiar', 'Copy')}
                        </button>
                      </div>
                      <p className="text-slate-900">{c.comentario_sugerido}</p>
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleMarkContenido(c, 'publicado_manual')}
                      className="px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 rounded text-[10px] font-mono"
                    >
                      {tr('Ya lo publiqué', 'I already posted it')}
                    </button>
                    <button
                      onClick={() => handleMarkContenido(c, 'descartado')}
                      className="px-2.5 py-1 bg-white/[0.03] border border-slate-200 text-[#8a8377] rounded text-[10px] font-mono"
                    >
                      {tr('Descartar', 'Discard')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'bot' && botConfig && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5" /> {tr('Estado del bot', 'Bot status')}
                  </h3>
                  <button
                    onClick={handleToggleBot}
                    className={`px-3 py-1 rounded font-mono text-[10px] font-bold uppercase ${
                      botConfig.bot_enabled
                        ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/40'
                        : 'bg-white/[0.03] text-[#8a8377] border border-slate-200'
                    }`}
                  >
                    {botConfig.bot_enabled ? tr('Activo', 'Active') : tr('Apagado', 'Off')}
                  </button>
                </div>
                <p className="text-[#8a8377] leading-relaxed">
                  {tr('Instancia de WhatsApp:', 'WhatsApp instance:')} <span className="text-slate-500 font-mono">{botConfig.instance_name}</span>. {tr('También puedes escribir "activar bot" / "apagar bot" desde el propio WhatsApp para controlarlo.', 'You can also type "activar bot" / "apagar bot" from WhatsApp itself to control it.')}
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-lg p-5 space-y-2 text-xs text-slate-700">
                <h3 className="text-blue-700 font-semibold flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> {tr('Conectar WhatsApp con QR automático', 'Connect WhatsApp with automatic QR')}
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  {tr('Cada cuenta tiene una instancia separada. Genera el QR aquí, escanéalo desde WhatsApp y el bot empezará a registrar prospectos, oportunidades, conversaciones y memoria.', 'Each account has a separate instance. Generate the QR here, scan it from WhatsApp and the bot will start recording prospects, opportunities, conversations and memory.')}
                </p>
                <button
                  onClick={handleConnectWhatsapp}
                  disabled={connectingWhatsapp}
                  className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${connectingWhatsapp ? 'animate-spin' : ''}`} />
                  {connectingWhatsapp ? tr('Generando QR...', 'Generating QR...') : whatsappQrSrc ? tr('Actualizar QR', 'Refresh QR') : tr('Generar QR de conexión', 'Generate connection QR')}
                </button>
                {whatsappQrSrc && (
                  <div className="rounded-2xl bg-white border border-blue-100 p-4 text-center space-y-2">
                    <img src={whatsappQrSrc} alt={tr('QR para conectar WhatsApp', 'QR to connect WhatsApp')} className="mx-auto h-48 w-48 rounded-xl border border-slate-200 object-contain" />
                    <p className="text-[10px] font-mono text-slate-500">{tr('Abre WhatsApp → Dispositivos vinculados → Vincular dispositivo.', 'Open WhatsApp → Linked devices → Link a device.')}</p>
                  </div>
                )}
                {whatsappQrError && (
                  <p className="rounded-xl border border-red-100 bg-red-50 p-3 text-[10px] font-mono text-red-600">
                    {whatsappQrError}
                  </p>
                )}
                {whatsappInstance && (
                  <div className="rounded-xl bg-white/70 border border-blue-100 p-3 text-[10px] font-mono text-slate-600 space-y-1">
                    <p>{tr('Instancia:', 'Instance:')} <span className="text-slate-900 break-all">{whatsappInstance.instance_name}</span></p>
                    <p>{tr('Estado:', 'Status:')} <span className="text-blue-700">{whatsappInstance.status}</span></p>
                    {whatsappInstance.last_error && <p className="text-red-600 break-words">{whatsappInstance.last_error}</p>}
                  </div>
                )}
              </div>

              <div className="bg-amber-50 border border-amber-100 rounded-lg p-5 space-y-2 text-xs text-slate-700">
                <h3 className="text-amber-700 font-semibold flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" /> {tr('Alerta de leads Hot por WhatsApp', 'Hot lead alert via WhatsApp')}
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  {tr('Si pones tu número aquí, te llega un WhatsApp automático cada vez que el análisis de contenido detecta un lead con score ≥ 70 (Hot) — no tienes que estar revisando el Pipeline.', 'If you enter your number here, you get an automatic WhatsApp every time content analysis detects a lead with a score ≥ 70 (Hot) — no need to keep checking the Pipeline.')}
                </p>
                <label htmlFor="notify-phone" className="block text-[10px] font-mono uppercase tracking-wider text-slate-500">{tr('Tu número (solo dígitos, con indicativo)', 'Your number (digits only, with country code)')}</label>
                <div className="flex gap-2">
                  <input
                    id="notify-phone"
                    value={notifyPhoneInput}
                    onChange={(e) => setNotifyPhoneInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="573001234567"
                    className="flex-1 bg-white border border-amber-200 p-2 rounded text-slate-900"
                  />
                  <button
                    onClick={handleSaveNotifyPhone}
                    disabled={savingNotifyPhone}
                    className="rounded-lg bg-amber-600 hover:bg-amber-700 px-4 text-white font-semibold disabled:opacity-50"
                  >
                    {savingNotifyPhone ? tr('Guardando...', 'Saving...') : tr('Guardar', 'Save')}
                  </button>
                </div>
                {notifyPhoneSaved && (
                  <p className="text-[10px] font-mono text-amber-700">{tr('✓ Alertas activas a', '✓ Alerts active for')} {notifyPhoneSaved}</p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">{tr('Prompt del bot', 'Bot prompt')}</h3>
                <textarea
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value)}
                  rows={6}
                  placeholder={tr('Ej: quiero que venda paquetes SEO y agende diagnósticos gratis...', 'E.g. I want it to sell SEO packages and book free diagnostics...')}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2.5 rounded text-slate-900"
                />
                <p className="text-[10px] text-slate-400">{tr('Escribe la idea con tus palabras y usa "Mejorar con IA" para convertirla en un prompt completo antes de guardar.', 'Write the idea in your own words and use "Improve with AI" to turn it into a full prompt before saving.')}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleAssistPrompt}
                    disabled={assistingPrompt}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold py-2 rounded disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> {assistingPrompt ? tr('Mejorando...', 'Improving...') : tr('Mejorar con IA', 'Improve with AI')}
                  </button>
                  <button
                    onClick={handleSavePrompt}
                    disabled={savingPrompt}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded disabled:opacity-50"
                  >
                    {savingPrompt ? tr('Guardando...', 'Saving...') : tr('Guardar prompt', 'Save prompt')}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <form onSubmit={handleAddKnowledge} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">{tr('Entrenar con nueva información', 'Train with new information')}</h3>
                <textarea
                  value={newKnowledge}
                  onChange={(e) => setNewKnowledge(e.target.value)}
                  rows={3}
                  placeholder={tr('Ej: Nuestros precios son... / Horario de atención... / Política de reembolsos...', 'E.g. Our prices are... / Business hours... / Refund policy...')}
                  required
                  className="w-full bg-slate-50/50 border border-slate-200 p-2.5 rounded text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAssistKnowledge}
                  disabled={assistingKnowledge}
                  className="w-full inline-flex items-center justify-center gap-1.5 border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold py-2 rounded disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {assistingKnowledge ? tr('Mejorando...', 'Improving...') : tr('Mejorar con IA', 'Improve with AI')}
                </button>
                <input
                  value={newKnowledgeSource}
                  onChange={(e) => setNewKnowledgeSource(e.target.value)}
                  placeholder={tr('Fuente (opcional, ej. \'Página de precios\')', 'Source (optional, e.g. \'Pricing page\')')}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingKnowledge}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> {savingKnowledge ? tr('Entrenando...', 'Training...') : tr('Agregar al conocimiento', 'Add to knowledge')}
                </button>
              </form>

              <div className="space-y-2">
                {knowledge.length === 0 && (
                  <p className="text-[#8a8377] text-xs font-mono text-center py-6">{tr('Sin conocimiento entrenado todavía.', 'No trained knowledge yet.')}</p>
                )}
                {knowledge.map((k) => (
                  <div key={k.id} className="bg-white border border-slate-200 rounded-lg p-3 flex items-start gap-3 text-xs">
                    <div className="flex-1">
                      <p className="text-slate-900">{k.content}</p>
                      {k.source && <span className="text-[#8a8377] font-mono text-[10px] block mt-1">{tr('Fuente:', 'Source:')} {k.source}</span>}
                    </div>
                    <button onClick={() => handleDeleteKnowledge(k.id)} className="text-red-600 hover:text-[#e08970] shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'resenas' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px]">
                <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5" /> {tr('Panel consolidado de reseñas', 'Consolidated reviews panel')}
                </h3>
                <p className="text-[10px] text-[#8a8377] font-mono mt-1 leading-relaxed">
                  {tr('Escanea Gmail con las fuentes configuradas y detecta reseñas nuevas. La IA extrae plataforma, calificación, texto y link para responder manualmente.', 'Scans Gmail with the configured sources and detects new reviews. AI extracts the platform, rating, text and link so you can reply manually.')}
                </p>
              </div>
              <button
                onClick={handleScanResenas}
                disabled={scanningResenas}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded text-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                {scanningResenas ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                {scanningResenas ? tr('Escaneando...', 'Scanning...') : tr('Buscar reseñas nuevas', 'Find new reviews')}
              </button>
              </div>

              <form onSubmit={handleAddReviewSource} className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> {tr('Fuentes y perfiles de reseñas', 'Review sources and profiles')}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={sourcePlatform}
                    onChange={(e) => {
                      setSourcePlatform(e.target.value);
                      if (!sourceName.trim()) setSourceName(e.target.value);
                    }}
                    className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  >
                    <option value="google">Google</option>
                    <option value="clutch">Clutch</option>
                    <option value="sortlist">Sortlist</option>
                    <option value="goodfirms">GoodFirms</option>
                    <option value="trustpilot">Trustpilot</option>
                    <option value="designrush">DesignRush</option>
                    <option value="otro">{tr('Otro', 'Other')}</option>
                  </select>
                  <input
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    placeholder={tr('Nombre visible', 'Display name')}
                    required
                    className="bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900"
                  />
                </div>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder={tr('Link del perfil/directorio donde respondes reseñas', 'Link to the profile/directory where you reply to reviews')}
                  required
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900 font-mono"
                />
                <input
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder={tr('Filtro Gmail opcional: from:... OR subject:review', 'Optional Gmail filter: from:... OR subject:review')}
                  className="w-full bg-slate-50/50 border border-slate-200 p-2 rounded text-slate-900 font-mono"
                />
                <button
                  type="submit"
                  disabled={savingSource}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> {savingSource ? tr('Guardando...', 'Saving...') : tr('Guardar fuente', 'Save source')}
                </button>
              </form>
            </div>

            {reviewSources.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                {reviewSources.map((source) => (
                  <div key={source.id} className="bg-slate-50/50 border border-slate-200 rounded p-3 text-xs space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] uppercase font-mono text-blue-600">{source.plataforma}</span>
                      <span className="text-slate-900 font-semibold truncate">{source.nombre}</span>
                      <button onClick={() => handleDeleteReviewSource(source.id)} className="ml-auto text-red-600 hover:text-[#e08970]">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <a href={source.profile_url} target="_blank" rel="noreferrer" className="text-[10px] font-mono text-emerald-600 hover:text-blue-600 flex items-center gap-1 truncate">
                      <ExternalLink className="w-3 h-3" /> {tr('Abrir perfil', 'Open profile')}
                    </a>
                    {source.gmail_query && <p className="text-[9px] font-mono text-[#8a8377] truncate">{source.gmail_query}</p>}
                  </div>
                ))}
              </div>
            )}
            {scanResult && (
              <p className="text-[11px] text-emerald-600 font-mono bg-emerald-500/5 border border-emerald-500/30 rounded p-2">{scanResult}</p>
            )}

            <div className="space-y-2">
              {resenas.length === 0 && !loading && (
                <p className="text-[#8a8377] text-xs font-mono text-center py-10">{tr('Sin reseñas detectadas todavía. Toca "Buscar reseñas nuevas".', 'No reviews detected yet. Click "Find new reviews".')}</p>
              )}
              {resenas.map((r) => (
                <div key={r.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="uppercase font-mono text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-500/40">
                      {r.plataforma}
                    </span>
                    {r.calificacion != null && (
                      <span className="font-mono text-[10px] text-[#e8c481] flex items-center gap-0.5">
                        <Star className="w-3 h-3 fill-[#e8c481]" /> {r.calificacion}/5
                      </span>
                    )}
                    {r.resenador && <span className="text-slate-500 font-mono text-[10px]">{tr('por', 'by')} {r.resenador}</span>}
                    <span className="text-[#8a8377] font-mono text-[10px] ml-auto">{new Date(r.detectada_en).toLocaleString(intlLocale(locale))}</span>
                    <span className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase border ${r.respondida ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/40' : 'bg-rose-500/15 text-red-600 border-rose-500/40'}`}>
                      {r.respondida ? tr('Respondida', 'Answered') : tr('Sin responder', 'Unanswered')}
                    </span>
                    {!r.confirmada && (
                      <span className="px-2 py-0.5 rounded font-mono text-[9px] uppercase border bg-amber-500/15 text-amber-700 border-amber-500/40">
                        {tr('Sin confirmar', 'Unconfirmed')}
                      </span>
                    )}
                  </div>
                  {!r.confirmada && (
                    <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5 leading-snug">
                      {tr('Extraída por IA de un correo. Verifica que el contenido sea real antes de confirmarla; hasta entonces no se usa en métricas ni en el asistente.', 'Extracted by AI from an email. Check that the content is real before confirming it; until then it is not used in metrics or by the assistant.')}
                    </p>
                  )}
                  {r.texto && <p className="text-slate-900 leading-relaxed whitespace-pre-wrap">{r.texto}</p>}
                  {r.email_subject && <p className="text-[#8a8377] font-mono text-[10px]">✉ {r.email_subject}</p>}
                  <div className="flex items-center gap-3 pt-1">
                    {r.link && (
                      <a href={r.link} target="_blank" rel="noreferrer" className="text-blue-600 flex items-center gap-1 font-mono text-[10px] hover:text-[#e8c481]">
                        <ExternalLink className="w-3 h-3" /> {tr('Responder en', 'Reply on')} {r.plataforma}
                      </a>
                    )}
                    {!r.confirmada && (
                      <button
                        onClick={() => handleConfirmarResena(r)}
                        className="text-[10px] font-mono px-2 py-1 rounded border flex items-center gap-1 text-amber-700 border-amber-500/40 hover:bg-amber-500/10"
                      >
                        <CheckCircle2 className="w-3 h-3" /> {tr('Confirmar reseña', 'Confirm review')}
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleRespondida(r)}
                      className={`ml-auto text-[10px] font-mono px-2 py-1 rounded border flex items-center gap-1 ${r.respondida ? 'text-red-600 border-rose-500/40 hover:bg-rose-500/10' : 'text-emerald-600 border-emerald-500/40 hover:bg-emerald-500/10'}`}
                    >
                      <CheckCircle2 className="w-3 h-3" /> {r.respondida ? tr('Marcar como sin responder', 'Mark as unanswered') : tr('Ya respondí', 'I already replied')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'clientes' && (
          <div className="space-y-6">
            {loadingCustomers && (
              <div className="flex items-center gap-2 text-blue-600 text-xs font-mono">
                <Loader2 className="w-4 h-4 animate-spin" /> {tr('Cargando clientes...', 'Loading customers...')}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">
                {tr('Clientes registrados', 'Registered customers')} ({customers.length})
              </h3>
              {!loadingCustomers && customers.length === 0 && (
                <p className="text-xs text-[#8a8377]">{tr('Todavía no hay clientes registrados.', 'There are no registered customers yet.')}</p>
              )}
              {customers.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[#8a8377] font-mono uppercase text-[9px] tracking-wider border-b border-slate-200">
                        <th className="py-2 pr-3">{tr('Negocio / Email', 'Business / Email')}</th>
                        <th className="py-2 pr-3">{tr('Estado', 'Status')}</th>
                        <th className="py-2 pr-3">Plan</th>
                        <th className="py-2 pr-3">Onboarding</th>
                        <th className="py-2 pr-3">{tr('Registrado', 'Registered')}</th>
                        {teamRole === 'owner' && <th className="py-2 pr-3">{tr('Acciones', 'Actions')}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.user_id} className="border-b border-slate-100">
                          <td className="py-2 pr-3">
                            <div className="text-slate-900 font-semibold">{c.nombre_negocio || tr('(sin nombre aún)', '(no name yet)')}</div>
                            <div className="text-[#8a8377] font-mono text-[10px]">{c.email}</div>
                          </td>
                          <td className="py-2 pr-3">
                            <span className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase border ${
                              c.estado_suscripcion === 'activo' ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/40'
                                : c.estado_suscripcion === 'cortesia' ? 'bg-blue-50 text-blue-600 border-blue-200'
                                : 'bg-rose-500/15 text-red-600 border-rose-500/40'
                            }`}>
                              {c.estado_suscripcion === 'activo' ? tr('Activo', 'Active') : c.estado_suscripcion === 'cortesia' ? tr('Cortesía', 'Courtesy') : tr('Sin pago', 'Unpaid')}
                            </span>
                          </td>
                          <td className="py-2 pr-3">
                            <select
                              value={c.plan}
                              disabled={savingPlanFor === c.user_id || c.estado_suscripcion === 'sin_pago'}
                              onChange={(e) => handleSetPlan(c, e.target.value as PlanId)}
                              className="bg-slate-50/50 border border-slate-200 p-1.5 rounded text-slate-900 text-[10px]"
                            >
                              <option value="projects">{tr('Proyectos', 'Projects')}</option>
                              <option value="finance">{tr('Finanzas', 'Finance')}</option>
                              <option value="planner">Planner</option>
                              <option value="crm">{tr('Ventas / CRM', 'Sales / CRM')}</option>
                              <option value="free">{tr('Gratis', 'Free')}</option>
                              <option value="basico">{tr('Básico', 'Basic')}</option>
                              <option value="intermedio">{tr('Intermedio', 'Intermediate')}</option>
                              <option value="full">Full</option>
                              <option value="completo">{tr('Completo (legado)', 'Complete (legacy)')}</option>
                              <option value="custom">{tr('Personalizado', 'Custom')}</option>
                            </select>
                          </td>
                          <td className="py-2 pr-3">
                            {c.onboarding_completado
                              ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              : <span className="text-[#8a8377] text-[10px]">{tr('Pendiente', 'Pending')}</span>}
                          </td>
                          <td className="py-2 pr-3 text-[#8a8377] font-mono text-[10px]">
                            {new Date(c.created_at).toLocaleDateString(intlLocale(locale))}
                          </td>
                          {teamRole === 'owner' && (
                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1.5">
                                {c.estado_suscripcion !== 'sin_pago' && (
                                  <button
                                    onClick={() => handleRevokeAccess(c)}
                                    disabled={savingPlanFor === c.user_id}
                                    className="text-red-600 hover:text-[#e08970] font-mono text-[10px] px-2 py-1 rounded border border-rose-500/30 hover:bg-rose-500/10 disabled:opacity-50"
                                  >
                                    {tr('Revocar acceso', 'Revoke access')}
                                  </button>
                                )}
                                <button
                                  onClick={() => handleDeleteCustomer(c)}
                                  disabled={savingPlanFor === c.user_id}
                                  title={tr('Eliminar cliente y sus datos (irreversible)', 'Delete customer and their data (irreversible)')}
                                  className="text-red-700 hover:text-white hover:bg-red-600 font-mono text-[10px] px-2 py-1 rounded border border-red-600/40 disabled:opacity-50 inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" /> {tr('Eliminar', 'Delete')}
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {teamRole === 'owner' && (
              <form onSubmit={handleGrantCourtesy} className="bg-amber-50 border border-amber-100 rounded-lg p-5 space-y-3 text-xs">
                <h3 className="text-amber-700 font-mono uppercase text-[10px] tracking-wider font-bold">{tr('Dar acceso de cortesía', 'Give courtesy access')}</h3>
                <p className="text-slate-600 leading-relaxed">
                  {tr('Le da acceso sin pago a un email (aunque todavía no se haya registrado). Solo visible para el owner del equipo.', 'Gives an email access without payment (even if it has not signed up yet). Only visible to the team owner.')}
                </p>
                <div className="grid sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-1">
                    <label htmlFor="courtesy-email" className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Email</label>
                    <input
                      id="courtesy-email"
                      type="email"
                      value={courtesyEmail}
                      onChange={(e) => setCourtesyEmail(e.target.value)}
                      required
                      placeholder={tr('cliente@empresa.com', 'customer@company.com')}
                      className="w-full bg-white border border-amber-200 p-2 rounded text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="courtesy-plan" className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Plan</label>
                    <select
                      id="courtesy-plan"
                      value={courtesyPlan}
                      onChange={(e) => setCourtesyPlan(e.target.value as PlanId)}
                      className="w-full bg-white border border-amber-200 p-2 rounded text-slate-900"
                    >
                      <option value="projects">{tr('Proyectos', 'Projects')}</option>
                      <option value="finance">{tr('Finanzas', 'Finance')}</option>
                      <option value="planner">Planner</option>
                      <option value="crm">{tr('Ventas / CRM', 'Sales / CRM')}</option>
                      <option value="free">{tr('Gratis', 'Free')}</option>
                      <option value="basico">{tr('Básico', 'Basic')}</option>
                      <option value="intermedio">{tr('Intermedio', 'Intermediate')}</option>
                      <option value="full">Full</option>
                      <option value="completo">{tr('Completo (legado)', 'Complete (legacy)')}</option>
                      <option value="custom">{tr('Personalizado', 'Custom')}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="courtesy-notas" className="block text-[10px] font-mono uppercase text-slate-500 mb-1">{tr('Nota (opcional)', 'Note (optional)')}</label>
                    <input
                      id="courtesy-notas"
                      value={courtesyNotas}
                      onChange={(e) => setCourtesyNotas(e.target.value)}
                      placeholder={tr('Ej. Cliente de prueba, referido...', 'E.g. Test customer, referral...')}
                      className="w-full bg-white border border-amber-200 p-2 rounded text-slate-900"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={grantingCourtesy}
                  className="rounded-lg bg-amber-600 hover:bg-amber-700 px-4 py-2 text-white font-semibold disabled:opacity-50"
                >
                  {grantingCourtesy ? tr('Guardando...', 'Saving...') : tr('Dar acceso de cortesía', 'Give courtesy access')}
                </button>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-blue-600 font-mono uppercase text-[10px] tracking-wider font-bold">
                  {tr('Feedback de clientes', 'Customer feedback')} ({feedbackList.filter((f) => feedbackFilter === 'todos' || f.estado === feedbackFilter).length})
                </h3>
                <select
                  value={feedbackFilter}
                  onChange={(e) => setFeedbackFilter(e.target.value as any)}
                  className="bg-slate-50/50 border border-slate-200 p-1.5 rounded text-slate-900 text-[10px]"
                >
                  <option value="todos">{tr('Todos', 'All')}</option>
                  <option value="nuevo">{tr('Nuevo', 'New')}</option>
                  <option value="revisado">{tr('Revisado', 'Reviewed')}</option>
                  <option value="resuelto">{tr('Resuelto', 'Resolved')}</option>
                </select>
              </div>
              {!loadingCustomers && feedbackList.length === 0 && (
                <p className="text-xs text-[#8a8377]">{tr('Todavía no hay feedback de clientes.', 'There is no customer feedback yet.')}</p>
              )}
              <div className="space-y-2">
                {feedbackList
                  .filter((f) => feedbackFilter === 'todos' || f.estado === feedbackFilter)
                  .map((f) => (
                    <div key={f.id} className="border border-slate-100 rounded-lg p-3 text-xs space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase border ${
                          f.tipo === 'bug' ? 'bg-rose-500/15 text-red-600 border-rose-500/40' : 'bg-blue-50 text-blue-600 border-blue-200'
                        }`}>
                          {FEEDBACK_TIPO_LABEL[f.tipo] ? tr(...FEEDBACK_TIPO_LABEL[f.tipo]) : f.tipo}
                        </span>
                        <span className="text-[#8a8377] font-mono text-[10px]">{f.email || tr('sin email', 'no email')}</span>
                        <span className="text-[#8a8377] font-mono text-[10px] ml-auto">{new Date(f.created_at).toLocaleString(intlLocale(locale))}</span>
                      </div>
                      <p className="text-slate-900 leading-relaxed whitespace-pre-wrap">{f.mensaje}</p>
                      <div className="flex items-center gap-1.5 pt-1">
                        {(['nuevo', 'revisado', 'resuelto'] as const).map((estado) => (
                          <button
                            key={estado}
                            onClick={() => handleUpdateFeedbackStatus(f, estado)}
                            disabled={f.estado === estado}
                            className={`text-[9px] font-mono uppercase px-2 py-1 rounded border ${
                              f.estado === estado ? 'bg-slate-100 text-slate-400 border-slate-200' : 'text-blue-600 border-blue-200 hover:bg-blue-50'
                            }`}
                          >
                            {tr(...FEEDBACK_ESTADO_LABEL[estado])}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
        {tab === 'feedback' && <AdminFeedbackPanel />}
        {tab === 'analitica' && <AdminDeepAnalytics />}
        {tab === 'funciones' && <AdminFeatures />}
      </main>
    </div>
  );
}

function RedditCommentability({ post }: { post: RedditPost }) {
  const tr = useTr();
  const locale = useLocale();
  return (
    <div className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1.5 text-[9px] font-mono">
      <span className={post.can_comment ? 'text-emerald-700' : post.locked || post.archived ? 'text-red-600' : 'text-amber-700'}>
        {post.comment_status ? (locale === 'en' ? COMMENT_STATUS_LABEL[post.comment_status] ?? post.comment_status : post.comment_status) : tr('Estado de comentarios no verificado', 'Comment status not verified')}
      </span>
      <a
        href={post.url}
        target="_blank"
        rel="noreferrer"
        className="shrink-0 inline-flex items-center gap-1 text-blue-600 hover:underline"
      >
        <ExternalLink className="h-2.5 w-2.5" />
        {post.can_comment ? tr('Abrir para comentar', 'Open to comment') : tr('Verificar en Reddit', 'Check on Reddit')}
      </a>
    </div>
  );
}
