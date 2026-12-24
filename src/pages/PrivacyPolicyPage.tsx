import { Link } from 'react-router-dom';
import { SeoSiteFrame } from '@/components/seo/SeoSiteFrame';
import './PrivacyPolicyPage.css';

const sections = [
  { id: 'information', title: 'Information FaceMeX handles' },
  { id: 'use', title: 'How information is used' },
  { id: 'ai', title: 'AI features and your content' },
  { id: 'education', title: 'Learning and career information' },
  { id: 'sharing', title: 'When information is shared' },
  { id: 'retention', title: 'Storage and retention' },
  { id: 'choices', title: 'Your choices and requests' },
  { id: 'children', title: 'Learners and classroom use' },
  { id: 'changes', title: 'Changes to this policy' },
];

export default function PrivacyPolicyPage() {
  return (
    <SeoSiteFrame>
      <main id="main-content" className="privacy-policy-main">
        <nav className="privacy-policy-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Privacy Policy</span>
        </nav>
        <header className="privacy-policy-hero">
          <p className="privacy-policy-eyebrow">FaceMeX · Learning and career tools</p>
          <h1>Privacy Policy</h1>
          <p className="privacy-policy-summary">
            This policy explains how FaceMeX handles information when you use our AI-powered
            learning, teaching and career-support features.
          </p>
          <p className="privacy-policy-updated">Last updated: 23 December 2026</p>
        </header>

        <nav className="privacy-policy-contents" aria-label="Privacy policy contents">
          <h2>On this page</h2>
          <div>
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`}>{section.title}</a>
            ))}
          </div>
        </nav>

        <div className="privacy-policy-sections">
          <section id="information">
            <span className="privacy-policy-section-number">01</span>
            <div>
              <h2>Information FaceMeX handles</h2>
              <p>
                Depending on the features you use, FaceMeX may handle account details such as
                your email address and account identifier; prompts and instructions you submit;
                documents, images or other materials you choose to upload; AI responses and
                saved workspace items; and settings needed to operate your account.
              </p>
              <p>
                The service also processes basic technical and diagnostic information, such as
                service events and error details, to operate, secure and troubleshoot FaceMeX.
                If you use teacher or classroom tools, information needed to manage a class,
                invitations, membership and learning activities may also be processed.
              </p>
            </div>
          </section>

          <section id="use">
            <span className="privacy-policy-section-number">02</span>
            <div>
              <h2>How information is used</h2>
              <p>
                We use information to authenticate your account, provide learning and career
                features you request, save your work where supported, manage subscriptions and
                classroom access, respond to support requests, maintain service reliability,
                and protect the service from misuse.
              </p>
              <p>
                This policy covers information handled through FaceMeX education and career
                features.
              </p>
            </div>
          </section>

          <section id="ai">
            <span className="privacy-policy-section-number">03</span>
            <div>
              <h2>AI features and your content</h2>
              <p>
                When you ask an AI feature for help, the prompt and any relevant content you
                provide may be sent to AI service providers so they can generate a response.
                FaceMeX and its providers may process that information to deliver the requested
                feature, maintain the service and address errors or abuse.
              </p>
              <p>
                The AI provider used can depend on the feature and current service configuration.
                Provider handling is also subject to that provider’s terms and privacy
                information. Do not submit highly sensitive information unless it is necessary
                for your request and you are permitted to share it.
              </p>
            </div>
          </section>

          <section id="education">
            <span className="privacy-policy-section-number">04</span>
            <div>
              <h2>Learning and career information</h2>
              <p>
                Study materials, questions, career interests and documents you submit can contain
                personal information. Review files before uploading and only provide information
                you have the right to use. AI-generated explanations, study guidance and career
                suggestions may be incomplete or incorrect; check important information with
                trusted educational or career sources.
              </p>
            </div>
          </section>

          <section id="sharing">
            <span className="privacy-policy-section-number">05</span>
            <div>
              <h2>When information is shared</h2>
              <p>
                Information may be made available to service providers that support account
                authentication, hosting, storage, AI processing, payments or technical
                operations, as needed to provide FaceMeX. For example, FaceMeX uses Supabase
                for authentication and database operations. Providers process information under
                their applicable terms and arrangements with FaceMeX.
              </p>
              <p>
                Information may also be disclosed where required by law or where reasonably
                necessary to protect the rights, safety and integrity of FaceMeX and its users.
              </p>
            </div>
          </section>

          <section id="retention">
            <span className="privacy-policy-section-number">06</span>
            <div>
              <h2>Storage and retention</h2>
              <p>
                Information is retained for as long as needed to provide the features you use,
                maintain your account, meet applicable obligations and resolve service or
                security issues. Retention periods may differ by information type and provider.
                Deletion from active systems may not immediately remove copies held in backups
                or records that must be retained for legitimate legal or operational reasons.
              </p>
            </div>
          </section>

          <section id="choices">
            <span className="privacy-policy-section-number">07</span>
            <div>
              <h2>Your choices and requests</h2>
              <p>
                You can review or update some account and personalization settings in FaceMeX.
                Data export and account deletion options may not be available for every account
                or feature. To request access, correction or deletion, use the available
                support options within FaceMeX. We will assess requests subject to identity
                checks, applicable law and information we are required to retain.
              </p>
              <p>
                You can also choose not to use a feature or provide optional content, although
                some features may then be unavailable.
              </p>
            </div>
          </section>

          <section id="children">
            <span className="privacy-policy-section-number">08</span>
            <div>
              <h2>Learners and classroom use</h2>
              <p>
                Teachers and educational organisations should use classroom features in line
                with their responsibilities to learners and applicable privacy rules. Share
                only the learner information needed for the classroom activity and ensure you
                have authority to provide it. A teacher’s use of FaceMeX does not replace any
                notice, consent or safeguarding duties that apply to that teacher or
                organisation.
              </p>
            </div>
          </section>

          <section id="changes">
            <span className="privacy-policy-section-number">09</span>
            <div>
              <h2>Changes to this policy</h2>
              <p>
                We may update this policy as FaceMeX features or legal requirements change.
                The latest version and its effective date will be published on this page.
              </p>
            </div>
          </section>
        </div>

        <footer className="privacy-policy-footer">
          <p>This policy applies to the FaceMeX learning and career service.</p>
          <a href="/tos">Read the FaceMeX Terms of Service</a>
        </footer>
      </main>
    </SeoSiteFrame>
  );
}
