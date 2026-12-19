import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { FileText, Loader2, Sparkles, AlertTriangle, CheckCircle2, Target, Calculator } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CeoReport, DecisionSimulation, ReportPeriod, generateReport, listReports, listSimulations, runSimulation } from '../lib/reportsService';
import { AiDisclosure } from './AiDisclosure';
import { useTr } from '../i18n/locale';

type Tr = ReturnType<typeof useTr>;

const getPeriodLabel = (tr: Tr): Record<ReportPeriod, string> => ({ daily: tr('Diario', 'Daily'), weekly: tr('Semanal', 'Weekly'), monthly: tr('Mensual', 'Monthly') });

const getScenarios = (tr: Tr): Array<{ id: string; label: string; fields: Array<{ key: string; label: string; type: 'number' | 'text'; hint?: string }> }> => [
  { id: 'hire', label: tr('Contratar a alguien', 'Hire someone'), fields: [
    { key: 'monthly_cost', label: tr('Costo mensual (COP)', 'Monthly cost (COP)'), type: 'number' },
    { key: 'expected_extra_hours_month', label: tr('Horas extra al mes', 'Extra hours per month'), type: 'number' },
    { key: 'avg_hourly_rate', label: tr('Tarifa promedio por hora (COP)', 'Average hourly rate (COP)'), type: 'number', hint: tr('Si vacío, uso tu promedio real', 'If empty, I use your actual average') },
  ]},
  { id: 'price_change', label: tr('Cambiar precio', 'Change pricing'), fields: [
    { key: 'pct', label: tr('Cambio % (0.10 = +10%)', 'Change % (0.10 = +10%)'), type: 'number' },
    { key: 'demand_elasticity', label: tr('Elasticidad de demanda (default -1)', 'Demand elasticity (default -1)'), type: 'number' },
  ]},
  { id: 'invest', label: tr('Invertir', 'Invest'), fields: [
    { key: 'upfront_cost', label: tr('Inversión inicial (COP)', 'Initial investment (COP)'), type: 'number' },
    { key: 'expected_monthly_return', label: tr('Retorno mensual esperado (COP)', 'Expected monthly return (COP)'), type: 'number' },
    { key: 'months', label: tr('Meses a evaluar', 'Months to evaluate'), type: 'number' },
  ]},
  { id: 'cut_cost', label: tr('Recortar gasto', 'Cut spending'), fields: [
    { key: 'monthly_saving', label: tr('Ahorro mensual (COP)', 'Monthly savings (COP)'), type: 'number' },
    { key: 'risk_note', label: tr('¿Qué riesgo asumo?', 'What risk am I taking on?'), type: 'text' },
  ]},
  { id: 'promo', label: tr('Hacer promoción', 'Run a promotion'), fields: [
    { key: 'discount_pct', label: tr('Descuento % (0.20 = 20%)', 'Discount % (0.20 = 20%)'), type: 'number' },
    { key: 'expected_volume_multiplier', label: tr('Multiplicador de volumen esperado', 'Expected volume multiplier'), type: 'number', hint: tr('1.5 = 50% más ventas', '1.5 = 50% more sales') },
  ]},
];

function formatCop(n: number | undefined | null): string {
  if (n === null || n === undefined) return '—';
  return '$' + Math.round(Number(n)).toLocaleString('es-CO');
}

