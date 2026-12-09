import { Link } from "react-router-dom";
import { useTr } from "../../i18n/locale";

/** Original Ferova isotipo, unmodified. “one” distinguishes the product. */
export function FerovaBrand() {
  const tr = useTr();
  return (
    <Link to="/" className="fo-brand" aria-label={tr("Ferova One, inicio", "Ferova One, home")}>
      <span className="fo-brand-mark">
        <img src="/brand/ferova-isotipo.png" alt="" width="28" height="35" />
      </span>
      <span>
        ferova<span className="fo-brand-one">one</span>
      </span>
    </Link>
  );
}
