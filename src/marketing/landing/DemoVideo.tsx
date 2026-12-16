import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { trackEvent } from "../../lib/analytics";
import { useLocale, useTr } from "../../i18n/locale";

// Demostración real de Ferova One: una grabación de pantalla de 24 s
// (public/demo/ferova-one-demo.mp4) con tres escenas. Los botones saltan al
// segundo de cada escena; el video no se descarga hasta que se pulsa (preload
// none + poster) para no cargar 3 MB en la primera pintura de la landing.

const ESCENAS = [
  { t: 0, titulo: "Costos del negocio", texto: "El precio de un servicio también tiene que cubrir la operación. Costos fijos y prorrateo por servicio en una sola pantalla." },
  { t: 8, titulo: "Precio recomendado", texto: "Un precio calculado desde los costos: estructura por servicio, punto de equilibrio y el margen que fijaste." },
  { t: 17, titulo: "Cómo cerró el mes", texto: "Facturado, costo directo, margen bruto, pagos reales y caja neta, con un diagnóstico escrito de lo que pasó." },
];

const SCENES_EN = [
  { t: 0, titulo: "Business costs", texto: "A service price also has to cover your operation. Fixed costs and their share per service on a single screen." },
  { t: 8, titulo: "Recommended price", texto: "A price built from your costs: cost structure per service, break-even point and the margin you set." },
  { t: 17, titulo: "How the month closed", texto: "Invoiced, direct cost, gross margin, actual payments and net cash, with a written diagnosis of what happened." },
];

export function DemoVideo() {
  const tr = useTr();
  const scenes = useLocale() === "en" ? SCENES_EN : ESCENAS;
  const ref = useRef<HTMLVideoElement>(null);
  const [activa, setActiva] = useState(0);
  const [iniciado, setIniciado] = useState(false);

  const ir = (i: number) => {
    const v = ref.current;
    if (!v) return;
    setActiva(i);
    v.currentTime = scenes[i].t;
    void v.play();
    if (!iniciado) { setIniciado(true); trackEvent("demo_play", { path: "/", escena: i }); }
  };

  const onTime = () => {
    const v = ref.current;
    if (!v) return;
    const i = scenes.reduce((acc, e, idx) => (v.currentTime >= e.t ? idx : acc), 0);
    if (i !== activa) setActiva(i);
  };

  return (
    <div className="fo-demo-layout">
      <div className="fo-demo-video">
        <video
          ref={ref}
          src="/demo/ferova-one-demo.mp4"
          poster="/demo/ferova-one-demo-poster.jpg"
          preload="none"
          controls={iniciado}
          playsInline
          muted
          onTimeUpdate={onTime}
          onPlay={() => { if (!iniciado) { setIniciado(true); trackEvent("demo_play", { path: "/", escena: activa }); } }}
          aria-label={tr("Demostración de Ferova One: costos, precio recomendado y resumen financiero", "Ferova One demo: costs, recommended price and financial summary")}
        >
          <a href="/demo/ferova-one-demo.mp4">{tr("Descargar la demostración de Ferova One (video MP4, 24 s)", "Download the Ferova One demo (MP4 video, 24 s)")}</a>
        </video>
        {!iniciado && (
          <button type="button" className="fo-demo-play" onClick={() => ir(0)} aria-label={tr("Reproducir la demostración", "Play the demo")}>
            <Play size={22} aria-hidden="true" /> {tr("Ver la demo · 24 s", "Watch the demo · 24 s · app shown in Spanish")}
          </button>
        )}
      </div>
      <ol className="fo-demo-scenes" aria-label={tr("Escenas de la demo", "Demo scenes")}>
        {scenes.map((e, i) => (
          <li key={e.titulo}>
            <button type="button" onClick={() => ir(i)} aria-pressed={activa === i} className={activa === i ? "active" : undefined}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <strong>{e.titulo}</strong>
              <p>{e.texto}</p>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