export default function ReportsView({ user }: { user: User }) {
  const tr = useTr();
  const periodLabel = getPeriodLabel(tr);
  const SCENARIOS = getScenarios(tr);
  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [reports, setReports] = useState<CeoReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [tab, setTab] = useState<'reports' | 'decisions'>('reports');
  const [error, setError] = useState<string | null>(null);

  const [sims, setSims] = useState<DecisionSimulation[]>([]);
  const [scenario, setScenario] = useState<string>('hire');
  const [question, setQuestion] = useState('');
  const [inputs, setInputs] = useState<Record<string, any>>({});
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => { void reload(); }, [period, user.id]);
  useEffect(() => { void reloadSims(); }, [user.id]);

  async function reload() {
    setLoading(true); setError(null);
    try { setReports(await listReports(user.id, period)); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }
  async function reloadSims() {
    try { setSims(await listSimulations(user.id)); } catch {}
  }

  async function handleGenerate() {
    setGenerating(true); setError(null);
    try { await generateReport(period); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setGenerating(false); }
  }

  async function handleSimulate() {
    setSimLoading(true); setError(null);
    try {
      const cleanInputs: Record<string, any> = {};
      for (const [k, v] of Object.entries(inputs)) {
        const scen = SCENARIOS.find((s) => s.id === scenario);
        const field = scen?.fields.find((f) => f.key === k);
        if (field?.type === 'number') cleanInputs[k] = v === '' || v === undefined ? undefined : Number(v);
        else cleanInputs[k] = v;
      }
      await runSimulation({ question: question || tr(`¿Debería ${SCENARIOS.find((s) => s.id === scenario)?.label.toLowerCase()}?`, `Should I ${SCENARIOS.find((s) => s.id === scenario)?.label.toLowerCase()}?`), scenario_type: scenario, inputs: cleanInputs });
      setQuestion(''); setInputs({});
      await reloadSims();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSimLoading(false); }
  }

  const activeScen = SCENARIOS.find((s) => s.id === scenario)!;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{tr('Reportes CEO & Decisiones', 'CEO reports & decisions')}</h1>
          <p className="text-sm text-slate-500">{tr('Síntesis ejecutiva del negocio y simulador de decisiones.', 'Executive summary of the business and decision simulator.')}</p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button onClick={() => setTab('reports')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${tab==='reports'?'bg-blue-600 text-white':'text-slate-600'}`}>{tr('Reportes', 'Reports')}</button>
          <button onClick={() => setTab('decisions')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${tab==='decisions'?'bg-blue-600 text-white':'text-slate-600'}`}>{tr('Simulador', 'Simulator')}</button>
        </div>
      </header>

      <AiDisclosure variant="report" />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5" /><span>{error}</span>
        </div>
      )}

      {tab === 'reports' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {(['daily','weekly','monthly'] as ReportPeriod[]).map((p) => (
                <button key={p} onClick={() => setPeriod(p)} className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${period===p?'bg-slate-900 text-white':'text-slate-600'}`}>{periodLabel[p]}</button>
              ))}
            </div>
            <button onClick={handleGenerate} disabled={generating} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60">
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {tr(`Generar reporte ${periodLabel[period].toLowerCase()}`, `Generate ${periodLabel[period].toLowerCase()} report`)}
            </button>
          </div>

          {!loading && reports.length > 0 && <ReportsOverview reports={reports} />}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-16 text-center">
              <FileText className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm text-slate-600">{tr(`Aún no hay reportes ${periodLabel[period].toLowerCase()}s. Generá el primero con el botón de arriba.`, `There are no ${periodLabel[period].toLowerCase()} reports yet. Generate the first one with the button above.`)}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reports.map((r) => <ReportCard key={r.id} report={r} />)}
            </div>
          )}
        </>
      )}

      {tab === 'decisions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-slate-900">
              <Calculator className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-semibold">{tr('Nueva simulación', 'New simulation')}</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SCENARIOS.map((s) => (
                <button key={s.id} onClick={() => { setScenario(s.id); setInputs({}); }} className={`text-left rounded-lg border px-3 py-2 text-xs font-semibold ${scenario===s.id?'border-blue-500 bg-blue-50 text-blue-700':'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{s.label}</button>
              ))}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">{tr('Pregunta', 'Question')}</label>
              <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={tr('¿Debería contratar a un asistente?', 'Should I hire an assistant?')} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
            {activeScen.fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">{f.label}</label>
                <input
                  type={f.type === 'number' ? 'number' : 'text'}
                  value={inputs[f.key] ?? ''}
                  onChange={(e) => setInputs({ ...inputs, [f.key]: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                {f.hint && <p className="text-[10px] text-slate-400">{f.hint}</p>}
              </div>
            ))}
            <button onClick={handleSimulate} disabled={simLoading} className="w-full inline-flex justify-center items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {simLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {tr('Simular', 'Simulate')}
            </button>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700 px-1">{tr('Historial', 'History')}</h2>
            {sims.length === 0 && <p className="text-xs text-slate-400 px-1">{tr('Aún no hay simulaciones.', 'No simulations yet.')}</p>}
            {sims.map((s) => <SimulationCard key={s.id} sim={s} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportsOverview({ reports }: { reports: CeoReport[] }) {
  const tr = useTr();
  const latest = reports[0];
  const metrics = latest.metrics || {};
  const history = [...reports].reverse().slice(-8).map((report) => ({
    period: report.period_end.slice(5),
    ingresos: Number(report.metrics?.revenue_cop || 0),
    utilidad: Number(report.metrics?.gross_margin_cop || report.metrics?.cash_cop || 0),
    score: Number(report.health_score || 0),
  }));
  const health = Math.max(0, Math.min(100, Number(latest.health_score || 0)));
  const margin = Number(metrics.gross_margin_pct || 0);

  // --- Análisis legible por gráfica (en palabras, no solo barras) ---
  const pct = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v)}%`;
  const ingLast = history.length ? history[history.length - 1].ingresos : 0;
  const ingPrev = history.length > 1 ? history[history.length - 2].ingresos : 0;
  const ingDelta = ingPrev > 0 ? ((ingLast - ingPrev) / ingPrev) * 100 : 0;
  const utilLast = history.length ? history[history.length - 1].utilidad : 0;
  const margenReal = ingLast > 0 ? (utilLast / ingLast) * 100 : 0;
  const promedioIng = history.length ? history.reduce((s, h) => s + h.ingresos, 0) / history.length : 0;
  const marginPctNorm = Math.round(margin * (Math.abs(margin) <= 1 ? 100 : 1));

  const analisisEvolucion = history.length < 2
    ? tr('Aún no hay suficientes períodos para ver una tendencia. Genera más reportes para que esta línea cuente una historia.', 'There are not enough periods yet to see a trend. Generate more reports so this line can tell a story.')
    : tr(`Tus ingresos del último período fueron ${formatCop(ingLast)}, ${ingDelta >= 0 ? 'arriba' : 'abajo'} ${pct(Math.abs(ingDelta))} frente al período anterior (${formatCop(ingPrev)}). El promedio de la ventana es ${formatCop(promedioIng)}${ingLast >= promedioIng ? ' — vas por encima de tu promedio.' : ' — vas por debajo de tu promedio, ojo.'}`,
        `Your income for the last period was ${formatCop(ingLast)}, ${ingDelta >= 0 ? 'up' : 'down'} ${pct(Math.abs(ingDelta))} from the previous period (${formatCop(ingPrev)}). The average for this window is ${formatCop(promedioIng)}${ingLast >= promedioIng ? ' — you are above your average.' : ' — you are below your average, watch out.'}`);
  const analisisComparativo = ingLast <= 0
    ? tr('Sin ingresos en el último período para comparar contra la utilidad.', 'No income in the last period to compare against profit.')
    : tr(`En el último período, de cada $100 que facturaste te quedaron ${formatCop(Math.round(margenReal))}${''} de utilidad (margen ${Math.round(margenReal)}%). ${margenReal >= 30 ? 'Margen sano.' : margenReal >= 15 ? 'Margen ajustado: revisa costos o precios.' : 'Margen bajo: aquí es donde más se te escapa la plata.'}`,
        `In the last period, for every $100 you billed you kept ${formatCop(Math.round(margenReal))} as profit (${Math.round(margenReal)}% margin). ${margenReal >= 30 ? 'Healthy margin.' : margenReal >= 15 ? 'Tight margin: review costs or prices.' : 'Low margin: this is where you lose the most money.'}`);
  const analisisConjunto = tr(`Salud del negocio en ${health}%. ${ingDelta >= 0 ? 'Los ingresos crecen' : 'Los ingresos caen'} (${pct(ingDelta)}) con un margen del ${marginPctNorm}%. ${health >= 70 && margenReal >= 20 ? 'Vas bien: sostén el ritmo y protege el margen.' : health < 50 ? 'Prioridad: estabilizar. Enfócate en cobrar lo pendiente y recortar el gasto que no rinde.' : 'Zona intermedia: sube ingresos sin soltar el margen; ataca primero el 20% que da el 80%.'}`,
    `Business health at ${health}%. ${ingDelta >= 0 ? 'Income is growing' : 'Income is falling'} (${pct(ingDelta)}) with a ${marginPctNorm}% margin. ${health >= 70 && margenReal >= 20 ? 'You are doing well: keep the pace and protect your margin.' : health < 50 ? 'Priority: stabilize. Focus on collecting what is owed and cutting spending that is not paying off.' : 'Middle zone: grow income without letting go of margin; go after the 20% that drives 80% first.'}`);

  const cards = [
    [tr('Ingresos', 'Income'), formatCop(metrics.revenue_cop), tr('Facturación del período', 'Billing for the period')],
    [tr('Utilidad neta', 'Net profit'), formatCop(metrics.cash_cop), tr('Caja después de movimientos', 'Cash after transactions')],
    [tr('Margen bruto', 'Gross margin'), `${Math.round(margin * (Math.abs(margin) <= 1 ? 100 : 1))}%`, tr('Rentabilidad del período', 'Profitability for the period')],
  ];
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value, detail]) => <article key={label} className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-white p-4 shadow-[var(--ferova-shadow)]"><p className="text-[9px] font-bold uppercase tracking-[.15em] text-slate-400">{label}</p><p className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{value}</p><p className="mt-1 text-[11px] text-slate-500">{detail}</p></article>)}
      <article className="flex items-center justify-between rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-white p-4 shadow-[var(--ferova-shadow)]"><div><p className="text-[9px] font-bold uppercase tracking-[.15em] text-slate-400">{tr('Health del negocio', 'Business health')}</p><p className="mt-2 text-xl font-semibold text-slate-950">{health}%</p><p className="mt-1 text-[11px] text-slate-500">{tr('Ecosistema de indicadores', 'Indicator ecosystem')}</p></div><div className="grid h-16 w-16 place-items-center rounded-full" style={{ background: `conic-gradient(#2563EB ${health * 3.6}deg, #ececee 0)` }}><div className="grid h-11 w-11 place-items-center rounded-full bg-white text-xs font-bold text-[#2563EB]">{health}</div></div></article>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.35fr_.85fr]">
      <article className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-white p-4 shadow-[var(--ferova-shadow)]"><div className="mb-3"><p className="text-[9px] font-bold uppercase tracking-[.15em] text-slate-400">{tr('Evolución de ingresos', 'Income trend')}</p><h2 className="mt-1 text-sm font-semibold text-slate-900">{tr('¿Estás creciendo o cayendo?', 'Are you growing or declining?')}</h2></div><div className="h-56"><ResponsiveContainer width="100%" height="100%"><AreaChart data={history}><defs><linearGradient id="reportRevenue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563EB" stopOpacity={.28}/><stop offset="100%" stopColor="#2563EB" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="#ececee"/><XAxis dataKey="period" axisLine={false} tickLine={false} tick={{fontSize:10,fill:'#8b8b91'}}/><YAxis hide/><Tooltip formatter={(value) => formatCop(Number(value) || 0)} contentStyle={{borderRadius:10,border:'1px solid #e4e5e7',fontSize:11}}/><Area type="monotone" dataKey="ingresos" stroke="#2563EB" strokeWidth={2.5} fill="url(#reportRevenue)" animationDuration={900}/></AreaChart></ResponsiveContainer></div><p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600"><b className="text-slate-900">{tr('Qué dice:', 'What it says:')}</b> {analisisEvolucion}</p></article>
      <article className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-white p-4 shadow-[var(--ferova-shadow)]"><div className="mb-3 flex items-start justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[.15em] text-slate-400">{tr('Ingresos vs utilidad', 'Income vs profit')}</p><h2 className="mt-1 text-sm font-semibold text-slate-900">{tr('¿Cuánto te queda de lo que facturas?', 'How much of what you bill do you keep?')}</h2></div><div className="flex flex-col gap-1 text-[10px] text-slate-500"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{background:'#2563EB'}}/>{tr('Ingresos', 'Income')}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{background:'#16a34a'}}/>{tr('Utilidad', 'Profit')}</span></div></div><div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={history.slice(-5)} layout="vertical"><CartesianGrid horizontal={false} stroke="#ececee"/><XAxis type="number" hide/><YAxis dataKey="period" type="category" axisLine={false} tickLine={false} width={42} tick={{fontSize:10,fill:'#8b8b91'}}/><Tooltip formatter={(value) => formatCop(Number(value) || 0)} contentStyle={{borderRadius:10,border:'1px solid #e4e5e7',fontSize:11}}/><Bar dataKey="ingresos" fill="#2563EB" radius={[0,6,6,0]} barSize={9}/><Bar dataKey="utilidad" fill="#16a34a" radius={[0,6,6,0]} barSize={9}/></BarChart></ResponsiveContainer></div><p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600"><b className="text-slate-900">{tr('Qué dice:', 'What it says:')}</b> {analisisComparativo}</p></article>
    </div>
    {/* Análisis del conjunto */}
    <article className="rounded-[var(--ferova-radius-card)] border border-blue-200 bg-blue-50/50 p-4">
      <p className="text-[9px] font-bold uppercase tracking-[.15em] text-blue-700">{tr('Análisis del conjunto', 'Overall analysis')}</p>
      <p className="mt-2 text-sm leading-relaxed text-slate-800">{analisisConjunto}</p>
    </article>
  </div>;
}

function ReportCard({ report }: { report: CeoReport }) {
  const tr = useTr();
  const m = report.metrics || {};
  const growth = Number(m.revenue_growth || 0);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">{report.period_start} → {report.period_end}</p>
          <h3 className="text-lg font-semibold text-slate-900 mt-1">{report.headline}</h3>
        </div>
        {report.health_score !== null && (
          <div className="text-right">
            <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">{tr('Health', 'Health')}</p>
            <p className="text-2xl font-bold text-slate-900">{report.health_score}</p>
          </div>
        )}
      </header>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <Metric label={tr('Ingresos', 'Income')} value={formatCop(m.revenue_cop)} delta={growth} />
        <Metric label={tr('Costo directo', 'Direct cost')} value={formatCop(m.direct_costs_cop)} />
        <Metric label={tr('Margen bruto', 'Gross margin')} value={formatCop(m.gross_margin_cop)} delta={m.gross_margin_pct} />
        <Metric label={tr('Pagos reales', 'Actual payments')} value={formatCop(m.cash_out_cop ?? m.expenses_cop)} />
        <Metric label={tr('Caja neta', 'Net cash')} value={formatCop(m.cash_cop)} />
      </div>
      {report.summary_md && <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{report.summary_md}</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
        <List icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />} title={tr('Logros', 'Wins')} items={report.wins} tone="emerald" />
        <List icon={<AlertTriangle className="w-4 h-4 text-amber-600" />} title={tr('Riesgos', 'Risks')} items={report.risks} tone="amber" />
        <List icon={<Target className="w-4 h-4 text-blue-600" />} title={tr('Prioridades', 'Priorities')} items={report.priorities} tone="blue" />
      </div>
    </article>
  );
}

function Metric({ label, value, delta }: { label: string; value: string; delta?: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">{label}</p>
      <p className="text-sm font-bold text-slate-900 mt-1">{value}</p>
      {delta !== undefined && delta !== 0 && (
        <p className={`text-[10px] font-semibold mt-1 ${delta > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{delta > 0 ? '+' : ''}{Math.round(delta * 100)}%</p>
      )}
    </div>
  );
}

function List({ icon, title, items, tone }: { icon: React.ReactNode; title: string; items: string[]; tone: 'emerald' | 'amber' | 'blue' }) {
  const toneCls = { emerald: 'border-emerald-100 bg-emerald-50/50', amber: 'border-amber-100 bg-amber-50/50', blue: 'border-blue-100 bg-blue-50/50' }[tone];
  return (
    <div className={`rounded-lg border ${toneCls} p-3`}>
      <div className="flex items-center gap-1.5 mb-2">{icon}<h4 className="text-xs font-semibold text-slate-700">{title}</h4></div>
      {items.length === 0 ? <p className="text-xs text-slate-400">—</p> : (
        <ul className="space-y-1">{items.map((it, i) => <li key={i} className="text-xs text-slate-700 leading-snug">• {it}</li>)}</ul>
      )}
    </div>
  );
}

function SimulationCard({ sim }: { sim: DecisionSimulation }) {
  const tr = useTr();
  const scenarioLabel = getScenarios(tr).find((s) => s.id === sim.scenario_type)?.label ?? sim.scenario_type;
  const r = sim.result || {};
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-sm font-semibold text-slate-900">{sim.question}</p>
        <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">{scenarioLabel}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-3">
        {Object.entries(r).slice(0, 6).map(([k, v]) => (
          <div key={k} className="rounded-md bg-slate-50 border border-slate-100 px-2 py-1">
            <p className="text-[9px] font-mono uppercase tracking-widest text-slate-400">{k}</p>
            <p className="text-xs font-semibold text-slate-800">{typeof v === 'number' ? (Math.abs(v) >= 1000 ? formatCop(v) : String(v)) : String(v)}</p>
          </div>
        ))}
      </div>
      {sim.recommendation && <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed border-t border-slate-100 pt-2">{sim.recommendation}</p>}
    </article>
  );
}
