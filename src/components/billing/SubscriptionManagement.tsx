import { useCallback, useEffect, useRef, useState } from "react";
import { CreditCard, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { useLocale, useTr } from "../../i18n/locale";
import { intlLocale } from "../../i18n/appLocale";
import { getBillingStatus, openBillingPortal, resumeSubscription } from "../../lib/billingActions";
import { billingMessage, type BillingStatus, type PortalIntent } from "../../lib/billingModel";
export interface BillingServices {
  status: () => Promise<BillingStatus>;
  open: (intent: PortalIntent) => Promise<void>;
  resume?: () => Promise<BillingStatus>;
}
const services: BillingServices = { status: getBillingStatus, open: openBillingPortal, resume: resumeSubscription };
/** Self-service is available even when access to paid modules has expired. */
export function SubscriptionManagement({
  onChanged,
  api = services,
}: {
  onChanged?: () => void;
  api?: BillingServices;
}) {
  const tr = useTr();
  const locale = useLocale();
  const [state, setState] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<PortalIntent | "resume" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const changed = useRef(onChanged);
  changed.current = onChanged;
  const refresh = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const next = await api.status();
      if (id === request.current) setState(next);
    } catch (e) {
      if (id === request.current)
        setError(e instanceof Error ? e.message : tr("No se pudo consultar la suscripción.", "Could not check the subscription."));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [api]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void refresh();
    const focus = () => {
      void refresh();
      changed.current?.();
    };
    window.addEventListener("focus", focus);
    return () => {
      request.current++;
      window.removeEventListener("focus", focus);
    };
  }, [refresh]);
  const open = async (intent: PortalIntent) => {
    setBusy(intent);
    setError(null);
    try {
      await api.open(intent);
      dialog.current?.close();
      setOpened(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("No se pudo abrir Whop.", "Could not open Whop."));
    } finally {
      setBusy(null);
    }
  };
  const resume = async () => {
    if (!api.resume) return;
    setBusy("resume");
    setError(null);
    try {
      setState(await api.resume());
      changed.current?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("No se pudo reactivar la renovación.", "Could not reactivate the renewal."));
    } finally {
      setBusy(null);
    }
  };
  const summary = state ? billingMessage(state) : null;
  return (
    <section className="billing-card" aria-labelledby="billing-title">
      <div className="billing-heading">
        <div>
          <span className="billing-eyebrow">{tr("TU CUENTA", "YOUR ACCOUNT")}</span>
          <h2 id="billing-title">{tr("Administrar suscripción", "Manage subscription")}</h2>
        </div>
        <CreditCard size={22} aria-hidden="true" />
      </div>
      <p>
        {tr(
          "Consulta tus pagos, descarga facturas, actualiza el método de pago o cancela tu suscripción sin contactar a soporte.",
          "Check your payments, download invoices, update your payment method or cancel your subscription without contacting support.",
        )}
      </p>
      <div className="billing-state" aria-live="polite" aria-busy={loading}>
        {loading ? (
          <p className="billing-loading">
            <Loader2 size={17} className="animate-spin" aria-hidden="true" /> {tr("Consultando el estado en Whop…", "Checking status with Whop…")}
          </p>
        ) : summary ? (
          <>
            <h3>{summary.title}</h3>
            <p>{summary.description}</p>
          </>
        ) : (
          <p>{tr("No pudimos confirmar el estado actual.", "We could not confirm the current status.")}</p>
        )}
      </div>
      {error && (
        <p role="alert" className="billing-error">
          {error}
        </p>
      )}
      {opened && (
        <p role="status" className="billing-notice">
          {tr(
            "Whop se abrió para completar tu solicitud. No se ha confirmado ningún cambio aquí. Al volver, actualiza el estado para comprobar el resultado.",
            "Whop opened to complete your request. No change has been confirmed here. When you come back, refresh the status to check the result.",
          )}
        </p>
      )}
      <div className="billing-actions">
        <button
          type="button"
          className="billing-primary"
          onClick={() => void open("overview")}
          disabled={!!busy || (state?.can_manage === false && !error)}
        >
          {busy === "overview" ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <ExternalLink size={16} />
          )}{" "}
          {tr("Abrir administración en Whop", "Open management in Whop")}
        </button>
        {state?.cancel_at && api.resume && (
          <button type="button" className="billing-secondary" onClick={() => void resume()} disabled={!!busy}>
            {busy === "resume" ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} {tr("Reactivar renovación", "Reactivate renewal")}
          </button>
        )}
        <button
          type="button"
          className="billing-secondary"
          onClick={() => {
            void refresh();
            changed.current?.();
          }}
          disabled={loading || !!busy}
        >
          <RefreshCw size={16} /> {tr("Actualizar estado", "Refresh status")}
        </button>
      </div>
      {(summary?.cancelable || (!state && !loading)) && (
        <div className="billing-cancel">
          <div>
            <h3>{tr("Cancelar suscripción", "Cancel subscription")}</h3>
            <p>
              {tr(
                "Whop mostrará la fecha efectiva antes de la confirmación final. Al cancelar, tu cuenta pasa al plan Gratis y conservas todos tus datos.",
                "Whop will show the effective date before the final confirmation. When you cancel, your account moves to the Free plan and you keep all your data.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="billing-secondary"
            disabled={!!busy}
            onClick={() => dialog.current?.showModal()}
          >
            {tr("Cancelar suscripción", "Cancel subscription")}
          </button>
        </div>
      )}
      <p className="billing-footnote">
        {tr(
          "Cancelar la suscripción no solicita la eliminación de tu cuenta. La gestión se abre en una página segura de Whop.",
          "Canceling the subscription does not request deletion of your account. Management opens on a secure Whop page.",
        )}
      </p>
      <dialog
        ref={dialog}
        className="billing-dialog"
        aria-labelledby="cancel-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <header>
          <h2 id="cancel-title">{tr("Cancelar tu suscripción", "Cancel your subscription")}</h2>
          <button
            type="button"
            aria-label={tr("Cerrar confirmación", "Close confirmation")}
            disabled={!!busy}
            onClick={() => dialog.current?.close()}
          >
            <X size={22} />
          </button>
        </header>
        <p>
          {tr(
            "Vas a abrir la administración de tu suscripción en Whop. Allí verás cuándo termina el período pagado y confirmarás tu decisión.",
            "You are about to open your subscription management in Whop. There you will see when the paid period ends and confirm your decision.",
          )}
        </p>
        {state?.status === "active" && state.current_period_ends_at && (
          <p>
            {tr("El período de facturación actual termina el", "The current billing period ends on")}{" "}
            <strong>{new Date(state.current_period_ends_at).toLocaleDateString(intlLocale(locale))}</strong>.{" "}
            {tr("Consulta la fecha definitiva en Whop antes de confirmar.", "Check the final date in Whop before confirming.")}
          </p>
        )}
        {state?.status === "trialing" && (
          <p>
            {tr("La cancelación de una prueba puede ser inmediata. Revisa la fecha que indique Whop.", "Canceling a trial can take effect immediately. Check the date Whop shows.")}
          </p>
        )}
        {state?.status === "past_due" && (
          <p>{tr("Cancelar no elimina los importes que ya estén pendientes de pago.", "Canceling does not remove amounts that are already pending payment.")}</p>
        )}
        {error && (
          <p role="alert" className="billing-error">
            {error}
          </p>
        )}
        <div className="billing-actions">
          <button
            type="button"
            className="billing-primary"
            disabled={!!busy}
            onClick={() => void open("cancel")}
          >
            {busy === "cancel" ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <ExternalLink size={16} />
            )}{" "}
            {tr("Continuar a la cancelación", "Continue to cancellation")}
          </button>
          <button
            type="button"
            className="billing-secondary"
            disabled={!!busy}
            onClick={() => dialog.current?.close()}
          >
            {tr("Volver", "Back")}
          </button>
        </div>
      </dialog>
    </section>
  );
}
