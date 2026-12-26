import type { Metadata } from 'next';
import Link from 'next/link';
import { ManasLogo } from '@/components/brand/ManasLogo';
import { ThemeToggle } from '@/components/ThemeToggle';

export const metadata: Metadata = {
  title: 'Privacy Policy: Manas LMS Audit Bridge',
  description:
    'Privacy policy for the Manas LMS Audit Bridge browser extension used by Informatics Laboratory, Telkom University.',
  robots: {
    index: true,
    follow: true,
  },
};

const SECTIONS = [
  { id: 'scope', label: 'Scope and Purpose' },
  { id: 'data-accessed', label: 'Data Accessed' },
  { id: 'data-not-collected', label: 'Data Not Collected' },
  { id: 'transmission-storage', label: 'Transmission and Storage' },
  { id: 'permissions', label: 'Browser Permissions' },
  { id: 'contact', label: 'Changes and Contact' },
] as const;

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:focus-visible:outline-blue-400';

const LINK_STYLE = `text-primary underline underline-offset-4 decoration-primary/40 hover:decoration-primary dark:text-blue-400 dark:decoration-blue-400/40 dark:hover:decoration-blue-400 rounded-sm ${FOCUS_RING}`;

export default function LmsAuditExtensionPrivacyPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <a
        href="#main-content"
        className={`sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-foreground ${FOCUS_RING}`}
      >
        Skip to main content
      </a>

      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          <Link
            href="/"
            prefetch={false}
            className={`inline-flex min-h-11 items-center gap-2.5 rounded-md pr-2 ${FOCUS_RING}`}
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-white p-1">
              <ManasLogo className="size-full" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Manajemen Asprak
              </span>
              <span className="text-xs text-muted-foreground">Informatics Laboratory</span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              prefetch={false}
              className={`inline-flex min-h-11 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground whitespace-nowrap ${FOCUS_RING}`}
            >
              Portal Manas
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      >
        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
          <aside className="hidden lg:block">
            <nav aria-label="On this page" className="sticky top-8 self-start">
              <p className="mb-3 text-sm font-medium text-foreground">On this page</p>
              <ul className="space-y-1 border-l border-border pl-4">
                {SECTIONS.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className={`inline-flex min-h-9 items-center rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground ${FOCUS_RING}`}
                    >
                      {section.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <article className="min-w-0 max-w-2xl">
            <details className="mb-8 rounded-lg border border-border bg-card lg:hidden">
              <summary
                className={`flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden rounded-lg ${FOCUS_RING}`}
              >
                <span>Jump to section</span>
                <span aria-hidden="true" className="text-xs text-muted-foreground">
                  Show / Hide
                </span>
              </summary>
              <nav aria-label="Jump to section" className="border-t border-border px-2 py-2">
                <ul>
                  {SECTIONS.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className={`flex min-h-11 items-center rounded-md px-2 text-sm text-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS_RING}`}
                      >
                        {section.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>

            <header className="space-y-4 border-b border-border pb-8">
              <p className="text-sm text-muted-foreground">Privacy Policy · Browser Extension</p>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Manas LMS Audit Bridge
              </h1>
              <p className="text-base leading-relaxed text-foreground/90">
                This policy explains what data the Manas LMS Audit Bridge browser extension
                accesses, how it handles that data, and why each browser permission is required.
              </p>

              <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-sm text-muted-foreground">
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-medium text-foreground">Last updated:</dt>
                  <dd>December 26, 2026</dd>
                </div>
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-medium text-foreground">Extension version:</dt>
                  <dd>1.1.0</dd>
                </div>
                <div className="flex flex-wrap gap-x-1.5">
                  <dt className="font-medium text-foreground">Publisher:</dt>
                  <dd>Informatics Laboratory, Telkom University</dd>
                </div>
              </dl>
            </header>

            <section aria-label="Quick summary" className="mt-8">
              <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
                <div className="bg-card p-4">
                  <dt className="text-xs font-medium text-muted-foreground">Access mode</dt>
                  <dd className="mt-1 text-sm text-foreground">
                    Read-only, triggered only when you click Jalankan Audit.
                  </dd>
                </div>
                <div className="bg-card p-4">
                  <dt className="text-xs font-medium text-muted-foreground">Target LMS host</dt>
                  <dd className="mt-1 break-all font-mono text-[13px] text-foreground">
                    lms.telkomuniversity.ac.id
                  </dd>
                </div>
                <div className="bg-card p-4">
                  <dt className="text-xs font-medium text-muted-foreground">Session cookies</dt>
                  <dd className="mt-1 text-sm text-foreground">
                    Stay inside your browser. Never read, stored, or sent out.
                  </dd>
                </div>
                <div className="bg-card p-4">
                  <dt className="text-xs font-medium text-muted-foreground">Quiz passwords</dt>
                  <dd className="mt-1 text-sm text-foreground">
                    Hashed locally with SHA-256 before transmission.
                  </dd>
                </div>
              </dl>
            </section>

            <div className="mt-10 space-y-10 text-sm leading-relaxed text-foreground/90 sm:text-[15px]">
              <section id="scope" className="scroll-mt-8 space-y-3">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  Scope and Purpose
                </h2>
                <p>
                  Manas LMS Audit Bridge is an internal browser extension maintained by the
                  Informatics Laboratory at Telkom University. It connects the Audit PJ Modul page
                  on the Manajemen Asprak portal (
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    manas.iflab.web.id
                  </code>
                  ) with the Telkom University Moodle LMS (
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground break-all">
                    lms.telkomuniversity.ac.id
                  </code>
                  ) so laboratory coordinators can verify practicum schedules and activity settings.
                </p>
                <p>
                  The extension performs strictly read-only requests and runs only after an
                  authorized user clicks an action on the Manas portal, such as loading enrolled
                  practicum courses, running an audit, or inferring audit rules from a module
                  section. It does not run scheduled polling, background tracking, or automated
                  modifications on Moodle.
                </p>
              </section>

              <section id="data-accessed" className="scroll-mt-8 space-y-3">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  Data Accessed
                </h2>
                <p>
                  When you explicitly start an audit or rule check, the extension reads course
                  configuration metadata from your currently signed-in LMS session:
                </p>
                <ul className="list-disc space-y-2 pl-5">
                  <li>
                    Enrolled course list entries (course ID, shortname, fullname, category, and
                    visibility flag).
                  </li>
                  <li>
                    Course section metadata (section existence and title) and course group IDs with
                    their class names.
                  </li>
                  <li>
                    Quiz and assignment configuration fields (activity ID, title, module type,
                    visibility, open/close/cutoff timestamps, time limit, allowed attempts, grading
                    method, navigation method, assignment submission settings, and conditional
                    access restriction rules).
                  </li>
                  <li>
                    Whether a quiz password is set, paired with a SHA-256 hash computed locally in
                    your browser so the portal can verify paired activities share the same password
                    without receiving the plaintext value.
                  </li>
                </ul>
              </section>

              <section id="data-not-collected" className="scroll-mt-8">
                <div className="rounded-lg border border-border bg-card p-5 sm:p-6 space-y-3">
                  <h2 className="text-xl font-semibold tracking-tight text-foreground">
                    Data Not Collected
                  </h2>
                  <p className="text-foreground/90">
                    The extension does not access, collect, or transmit any of the following:
                  </p>
                  <ul className="list-disc space-y-2 pl-5 text-foreground/90">
                    <li>
                      Session cookies, including{' '}
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                        MoodleSession
                      </code>
                      , single sign-on tokens, or account passwords.
                    </li>
                    <li>Plaintext quiz passwords, which never leave your browser context.</li>
                    <li>
                      Student personal data, names, student ID numbers, grades, quiz attempts, or
                      assignment submissions.
                    </li>
                    <li>Browsing history, analytics, advertising identifiers, or telemetry.</li>
                  </ul>
                </div>
              </section>

              <section id="transmission-storage" className="scroll-mt-8 space-y-3">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  Transmission and Storage
                </h2>
                <p>
                  Requests to{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground break-all">
                    https://lms.telkomuniversity.ac.id
                  </code>{' '}
                  use your browser&apos;s built-in session handling directly from the extension
                  background script. Parsed configuration snapshots are returned via{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    window.postMessage
                  </code>{' '}
                  only to the active tab on an authorized Manas portal origin listed in the
                  extension manifest (
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    *.iflab.web.id
                  </code>
                  ,{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    *.iflabdev.workers.dev
                  </code>
                  ,{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    *.telkomuniversity.ac.id
                  </code>
                  , and local development origins).
                </p>
                <p>
                  The extension does not persist any data to browser extension storage,{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    localStorage
                  </code>
                  , or{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                    IndexedDB
                  </code>
                  . Once transmitted to the Manas portal during an audit, audit findings are stored
                  in the laboratory&apos;s backend database under the portal&apos;s role-based
                  access controls. No data is sold, rented, or shared with third parties.
                </p>
              </section>

              <section id="permissions" className="scroll-mt-8 space-y-4">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  Browser Permissions
                </h2>
                <p>
                  The extension requests only the permissions defined in version 1.1.0 of its
                  manifest:
                </p>

                <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                  <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
                    <div className="min-w-0">
                      <p className="font-mono text-[13px] font-medium text-foreground">
                        host_permissions
                      </p>
                      <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">
                        https://lms.telkomuniversity.ac.id/*
                      </p>
                    </div>
                    <p className="min-w-0 text-sm text-foreground/90">
                      Required to send read-only requests for course lists, group mappings, course
                      structure, and activity configuration pages using your active LMS session.
                      The extension blocks requests to any other origin.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
                    <div className="min-w-0">
                      <p className="font-mono text-[13px] font-medium text-foreground">activeTab</p>
                    </div>
                    <p className="min-w-0 text-sm text-foreground/90">
                      Used only when you open the extension popup so it can read the active
                      tab&apos;s URL and indicate whether the tab is on the Manas portal, on the
                      LMS, or on another site.
                    </p>
                  </div>
                </div>
              </section>

              <section id="contact" className="scroll-mt-8 space-y-3">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  Changes and Contact
                </h2>
                <p>
                  If extension behavior or permissions change in a future release, we will update
                  this page and revise the date listed at the top.
                </p>
                <p>
                  For questions or data inquiries regarding Manas LMS Audit Bridge, contact the
                  Informatics Laboratory (IFLAB), Telkom University through the internal portal at{' '}
                  <a
                    href="https://manas.iflab.web.id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={LINK_STYLE}
                  >
                    https://manas.iflab.web.id
                  </a>
                  .
                </p>
              </section>
            </div>
          </article>
        </div>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>Informatics Laboratory, Telkom University</p>
          <Link
            href="/"
            prefetch={false}
            className={`inline-flex min-h-11 items-center rounded-sm text-sm text-foreground hover:underline underline-offset-4 ${FOCUS_RING}`}
          >
            Open Manas Portal
          </Link>
        </div>
      </footer>
    </div>
  );
}
