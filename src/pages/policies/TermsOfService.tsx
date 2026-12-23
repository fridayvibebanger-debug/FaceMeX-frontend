import Navbar from '@/components/layout/Navbar';

const termsSections = [
  {
    title: 'Using FaceMeX',
    content: (
      <p>
        FaceMeX provides AI-powered learning, teaching and career-support tools. These Terms
        apply when you access or use those features. By using FaceMeX, you agree to these Terms
        and the <a className="text-violet-300 underline underline-offset-4" href="/privacy">Privacy Policy</a>.
        If you do not agree, do not use the service.
      </p>
    ),
  },
  {
    title: 'Your account',
    content: (
      <p>
        Keep your account information accurate and protect your sign-in credentials. You are
        responsible for activity carried out through your account and should tell us through an
        official FaceMeX support channel if you believe it has been accessed without permission.
      </p>
    ),
  },
  {
    title: 'Your materials',
    content: (
      <p>
        You retain any rights you have in prompts, documents, images and other materials you
        provide. You confirm that you have the rights and permissions needed to submit them.
        You give FaceMeX permission to process those materials only as needed to provide,
        maintain and protect the features you choose to use, consistent with the Privacy Policy.
      </p>
    ),
  },
  {
    title: 'AI responses',
    content: (
      <p>
        AI responses can be inaccurate, incomplete or unsuitable for your circumstances. Check
        important facts and use your own judgement. FaceMeX provides learning and career
        assistance, not a guarantee of academic results, employment, admission or professional
        outcomes. Do not rely on AI output as a substitute for qualified professional advice.
      </p>
    ),
  },
  {
    title: 'Acceptable use',
    content: (
      <>
        <p>Use FaceMeX lawfully and only for its intended learning, teaching and career purposes. You must not:</p>
        <ul className="list-disc space-y-2 pl-5 text-zinc-300">
          <li>Use the service to violate another person’s rights or applicable law.</li>
          <li>Submit materials you are not authorised to use or disclose.</li>
          <li>Attempt to disrupt, compromise or gain unauthorised access to FaceMeX or its systems.</li>
          <li>Use AI features to generate or facilitate harmful, deceptive or unlawful activity.</li>
          <li>Bypass usage limits or interfere with the proper operation of the service.</li>
        </ul>
      </>
    ),
  },
  {
    title: 'Subscriptions and availability',
    content: (
      <p>
        Some features may require a paid plan or be subject to usage limits. Applicable plan
        details and charges are shown in FaceMeX when offered and may change prospectively.
        Features may be updated, suspended or unavailable from time to time for maintenance,
        safety, legal or operational reasons.
      </p>
    ),
  },
  {
    title: 'Suspension and ending use',
    content: (
      <p>
        You may stop using FaceMeX at any time. We may restrict or suspend access where reasonably
        necessary to protect users or the service, comply with law, address a breach of these
        Terms, or respond to a security or operational issue. Ending access does not remove
        information that must be retained for legal, security or operational reasons, as
        described in the Privacy Policy.
      </p>
    ),
  },
  {
    title: 'Changes to these Terms',
    content: (
      <p>
        We may revise these Terms as the service or applicable requirements change. The latest
        version and its effective date will be published on this page. Continued use after an
        update takes effect means you accept the revised Terms.
      </p>
    ),
  },
];

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-24 text-sm leading-relaxed sm:px-6">
        <header className="border-b border-white/10 pb-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">
            FaceMeX · Learning and career tools
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Terms of Service</h1>
          <p className="mt-4 max-w-2xl text-base text-zinc-300">
            Terms for using FaceMeX AI-powered learning, teaching and career-support features.
          </p>
          <p className="mt-4 text-xs text-zinc-500">Last updated: 23 December 2026</p>
        </header>

        <div className="space-y-7">
          {termsSections.map((section, index) => (
            <section key={section.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-b border-white/[0.08] pb-7">
              <span className="pt-1 text-xs font-semibold text-violet-300">{String(index + 1).padStart(2, '0')}</span>
              <div className="space-y-3">
                <h2 className="text-lg font-semibold">{section.title}</h2>
                <div className="space-y-3 text-zinc-300">{section.content}</div>
              </div>
            </section>
          ))}
        </div>

        <footer className="space-y-3 pt-2 text-xs text-zinc-400">
          <p>These Terms apply to the FaceMeX learning and career service.</p>
          <a className="font-semibold text-violet-300 underline underline-offset-4" href="/privacy">
            Read the FaceMeX Privacy Policy
          </a>
        </footer>
      </main>
    </div>
  );
}
