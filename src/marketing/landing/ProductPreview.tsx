import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Circle,
  Clock3,
  LayoutDashboard,
  Wallet,
  FolderKanban,
} from "lucide-react";
import { trackEvent } from "../../lib/analytics";
import { useTr } from "../../i18n/locale";

const demoViews = [
  { id: "hoy", label: ["Mi día", "My day"], icon: LayoutDashboard },
  { id: "finanzas", label: ["Mi dinero", "My money"], icon: Wallet },
  { id: "proyectos", label: ["Mis proyectos", "My projects"], icon: FolderKanban },
] as const;

export function ProductPreview() {
  const tr = useTr();
  const [view, setView] = useState<(typeof demoViews)[number]["id"]>("hoy");
  const [done, setDone] = useState(false);
  return (
    <div className="fo-preview" id="demo">
      <div className="fo-preview-top">
        <span className="fo-preview-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>{tr("Tu espacio de trabajo", "Your workspace")}</span>
        <span className="fo-live-dot">{tr("Vista de ejemplo", "Sample view")}</span>
      </div>
      <div className="fo-preview-body">
        <div className="fo-demo-nav" role="group" aria-label={tr("Explorar demostración", "Explore the demo")}>
          {demoViews.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => {
                setView(id);
                trackEvent("module_demo_interaction", { module: id, source: "home_preview" });
              }}
            >
              <Icon size={15} aria-hidden="true" />
              {tr(label[0], label[1])}
            </button>
          ))}
        </div>
        <div className="fo-demo-content" aria-live="polite">
          <div className="fo-demo-heading">
            <div>
              <span className="fo-small-label">{tr("ESTUDIO CREATIVO · EJEMPLO", "CREATIVE STUDIO · SAMPLE")}</span>
              <h2>
                {view === "hoy"
                  ? tr("Hoy, enfócate en avanzar.", "Today, focus on moving forward.")
                  : view === "finanzas"
                    ? tr("Tus números, sin vueltas.", "Your numbers, straight up.")
                    : tr("Todo tiene su lugar.", "Everything has its place.")}
              </h2>
            </div>
            <span className="fo-avatar" aria-hidden="true">
              E
            </span>
          </div>
          <div className="fo-demo-metrics">
            <div>
              <span>{tr("Ingresos del mes", "Income this month")}</span>
              <strong>{tr("$8.400.000", "$8,400,000")}</strong>
              <small>{tr("COP · ventas registradas", "COP · recorded sales")}</small>
            </div>
            <div>
              <span>{tr("Por cobrar", "Receivable")}</span>
              <strong>{tr("$2.100.000", "$2,100,000")}</strong>
              <small>{tr("2 cobros pendientes", "2 payments pending")}</small>
            </div>
            <div>
              <span>{tr("Horas registradas", "Hours logged")}</span>
              <strong>
                64 <em>h</em>
              </strong>
              <small>{tr("En tus proyectos", "Across your projects")}</small>
            </div>
          </div>
          {view === "hoy" && (
            <>
              <div className="fo-demo-section-label">
                <h3>{tr("Tu siguiente paso", "Your next step")}</h3>
                <span>{done ? tr("2 de 3 pendientes", "2 of 3 left") : tr("3 pendientes", "3 to do")}</span>
              </div>
              <button
                type="button"
                className={`fo-task ${done ? "is-done" : ""}`}
                aria-pressed={done}
                onClick={() => {
                  setDone(!done);
                  trackEvent("module_demo_interaction", { module: "complete_demo_task" });
                }}
              >
                <span className="fo-check-circle">
                  {done ? <Check size={14} /> : <Circle size={16} />}
                </span>
                <span>
                  <b>{tr("Enviar propuesta a Estudio Norte", "Send the proposal to Estudio Norte")}</b>
                  <small>{tr("Proyecto de identidad · 30 min", "Brand identity project · 30 min")}</small>
                </span>
                <span className="fo-tag">{done ? tr("Listo", "Done") : tr("Prioridad", "Priority")}</span>
              </button>
              <div className="fo-task">
                <span className="fo-check-circle">
                  <Circle size={16} />
                </span>
                <span>
                  <b>{tr("Revisar el cobro de Casa Oliva", "Check the Casa Oliva payment")}</b>
                  <small>{tr("Saldo pendiente · $1.200.000", "Outstanding · COP 1,200,000")}</small>
                </span>
                <ChevronRight size={16} />
              </div>
              <div className="fo-task">
                <span className="fo-check-circle">
                  <Circle size={16} />
                </span>
                <span>
                  <b>{tr("Diseñar la primera propuesta", "Design the first proposal")}</b>
                  <small>{tr("Estudio Norte · bloque de 90 min", "Estudio Norte · 90 min block")}</small>
                </span>
                <Clock3 size={16} />
              </div>
              <div className="fo-demo-note">
                <span className="fo-note-star" aria-hidden="true">
                  ✦
                </span>
                <p>
                  {tr("Menos pendientes en tu cabeza.", "Fewer things to keep in your head.")}
                  <br />
                  <b>{tr("Más claridad para tu siguiente paso.", "More clarity for your next step.")}</b>
                </p>
              </div>
            </>
          )}
          {view === "finanzas" && (
            <>
              <div className="fo-demo-section-label">
                <h3>{tr("Ingresos y costos registrados", "Recorded income and costs")}</h3>
                <span>{tr("Ejemplo · COP", "Sample · COP")}</span>
              </div>
              <div
                className="fo-chart"
                role="img"
                aria-label={tr("Ejemplo: ingresos crecen de enero a junio; los costos son menores que los ingresos.", "Sample: income grows from January to June; costs stay below income.")}
              >
                {[40, 54, 47, 72, 62, 90].map((h, i) => (
                  <div key={i}>
                    <span>
                      <i style={{ height: `${h}%` }} />
                      <i style={{ height: `${h * 0.52}%` }} />
                    </span>
                    <small>{tr("Ene,Feb,Mar,Abr,May,Jun", "Jan,Feb,Mar,Apr,May,Jun").split(",")[i]}</small>
                  </div>
                ))}
              </div>
              <div className="fo-chart-key">
                <span>{tr("● Ingresos", "● Income")}</span>
                <span>{tr("● Costos", "● Costs")}</span>
              </div>
              <p className="fo-demo-footnote">
                {tr("Cruza lo que cobras, lo que gastas y el tiempo que dedicas.", "Compare what you charge, what you spend and the time you put in.")}
              </p>
            </>
          )}
          {view === "proyectos" && (
            <>
              <div className="fo-demo-section-label">
                <h3>{tr("Proyectos en marcha", "Projects in progress")}</h3>
                <span>{tr("2 activos", "2 active")}</span>
              </div>
              {[
                { name: "Estudio Norte", work: tr("Identidad de marca", "Brand identity"), progress: 65 },
                { name: "Casa Oliva", work: tr("Sitio web", "Website"), progress: 40 },
              ].map((p) => (
                <div className="fo-demo-project" key={p.name}>
                  <span>
                    <b>{p.name}</b>
                    <small>{p.work}</small>
                  </span>
                  <span>{p.progress}%</span>
                  <div className="fo-progress">
                    <i style={{ width: `${p.progress}%` }} />
                  </div>
                </div>
              ))}
              <div className="fo-demo-note">
                <FolderKanban size={20} />
                <p>
                  {tr("Cliente, objetivos y entregables.", "Client, goals and deliverables.")}
                  <br />
                  <b>{tr("El contexto completo, en un lugar.", "The full context, in one place.")}</b>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="fo-preview-caption">
        <span>{tr("Demostración interactiva · datos ficticios", "Interactive demo · fictional data")}</span>
        <ArrowUpRight size={14} aria-hidden="true" />
      </div>
    </div>
  );
}
