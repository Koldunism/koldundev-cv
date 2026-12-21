import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  INTERNATIONAL_TRANSFERS,
  PROCESSORS,
  QUESTION_RETENTION_DAYS,
  USES_COOKIES,
} from "@/modules/privacy/domain/privacy-policy";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { outlineButtonInteractive } from "../_shared/button-styles";
import { FooterEmail } from "../_shared/footer-email";

export const dynamic = "error";

export const metadata: Metadata = {
  title: "Privacy notice",
  description:
    "What this site records when you use it, why, for how long, and how to have it deleted.",
};

// Only the split address reaches the client (A-03): it is assembled in the browser.
const { emailParts } = toCvView(loadCv(), null);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-serif text-h3">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function PrivacyPage() {
  const days = QUESTION_RETENTION_DAYS;
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[720px] flex-col gap-10 px-5 py-16 md:px-8"
    >
      <header className="flex flex-col gap-3">
        <h1 className="font-serif text-h2">Privacy notice</h1>
        <p className="text-body text-text-secondary">
          This site is a CV. It records as little as it can, and nothing that identifies you.
        </p>
      </header>

      <Section id="collected" title="§1 What is collected">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
          <li>
            Anonymous usage analytics: which view you open and whether you use Ask or Job Fit, never
            what you type.{" "}
            {USES_COOKIES ? "" : "No cookies are set and nothing is stored in your browser."}
          </li>
          <li>
            The questions you ask to &lsquo;Ask this document&rsquo;, stored without your IP
            address.
          </li>
          <li>
            Your IP address only as a salted hash that changes every day, to limit the number of
            requests per visitor. The address itself is never stored.
          </li>
          <li>Job descriptions you paste into Job Fit are never stored.</li>
        </ul>
        <p className="text-body">Providers that process this data:</p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-body">
          {PROCESSORS.map((processor) => (
            <li key={processor.name}>
              <strong>{processor.name}</strong>: {processor.purpose}.
            </li>
          ))}
        </ul>
        <p className="text-body">{INTERNATIONAL_TRANSFERS}</p>
      </Section>

      <Section id="why" title="§2 Why">
        <p className="text-body">
          To know whether the features are used, to keep the service available at a bounded cost,
          and to improve the answers. Nothing is sold, shared for advertising or used to profile
          you.
        </p>
      </Section>

      <Section id="retention" title="§3 Retention">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
          <li>Questions are kept up to {days} days and then permanently deleted (hard delete).</li>
          <li>The daily IP hash is useless the next day and is purged with its counters.</li>
          <li>Analytics events are kept for the retention of PostHog&rsquo;s plan, anonymously.</li>
          <li>Job descriptions: not stored, so there is nothing to delete.</li>
        </ul>
      </Section>

      <Section id="contact" title="§4 Contact to delete">
        <p className="text-body">
          To have a question deleted before the {days} days, or for anything else about your data,
          write to <FooterEmail parts={emailParts} />. Quote the question as you remember it; there
          is no account to look it up by.
        </p>
      </Section>

      <div>
        <Link href="/" className={outlineButtonInteractive}>
          → Back to the document
        </Link>
      </div>
    </main>
  );
}
