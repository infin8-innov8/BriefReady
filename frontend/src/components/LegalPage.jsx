import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  EnvelopeSimple,
  FileText,
  Sparkle,
} from '@phosphor-icons/react'

const LEGAL_EMAIL = 'pranav.vasankar@gmail.com'
const UPDATED_DATE = 'January 1, 2027'

function Bullets({ items }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-sm leading-7 text-muted">
          <CheckCircle size={16} weight="fill" className="mt-1.5 shrink-0 text-teal" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  )
}

function SubHeading({ children }) {
  return (
    <h3 className="mt-6 text-sm font-bold uppercase tracking-[0.12em] text-strong">{children}</h3>
  )
}

function LegalShell({
  badge,
  title,
  description,
  sections,
  onGoHome,
  otherLabel,
  onOpenOther,
  children,
}) {
  return (
    <div className="relative overflow-hidden pb-20 pt-28 sm:pt-32 lg:pt-36">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="paper-grid absolute inset-x-0 top-0 h-[360px] opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-28 top-10 h-[360px] w-[360px] rounded-full bg-glow-teal opacity-55 blur-3xl" />
        <div className="absolute -left-24 top-48 h-[260px] w-[260px] rounded-full bg-glow-amber opacity-45 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted transition hover:text-strong"
        >
          <ArrowLeft size={15} weight="bold" />
          Back to BriefReady
        </button>

        <div className="mt-8 max-w-4xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-surface/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-teal shadow-sm backdrop-blur">
            <Sparkle size={13} weight="fill" />
            {badge}
          </span>
          <h1 className="mt-5 font-display text-[40px] font-semibold leading-[1.06] tracking-[-0.03em] text-strong sm:text-[52px] lg:text-[58px] text-balance">
            {title}
          </h1>
          <p className="mt-5 max-w-3xl text-[15.5px] leading-7 text-muted text-pretty sm:text-base">
            {description}
          </p>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface/85 p-4 shadow-sm backdrop-blur">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">Effective date</p>
            <p className="mt-1.5 text-sm font-bold text-strong">{UPDATED_DATE}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface/85 p-4 shadow-sm backdrop-blur">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">Last updated</p>
            <p className="mt-1.5 text-sm font-bold text-strong">{UPDATED_DATE}</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface/85 p-4 shadow-sm backdrop-blur">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">Legal contact</p>
            <a
              href={`mailto:${LEGAL_EMAIL}`}
              className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-bold text-teal underline-offset-4 hover:underline"
            >
              <EnvelopeSimple size={15} weight="bold" />
              {LEGAL_EMAIL}
            </a>
          </div>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
          <article className="min-w-0 space-y-5">{children}</article>

          <aside className="order-first lg:order-none lg:sticky lg:top-24">
            <div className="rounded-2xl border border-line bg-surface/90 p-5 shadow-sm backdrop-blur">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.15em] text-muted">
                <FileText size={15} className="text-teal" />
                On this page
              </p>
              <nav aria-label="Document sections" className="mt-3 max-h-[55vh] space-y-1 overflow-y-auto pr-1 lg:max-h-[65vh]">
                {sections.map((section, index) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-xs font-semibold leading-5 text-muted transition hover:bg-soft hover:text-strong"
                  >
                    <span className="mt-px w-4 shrink-0 text-[10px] font-bold text-teal/80">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{section.title}</span>
                  </a>
                ))}
              </nav>
              <div className="mt-4 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={onOpenOther}
                  className="inline-flex w-full items-center justify-between gap-2 rounded-xl bg-soft px-3.5 py-2.5 text-left text-xs font-bold text-strong transition hover:bg-teal/10 hover:text-teal"
                >
                  {otherLabel}
                  <ArrowRight size={14} weight="bold" />
                </button>
                <p className="mt-3 text-[11px] leading-5 text-muted">
                  Questions about this document? Email{' '}
                  <a
                    href={`mailto:${LEGAL_EMAIL}`}
                    className="font-bold text-teal underline-offset-2 hover:underline"
                  >
                    {LEGAL_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

function SectionCard({ id, number, title, children }) {
  return (
    <section
      id={id}
      className="scroll-mt-28 rounded-[26px] border border-line bg-surface/95 p-5 shadow-sm sm:p-7"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal/10 text-xs font-bold text-teal ring-1 ring-teal/15">
          {String(number).padStart(2, '0')}
        </span>
        <h2 className="mt-1.5 font-display text-[25px] font-semibold leading-tight tracking-[-0.015em] text-strong sm:text-[28px]">
          {title}
        </h2>
      </div>
      <div className="mt-4 space-y-3 text-sm leading-7 text-muted sm:pl-[50px]">{children}</div>
    </section>
  )
}

const TERMS_SECTIONS = [
  {
    id: 'terms-acceptance',
    title: 'Agreement to These Terms',
    body: (
      <>
        <p>
          These Terms and Conditions (“Terms”, “Agreement”) constitute a legally binding agreement
          between you (“User”, “You”, or “Your”) and the operators and developers of BriefReady
          (“BriefReady”, “we”, “us”, or “our”, developed under team infin8-innov8 by Pranav Vasantkar
          and Manasvi Waghmare).
        </p>
        <p>
          By accessing or using the website located at briefready-frontend-sooty.vercel.app (or any
          associated domain, repository, API, or staging deployment) and its related services
          (collectively, the “Service”), you confirm that you have read, understood, and agreed to be
          bound by these Terms. If you do not agree, you must immediately discontinue using the
          Service.
        </p>
      </>
    ),
  },
  {
    id: 'description-of-service',
    title: 'Description of Service',
    body: (
      <>
        <p>
          BriefReady is an evidence-first, automated client-intake software utility designed for
          freelancers, agencies, consultants, and builders. The Service ingests unformatted client
          communications (such as messages from WhatsApp, Slack, email, or chat threads) and parses
          them into:
        </p>
        <Bullets
          items={[
            'Grounded draft briefs categorized into Confirmed, Unclear, and Missing scope points.',
            'Categorized deliverable checklists and prioritized clarifying questions.',
            'Temporary guest sessions (“Guest Mode”) and saved project drafts for registered accounts.',
          ]}
        />
      </>
    ),
  },
  {
    id: 'eligibility-and-accounts',
    title: 'User Eligibility and Account Responsibility',
    body: (
      <>
        <SubHeading>Age Requirement</SubHeading>
        <p>
          You must be at least eighteen (18) years of age, or the age of majority in your
          jurisdiction, to use this Service.
        </p>
        <SubHeading>Account Security</SubHeading>
        <p>
          If you create an account to save drafts and persistent project data, you are solely
          responsible for safeguarding your authentication credentials and for all activities that
          occur under your account.
        </p>
      </>
    ),
  },
  {
    id: 'client-communications',
    title: 'Third-Party Client Communications & Confidentiality Warranty',
    body: (
      <>
        <p>
          Because the core workflow of BriefReady involves pasting text originating from your
          clients, partners, or third parties, you acknowledge, represent, and warrant that:
        </p>
        <Bullets
          items={[
            <>
              <strong className="font-bold text-strong">Authority and Consent:</strong> You possess
              all necessary legal rights, client consents, and statutory authority to copy, paste,
              transmit, and process the third-party messages you submit into BriefReady.
            </>,
            <>
              <strong className="font-bold text-strong">Contractual Compliance:</strong> Your
              submission of client text does not violate any Non-Disclosure Agreement (NDA),
              commercial client contract, employment policy, trade secret law, or common-law duty of
              confidentiality.
            </>,
            <>
              <strong className="font-bold text-strong">No Regulated Sensitive Data:</strong> You
              agree strictly not to paste or process any:
              <Bullets
                items={[
                  'Account passwords, API keys, or private security tokens.',
                  'Payment card data, banking details, or financial account numbers.',
                  'Government-issued personal identifiers (e.g., Aadhaar, PAN, Passport, Social Security numbers).',
                  'Protected health information or sensitive personal data under applicable data privacy laws.',
                ]}
              />
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: 'ai-disclaimers',
    title: 'Artificial Intelligence & Algorithmic Parsing Disclaimers',
    body: (
      <>
        <p>
          BriefReady applies algorithmic parsing, natural language processing, and third-party large
          language model (LLM) APIs to analyze messages and generate draft outputs.
        </p>
        <Bullets
          items={[
            <>
              <strong className="font-bold text-strong">No Professional or Commercial Advice:</strong>{' '}
              The outputs, tags, and suggested client questions generated by BriefReady are
              recommendations provided strictly for organizational and workflow assistance. They do
              not constitute formal legal, financial, or commercial cost-estimation advice.
            </>,
            <>
              <strong className="font-bold text-strong">Independent Human Oversight:</strong> You
              retain sole, non-delegable responsibility for reviewing, editing, and verifying every
              parsed fact, checklist item, estimate, and question before sending it to your client or
              entering into commercial commitments.
            </>,
            <>
              <strong className="font-bold text-strong">No Guarantee of Exhaustive Detection:</strong>{' '}
              While BriefReady enforces a source-grounded model (“zero silent assumptions”), we do
              not warrant or guarantee that the Service will detect every potential scope creep,
              contractual ambiguity, or project omission.
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: 'intellectual-property',
    title: 'Intellectual Property Rights',
    body: (
      <Bullets
        items={[
          <>
            <strong className="font-bold text-strong">Your Data & Generated Briefs:</strong> As
            between you and BriefReady, you retain full title, ownership, and all intellectual
            property rights in and to the original text you submit and the resulting compiled briefs
            or client questions you export.
          </>,
          <>
            <strong className="font-bold text-strong">License to BriefReady:</strong> You grant
            BriefReady a worldwide, non-exclusive, royalty-free, limited license solely to host,
            transmit, parse, structure, and display your submitted text for the operational purpose
            of executing your session and generating the brief.
          </>,
          <>
            <strong className="font-bold text-strong">Platform Intellectual Property:</strong> All
            software, source code, UI/UX designs, algorithms, classification rules, databases, logos,
            and trademarks associated with BriefReady and team infin8-innov8 are the exclusive
            intellectual property of BriefReady and its creators.
          </>,
        ]}
      />
    ),
  },
  {
    id: 'data-processing',
    title: 'Data Processing and Third-Party Sub-processors',
    body: (
      <>
        <SubHeading>Guest Mode Lifecycle</SubHeading>
        <p>
          In Guest Mode, brief reviews and parsed data are temporary and scheduled to automatically
          expire from active session storage within twenty-four (24) hours.
        </p>
        <SubHeading>Sub-processors</SubHeading>
        <p>
          You acknowledge that BriefReady utilizes third-party infrastructure providers to deliver
          its services, including cloud hosting providers (such as Vercel) and enterprise LLM API
          providers (such as Google Cloud Vertex/Gemini or OpenAI APIs). Transmissions through these
          vendors are governed by enterprise data-handling practices that prohibit the use of
          customer API payloads for public model training.
        </p>
      </>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable Use Policy',
    body: (
      <>
        <p>You agree not to use the Service to:</p>
        <Bullets
          items={[
            'Process unlawful, defamatory, harassing, sexually explicit, or infringing content.',
            'Reverse engineer, decompile, extract source code, or mirror the application without prior written consent.',
            'Use automated bots, scrapers, or scripts to flood API endpoints or bypass session rate limits.',
            'Interfere with or compromise the system integrity, network security, or availability of the Service.',
          ]}
        />
      </>
    ),
  },
  {
    id: 'voluntary-contributions',
    title: 'Voluntary Contributions (“Buy Us a Coffee”)',
    body: (
      <>
        <p>
          Any financial contributions made through the “Buy us a coffee” mechanism or integrated
          payment buttons are voluntary gifts to support ongoing development and maintenance. These
          contributions:
        </p>
        <Bullets
          items={[
            'Do not constitute an investment, equity share, or commercial partnership.',
            'Do not confer any guaranteed Service Level Agreement (SLA), priority support, or feature entitlement.',
            'Are final, non-creditable, and strictly non-refundable.',
          ]}
        />
      </>
    ),
  },
  {
    id: 'warranty-disclaimer',
    title: 'Disclaimer of Warranties',
    body: (
      <p>
        The Service is provided strictly on an “AS IS” and “AS AVAILABLE” basis. To the fullest
        extent permitted by applicable law, BriefReady disclaims all warranties of any kind, whether
        express, implied, statutory, or otherwise, including but not limited to the implied
        warranties of merchantability, fitness for a particular purpose, accuracy, and
        non-infringement.
      </p>
    ),
  },
  {
    id: 'limitation-of-liability',
    title: 'Limitation of Liability',
    body: (
      <>
        <p>To the maximum extent permitted by applicable law:</p>
        <Bullets
          items={[
            <>
              <strong className="font-bold text-strong">Exclusion of Damages:</strong> In no event
              shall BriefReady, its developers (Pranav Vasantkar, Manasvi Waghmare), or team
              infin8-innov8 be liable for any indirect, incidental, consequential, special, or
              punitive damages, including loss of profits, lost clients, scope creep losses, project
              disputes, or business interruption, arising out of or in connection with your use of
              the Service.
            </>,
            <>
              <strong className="font-bold text-strong">Monetary Cap:</strong> Our total aggregate
              liability for all claims arising out of or relating to these Terms or the Service shall
              not exceed the amount actually paid by you to BriefReady in the preceding three (3)
              months, or ₹1,000 INR (One Thousand Indian Rupees), whichever is lower.
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: 'indemnification',
    title: 'Indemnification',
    body: (
      <>
        <p>
          You agree to indemnify, defend, and hold harmless BriefReady and its creators from and
          against any claims, liabilities, losses, damages, and reasonable legal fees arising out of:
        </p>
        <Bullets
          items={[
            'Your breach of any representation, warranty, or obligation in these Terms.',
            'Any claim by a third party or your client that text or materials submitted by you into BriefReady infringed their intellectual property or violated a contractual duty of confidentiality.',
          ]}
        />
      </>
    ),
  },
  {
    id: 'governing-law',
    title: 'Governing Law and Jurisdiction',
    body: (
      <p>
        These Terms and any dispute or claim arising out of them shall be governed by and construed
        in accordance with the substantive laws of the Republic of India, without regard to conflict
        of law principles. You irrevocably submit to the exclusive jurisdiction of the competent
        courts located in Pune, Maharashtra, India.
      </p>
    ),
  },
  {
    id: 'modifications',
    title: 'Modifications to Terms',
    body: (
      <p>
        We reserve the right to revise these Terms at any time. Any updates will be posted to this
        page with an updated “Last Updated” timestamp. Your continued use of the Service following
        such revisions confirms your acceptance of the updated Terms.
      </p>
    ),
  },
  {
    id: 'grievance-officer',
    title: 'Grievance Officer and Contact Details',
    body: (
      <>
        <p>
          In accordance with the Information Technology Act, 2000, the IT (Intermediary Guidelines)
          Rules, and the Digital Personal Data Protection (DPDP) Act, 2023, you may address inquiries
          or grievances to our designated Grievance Officer:
        </p>
        <div className="mt-4 rounded-2xl border border-teal/20 bg-teal-tint/60 p-4 sm:p-5">
          <dl className="grid gap-2.5 text-sm leading-6 sm:grid-cols-[150px_minmax(0,1fr)]">
            {[
              ['Project', 'BriefReady (infin8-innov8/BriefReady)'],
              ['Developers', 'Pranav Vasantkar & Manasvi Waghmare'],
              ['Grievance Officer', 'Pranav Vasantkar'],
              ['Designation', 'Co-Creator / Technical Lead'],
              ['Jurisdiction & Location', 'Pune, Maharashtra, India'],
              ['Email', LEGAL_EMAIL],
            ].map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted sm:pt-0.5">
                  {label}
                </dt>
                <dd className="font-semibold text-strong">
                  {label === 'Email' ? (
                    <a
                      href={`mailto:${LEGAL_EMAIL}`}
                      className="text-teal underline-offset-4 hover:underline"
                    >
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </>
    ),
  },
]

export function TermsPage({ onGoHome, onOpenPrivacy }) {
  return (
    <LegalShell
      badge="Legal"
      title="Terms & Conditions"
      description="The rules for using BriefReady, including client confidentiality responsibilities, AI disclaimers, acceptable use, and liability terms."
      sections={TERMS_SECTIONS}
      onGoHome={onGoHome}
      otherLabel="Read our Privacy Policy"
      onOpenOther={onOpenPrivacy}
    >
      {TERMS_SECTIONS.map((section, index) => (
        <SectionCard key={section.id} id={section.id} number={index + 1} title={section.title}>
          {section.body}
        </SectionCard>
      ))}
    </LegalShell>
  )
}

const PRIVACY_SECTIONS = [
  {
    id: 'privacy-overview',
    title: 'Overview and Scope',
    body: (
      <>
        <p>
          This Privacy Policy explains how BriefReady (“BriefReady”, “we”, “us”, or “our”, operated
          by team infin8-innov8 by Pranav Vasantkar and Manasvi Waghmare) collects, uses, stores,
          and protects information when you use the BriefReady website, application, APIs, calendar,
          and client review features (collectively, the “Service”).
        </p>
        <p>
          BriefReady is an evidence-first client-intake tool. We aim to collect only the information
          needed to turn submitted client messages into source-grounded draft briefs, review
          workflows, shared calendars, and related account features. This Policy does not cover
          third-party websites or services that we do not control.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-data-we-collect',
    title: 'Information We Collect',
    body: (
      <>
        <SubHeading>Account information</SubHeading>
        <p>
          When you create an account, we collect your name and email address, and we store your
          password in a salted, irreversible hash. Sign-in and password-reset verification codes are
          stored as hashes with limited validity and attempt limits. We also store account
          authentication tokens in hashed form so you can stay signed in until the token expires or
          you sign out.
        </p>
        <SubHeading>Review requests and briefs</SubHeading>
        <p>
          We process the client messages, follow-up messages, edited wording, project names, and
          generated briefs, questions, checklists, and approval responses you submit or create. For
          registered accounts, saved chats and drafts are stored in our database, including chats
          you move to Trash until you permanently delete them.
        </p>
        <SubHeading>Client approval links</SubHeading>
        <p>
          When you share a final scope with a client, we store the project name, analysis content,
          approval status, client response, response history, and notification preference associated
          with the review link. The client may submit their name or decision through the approval
          form; we use that information to display and email the response to you.
        </p>
        <SubHeading>Calendar information</SubHeading>
        <p>
          If you use BriefReady Calendar, we store calendar names, descriptions, colors, membership
          roles and invitation emails, event details (such as title, description, location/platform,
          event type, priority, dates, times, and all-day status), and shared calendar invitations
          and responses.
        </p>
        <SubHeading>Email and verification data</SubHeading>
        <p>
          We use your email address to send one-time verification codes, password-reset codes,
          account welcome messages, final-approval notifications, and calendar invitations.
          Verification emails are sent through the configured mail service and may include delivery
          metadata.
        </p>
        <SubHeading>Technical and security data</SubHeading>
        <p>
          Our servers log limited request metadata such as the request path, HTTP status, duration,
          and application events. Our self-hosted CAPTCHA service processes browser challenge
          responses, network request information, and limited rate-limiting data to distinguish
          humans from automated abuse. We do not place third-party advertising or analytics cookies.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-how-we-use',
    title: 'How We Use Information',
    body: (
      <Bullets
        items={[
          'Provide, operate, and secure the Service, including guest review sessions, saved accounts, brief analysis, final approvals, and shared calendars.',
          'Generate source-grounded briefs, checklists, questions, enhanced notes, and email notifications.',
          'Authenticate accounts, send verification codes, reset passwords, and prevent unauthorised access or abuse.',
          'Verify human submissions using CAPTCHA on signup, sign-in, and guest review requests, while signed-in users skip the guest CAPTCHA.',
          'Maintain reliability, troubleshoot errors, enforce rate limits, and improve the Service.',
          'Respond to support, privacy, and legal enquiries.',
        ]}
      />
    ),
  },
  {
    id: 'privacy-legal-bases',
    title: 'Consent and Legal Bases',
    body: (
      <>
        <p>
          We process personal data with your consent when you create an account, submit content,
          invite calendar members, send a final approval link, or contact us. We also process
          information as necessary to provide the Service you request, to comply with legal
          obligations, and to protect the Service and its users from fraud, abuse, and security
          threats.
        </p>
        <p>
          You may withdraw consent at any time by contacting us, but withdrawal may mean you can no
          longer use features that require the relevant data (for example, we cannot maintain your
          account without your email address).
        </p>
      </>
    ),
  },
  {
    id: 'privacy-ai-processing',
    title: 'AI Processing and Automated Analysis',
    body: (
      <>
        <p>
          BriefReady sends the text you submit to configured large language model (LLM) providers to
          produce draft briefs, prioritized questions, checklists, and enhanced calendar notes. We
          instruct the model to rely only on the supplied wording and not to invent missing facts,
          but automated output may still be incomplete or inaccurate. You remain responsible for
          reviewing and verifying every output before relying on it or sending it to a client.
        </p>
        <p>
          Please do not submit passwords, API keys, payment card details, government identifiers,
          health information, or other sensitive personal data. Our Terms prohibit this use.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-guest-and-retention',
    title: 'Guest Sessions, Review Links, and Retention',
    body: (
      <>
        <SubHeading>Guest Mode</SubHeading>
        <p>
          Guest review session text and parsed state are stored temporarily in Redis and are
          scheduled to expire automatically within twenty-four (24) hours (or the configured session
          TTL). Some browser storage may keep an opaque session identifier and local draft state
          until you close the tab, clear browser storage, or the temporary server session expires.
        </p>
        <SubHeading>Registered accounts</SubHeading>
        <p>
          Saved chats, saved requests, calendar data, approvals, and account records are retained
          while your account remains active and as needed to provide the Service. Chats and
          calendars moved to Trash remain stored until you permanently delete them or request
          account deletion. Some records may be retained longer where required for legal, security,
          or dispute-resolution purposes.
        </p>
        <SubHeading>Client approval data</SubHeading>
        <p>
          Final approval links and their responses remain available until the link is cancelled or
          the associated record is removed, so that you and your client can refer to the final
          scope. You are responsible for sharing approval links only with intended recipients.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-sharing',
    title: 'Sharing and Sub-processors',
    body: (
      <>
        <p>
          We do not sell personal data. We share information only with service providers that help
          us operate the Service, and only as needed for their function:
        </p>
        <Bullets
          items={[
            'Cloud hosting and deployment providers (such as Vercel) for serving the frontend and backend.',
            'Database and Redis infrastructure providers for account data, saved content, temporary review sessions, and rate limiting.',
            'Configured enterprise LLM API providers (such as Google Cloud Vertex/Gemini or OpenAI APIs) for request analysis and calendar note enhancement.',
            'Email delivery providers for one-time codes, account messages, approval notifications, and calendar invitations.',
          ]}
        />
        <p>
          We may also disclose information if required by law, to protect the rights and safety of
          BriefReady or its users, or in connection with a reorganisation, subject to appropriate
          safeguards. Our self-hosted Cap CAPTCHA service is operated by us rather than an
          advertising network.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-security',
    title: 'Security',
    body: (
      <>
        <p>
          We use technical and organisational safeguards designed to protect information, including
          hashed passwords and authentication tokens, scoped authorisation checks, expiring
          verification codes, rate limits, and encrypted HTTPS transport in deployed environments.
        </p>
        <p>
          No method of transmission or storage is completely secure. You are responsible for keeping
          your password, verification codes, and approval links confidential, and for telling us
          promptly if you believe your account has been compromised.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-your-rights',
    title: 'Your Rights and Choices',
    body: (
      <>
        <p>
          Subject to applicable law, including the Digital Personal Data Protection Act, 2023, you
          may request to access, correct, update, or erase personal data we hold about you; withdraw
          consent; object to or restrict certain processing; or ask how your information is shared.
          You can also delete individual chats and calendars through the Service, or sign out to
          revoke the current browser session.
        </p>
        <p>
          To make a request, email{' '}
          <a
            href={`mailto:${LEGAL_EMAIL}`}
            className="font-bold text-teal underline-offset-4 hover:underline"
          >
            {LEGAL_EMAIL}
          </a>
          . We may need to verify your identity before acting on a request. You may also contact our
          Grievance Officer using the details below.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-browser-storage',
    title: 'Cookies and Browser Storage',
    body: (
      <>
        <p>
          BriefReady uses browser storage rather than advertising cookies. In your browser, we may
          store your authentication token and basic profile so you remain signed in, an opaque
          identifier for a temporary review session, your chosen light or dark theme, and a draft of
          a client approval response so you do not lose it while editing. You can clear this data
          through your browser settings, though doing so may sign you out or discard local drafts.
        </p>
        <p>
          The CAPTCHA widget may store limited technical state needed to complete a challenge. It
          does not use third-party advertising cookies.
        </p>
      </>
    ),
  },
  {
    id: 'privacy-children',
    title: 'Children’s Privacy',
    body: (
      <p>
        The Service is intended for users who are at least eighteen (18) years of age or the age of
        majority in their jurisdiction. We do not knowingly collect personal data from children. If
        you believe a child has provided us personal data, contact us and we will take appropriate
        steps to delete it.
      </p>
    ),
  },
  {
    id: 'privacy-international-transfers',
    title: 'International Transfers',
    body: (
      <p>
        Our service providers may process information in countries other than the country where you
        live. Where we transfer personal data across borders, we use contractual and organisational
        safeguards consistent with applicable law, including India’s Digital Personal Data
        Protection Act, 2023, and the terms of our enterprise providers.
      </p>
    ),
  },
  {
    id: 'privacy-changes',
    title: 'Changes to This Policy',
    body: (
      <p>
        We may update this Privacy Policy from time to time. We will post the revised version on
        this page with a new “Last Updated” date. If changes are material, we may take reasonable
        steps to notify account holders. Your continued use of the Service after an update means
        you have reviewed the revised Policy.
      </p>
    ),
  },
  {
    id: 'privacy-contact',
    title: 'Grievance Officer and Contact',
    body: (
      <>
        <p>
          For privacy questions, data rights requests, or grievances under the Information
          Technology Act, 2000, the IT (Intermediary Guidelines) Rules, and the Digital Personal
          Data Protection Act, 2023, contact:
        </p>
        <div className="mt-4 rounded-2xl border border-teal/20 bg-teal-tint/60 p-4 sm:p-5">
          <dl className="grid gap-2.5 text-sm leading-6 sm:grid-cols-[150px_minmax(0,1fr)]">
            {[
              ['Project', 'BriefReady (infin8-innov8/BriefReady)'],
              ['Developers', 'Pranav Vasantkar & Manasvi Waghmare'],
              ['Grievance Officer', 'Pranav Vasantkar'],
              ['Designation', 'Co-Creator / Technical Lead'],
              ['Location', 'Pune, Maharashtra, India'],
              ['Email', LEGAL_EMAIL],
            ].map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted sm:pt-0.5">
                  {label}
                </dt>
                <dd className="font-semibold text-strong">
                  {label === 'Email' ? (
                    <a
                      href={`mailto:${LEGAL_EMAIL}`}
                      className="text-teal underline-offset-4 hover:underline"
                    >
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </>
    ),
  },
]

export function PrivacyPage({ onGoHome, onOpenTerms }) {
  return (
    <LegalShell
      badge="Privacy"
      title="Privacy Policy"
      description="How BriefReady handles account details, client request text, temporary sessions, calendars, approvals, and CAPTCHA verification data."
      sections={PRIVACY_SECTIONS}
      onGoHome={onGoHome}
      otherLabel="Read our Terms & Conditions"
      onOpenOther={onOpenTerms}
    >
      {PRIVACY_SECTIONS.map((section, index) => (
        <SectionCard key={section.id} id={section.id} number={index + 1} title={section.title}>
          {section.body}
        </SectionCard>
      ))}
    </LegalShell>
  )
}
