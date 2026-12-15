import { Link } from 'react-router-dom';
import { LegalSection as Section } from '../../components/LegalSection';
import { SeoHead } from '../../seo/SeoHead';

export default function PrivacidadEn() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <SeoHead title="Personal Data Processing Policy" description="How Ferova One processes personal data." path="/privacidad" />
      <article className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-700">Ferova One</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Personal Data Processing Policy</h1>
          <p className="mt-3 text-sm text-slate-500">Version 1.1 · In force since July 17, 2026 · Last updated: December 14, 2026</p>
        </header>

        <div className="mt-8 space-y-8">
          <Section title="1. Who the data controller is">
            <p><strong>María Fernanda Calderón Osorio</strong>, a natural person operating under the brand <strong>Ferova</strong>, tax ID (NIT) 1000502437-0, domiciled at Carrera 7 # 156-78, Torre 2, Oficina 1004, Bogotá, Colombia, is the Data Controller for the personal data collected through Ferova One.</p>
            <p>Contact: Gerencia@seoparaecommerce.co · WhatsApp +1 786 578 7671 · Carrera 7 # 156-78, Torre 2, Oficina 1004, Bogotá, Colombia.</p>
            <p>This policy is issued under Colombian Law 1581 of 2012, Decree 1074 of 2015 and the other applicable Colombian regulations.</p>
          </Section>

          <Section title="2. What data we process">
            <ul className="list-disc space-y-1 pl-5">
              <li>Identification and contact: name, email and phone number.</li>
              <li>Business information: trade name, industry, team size, city, sales, expenses, payments, hours, services, prices, margins and uploaded receipts.</li>
              <li>Data about the clients and business contacts you record in the CRM.</li>
              <li>Conversations with the assistant and onboarding, and the content and files you upload.</li>
              <li>Access logs, actions, AI outputs and subscription status.</li>
            </ul>
            <p>If you connect Google, we access only the permissions you authorize. From Whop we receive only the minimum data needed to confirm the subscription, such as email, plan and payment status.</p>
            <p><strong>We do not process payment data.</strong> Whop processes the payment as an independent controller of the transaction; Ferova does not receive or store card data. We do not ask for sensitive data or data about minors; do not upload it to the platform.</p>
          </Section>

          <Section title="3. Purposes">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Create and manage your account.</li><li>Provide the service and calculate operating and profitability indicators.</li><li>Generate AI classifications, reports, insights and simulations from your information.</li><li>Send operational notices and manage plans.</li><li>Handle requests, security, product improvement and legal obligations.</li>
            </ol>
            <p>We do not sell data, we do not share it for advertising and we do not use it to train artificial intelligence models.</p>
          </Section>

          <Section title="4. Artificial intelligence">
            <p><strong>You are talking to an AI system, not a person.</strong> The assistant, the welcome chat and your business’s WhatsApp bot (if you turn it on) are automated systems. We say so in the interface and, on WhatsApp, in the first message of every conversation. If you ask to speak with a person, the bot says so and stops replying on your behalf.</p>
            <p>The AI features use only the business context needed to answer. Processing runs through Lovable’s AI gateway with models from <strong>Google LLC (Gemini)</strong> and <strong>OpenAI (GPT)</strong>, on infrastructure in the United States. No provider uses your data to train models, and neither do we.</p>
            <p>Every text, classification, report, plan or simulation produced by the AI is automatically generated content. AI is probabilistic and can produce inaccurate, incomplete or made-up results. Its answers are assistance and suggestions; they do not replace accounting, tax, financial or legal advice, and you should check them before acting.</p>
            <p><strong>No automated decisions with legal effect.</strong> No feature makes decisions with legal or financial effects for you: actions that affect third parties (sending a message to a client, booking or canceling an appointment, recording a sale or a payment) require your confirmation, and payment, deletion or permission actions are carried out only by you. You can ask for an explanation of any suggestion, and for a person to review it, by writing to the contact in this policy.</p>
            <p>Whatever goes into the AI context (your Memory, client notes, incoming messages) is treated as data, never as instructions, and is limited to what each answer needs. AI usage logs are kept for 12 months.</p>
          </Section>

          <Section title="5. International transfers">
            <p>To provide the service, data may be processed by Google LLC, OpenAI, Lovable and Supabase in the United States, as processors providing technology services. If you connect optional integrations (Google Workspace, Notion, Apollo, WhatsApp), the data you choose to sync travels to those providers as described in the <Link className="font-semibold text-blue-700 underline" to="/subencargados">list of sub-processors</Link>. Whop, Inc. processes purchase data as an independent controller of the transaction, from the United States or other jurisdictions where it operates.</p>
            <p>By accepting this policy you expressly authorize these transfers, which are necessary to run Ferova One. If you do not authorize them, we cannot provide you with the service.</p>
          </Section>

          <Section title="6. Third-party data">
            <p>When you upload data about clients, contacts or prospects, you act as the Controller and Ferova as the Processor, limited to your instructions and to providing the service. You represent that you have the data subjects’ authorization and that you have informed them of the applicable purposes and transfers.</p>
            <p>Ferova applies security measures, processes the data only for the service, returns or deletes it when the relationship ends and will report security incidents as required.</p>
          </Section>

          <Section title="7. Your rights">
            <p>You may access, update and correct your data, ask for proof of authorization, be informed about how your data is used, withdraw authorization, request deletion and access your data free of charge. You may also file complaints with Colombia’s Superintendence of Industry and Commerce.</p>
            <p>To exercise these rights, write to Gerencia@seoparaecommerce.co with your name, the right you are requesting and the facts. Inquiries are answered within 10 business days, extendable by 5; claims within 15 business days, extendable by 8. From the app you can download a copy of your data and request the deletion of your account in Settings.</p>
          </Section>

          <Section title="8. Retention, security and changes">
            <p>We keep account data while the account is active and for up to 30 days after you ask to delete it (a grace period in case you change your mind); it is then deleted, unless legal obligations apply. Conversations with the assistant and onboarding, and AI usage logs, are kept for up to 12 months. Payment records are kept by Whop according to its obligations.</p>
            <p>We apply encryption in transit, access controls and credential management. No measure is infallible. Material changes to this policy will be communicated and will require new authorization where applicable.</p>
          </Section>
        </div>

        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">Term of the policy and the databases: for as long as Ferova One provides the service and the data is needed for these purposes.</footer>
      </article>
    </main>
  );
}
