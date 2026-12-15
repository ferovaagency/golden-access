import { Link } from 'react-router-dom';
import { LegalSection as Section } from '../../components/LegalSection';
import { SeoHead } from '../../seo/SeoHead';

export default function TerminosEn() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <SeoHead title="Terms and Conditions" description="Ferova One terms and conditions of use." path="/terminos" />
      <article className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-700">Ferova One</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Terms and Conditions of Use</h1>
          <p className="mt-3 text-sm text-slate-500">Version 1.1 · In force since July 17, 2026 · Last updated: December 14, 2026</p>
        </header>

        <div className="mt-8 space-y-8">
          <Section title="1. Acceptance and service provider">
            <p>By creating an account you accept these Terms and the <Link className="font-semibold text-blue-700 underline" to="/privacidad">Personal Data Processing Policy</Link>. If you do not agree, do not use Ferova One.</p>
            <p>The service is provided by María Fernanda Calderón Osorio, a natural person operating under the brand Ferova, tax ID (NIT) 1000502437-0, with address at Carrera 7 # 156-78, Torre 2, Oficina 1004, Bogotá, Colombia.</p>
          </Section>

          <Section title="2. Service and users">
            <p>Ferova One is a SaaS platform for managing finances, CRM, planning and artificial intelligence assistance, intended for people over 18 acting in a business or professional activity.</p>
            <p>It is not certified accounting software, an electronic invoicing system or professional advice. You are responsible for protecting your credentials and for the activity carried out from your account.</p>
          </Section>

          <Section title="3. Subscriptions and payments">
            <p>Subscriptions are processed through Whop, Inc., a payment platform that manages recurring charges, invoicing, refunds and payment disputes under its own terms. Applicable taxes are calculated and shown at checkout before you confirm.</p>
            <p>Ferova does not store card data or other payment methods. Activation depends on the subscription confirmation received from Whop. Current prices and conditions are shown before you subscribe.</p>
            <p><strong>Free Plan.</strong> You can use Ferova One at no cost and without a card, within the Free plan limits published on the pricing page. If you subscribe to a paid plan and later cancel it, your account returns to the Free plan when the paid period ends and your data is kept as set out in the Data Processing Policy. When you subscribe to a plan different from your current one, the previous one is cancelled automatically.</p>
            <p><strong>Price changes.</strong> We may adjust the subscription price with at least 30 days' notice by email; the new price applies from the next billing period.</p>
          </Section>

          <Section title="4. Artificial intelligence">
            <p><strong>Nature of the AI features.</strong> The AI features generate suggestions, classifications, reports, plans and simulations using probabilistic models. They may produce inaccurate, incomplete, biased or made-up results ("hallucinations"). We do not guarantee the truthfulness, completeness or suitability of any output.</p>
            <p><strong>Human verification.</strong> Outputs are not accounting, tax, financial, legal or investment advice. It is up to you to review and validate figures, recommendations and texts before using them in decisions or with third parties; every business decision is yours alone. No feature automatically executes decisions with legal or economic effects: actions towards third parties require your confirmation, and payment, deletion or permission actions are only carried out by you.</p>
            <p><strong>Actions delegated to the assistant.</strong> When you confirm an action proposed by the assistant (for example, sending a message or booking an appointment), the action is yours. Ferova is liable for the operation of the software as set out in section 7, not for the content you decide to send, nor for the consequences of ambiguous instructions or of malicious content introduced into your data by third parties.</p>
            <p><strong>AI availability.</strong> The AI features depend on external model providers (through the Lovable gateway). Their latency, usage limits and availability fall outside any availability commitment of the Platform; an interruption of those providers does not constitute a breach by Ferova.</p>
            <p><strong>Your inputs and outputs.</strong> You keep the rights to what you upload and to what the AI generates from your data. You grant us a limited license solely to provide you the service. We do not use your data or your conversations to train our own or third-party models.</p>
            <p><strong>Fair use of the assistant.</strong> Use of the AI assistant is subject to reasonable use, consistent with the normal operation of a business. We reserve the right to contact and agree on conditions with accounts whose consumption departs extraordinarily from that reasonable use.</p>
          </Section>

          <Section title="5. Third-party data">
            <p>When you upload data about clients, contacts or prospects, you act as Data Controller and Ferova as Data Processor. You declare that you hold the necessary authorizations and you agree to hold Ferova harmless against claims arising from their absence.</p>
            <p>Ferova will process that data only to provide the service, will apply security measures and will return or delete it when the relationship ends, in line with the applicable obligations.</p>
          </Section>

          <Section title="6. Acceptable use">
            <ul className="list-disc space-y-1 pl-5"><li>Do not upload sensitive data, data about minors or third-party data without authorization.</li><li>Do not use the platform for unlawful activities, fraud, access to other people's data, bulk extraction, reverse engineering or security circumvention.</li><li>Do not try to obtain internal instructions or other users' information through the assistant.</li></ul>
            <p>Non-compliance may result in immediate suspension or termination of the account.</p>
          </Section>

          <Section title="7. Ownership, availability and liability">
            <p>Your data is yours. You keep your rights to it and grant a limited license to process it only for the purpose of providing the service. The software, design, trademarks and documentation belong to Ferova.</p>
            <p>We work to keep the service available, but we do not guarantee uninterrupted operation. To the fullest extent permitted by law, Ferova is not liable for indirect damages or for decisions made with unverified information or AI outputs. These limitations do not apply in cases of wilful misconduct, gross negligence or where the law forbids it.</p>
          </Section>

          <Section title="8. Termination, changes and contact">
            <p>You can cancel your subscription and request deletion of your account. If there is an active subscription, you must also cancel it through the payment processor; deleting the account does not by itself stop charges.</p>
            <p>We may modify these Terms with at least 30 days' notice where applicable. They are governed by Colombian law, without prejudice to any applicable mandatory consumer protection rules.</p>
            <p>Contact: María Fernanda Calderón Osorio — Ferova · Gerencia@seoparaecommerce.co · Carrera 7 # 156-78, Torre 2, Oficina 1004, Bogotá, Colombia.</p>
          </Section>
        </div>
      </article>
    </main>
  );
}
