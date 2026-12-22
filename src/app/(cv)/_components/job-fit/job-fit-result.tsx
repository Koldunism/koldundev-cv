import type { RefObject } from "react";
import type { FitStatus, JobFitResponse, RequirementFit } from "@/shared/contracts/job-fit";
import { panelOutlineButton, primaryButton } from "../../../_shared/button-styles";
import { headlineOf } from "../../_lib/job-fit-session";
import { CitationChip } from "../ask/citation-chip";

const STATUS: Record<FitStatus, { icon: string; text: string; className: string }> = {
  match: { icon: "✓", text: "Match", className: "text-status-success" },
  partial: { icon: "◐", text: "Partial", className: "text-status-warning" },
  gap: { icon: "✕", text: "Gap", className: "text-status-danger" },
};

function StatusLabel({ status }: { status: FitStatus }) {
  const { icon, text, className } = STATUS[status];
  return (
    <span className={`whitespace-nowrap font-mono text-ui ${className}`}>
      <span aria-hidden="true">{icon}&nbsp;</span>
      {text}
    </span>
  );
}

function EvidenceCell({ item, onFollow }: { item: RequirementFit; onFollow: () => void }) {
  if (item.status === "gap") {
    return <p className="font-serif text-body text-text-muted">No evidence in my CV</p>;
  }
  return (
    <div className="flex flex-col items-start gap-2">
      {item.evidence.map((evidence) => (
        <div
          key={`${evidence.sectionId}|${evidence.quote}`}
          className="flex flex-col items-start gap-2"
        >
          <q className="font-serif text-body text-text-secondary italic">{evidence.quote}</q>
          <CitationChip citation={evidence} onFollow={onFollow} />
        </div>
      ))}
      {item.note && <p className="font-mono text-caption text-text-muted">Note: {item.note}</p>}
    </div>
  );
}

type JobFitResultProps = {
  response: JobFitResponse;
  chars: number;
  summaryRef: RefObject<HTMLParagraphElement | null>;
  mailto: string;
  onEdit: () => void;
  onFollow: () => void;
  onFollowUp: () => void;
  onEmail: () => void;
};

/** Summary, JobFitTable (cards below md) and the closing CTAs (user-flows §F3, Penpot E04). */
export function JobFitResult(props: JobFitResultProps) {
  const { response } = props;
  const headline = headlineOf(response.summary);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-4 rounded-sm bg-bg-subtle px-3">
        <p className="font-mono text-caption text-text-secondary">
          Your job description · {props.chars.toLocaleString("en-US")} characters
        </p>
        <button
          type="button"
          onClick={props.onEdit}
          className="inline-flex min-h-11 items-center font-mono text-ui text-text-primary underline"
        >
          Edit text
        </button>
      </div>

      <p
        ref={props.summaryRef}
        tabIndex={-1}
        className="font-serif text-h3 font-normal outline-none"
      >
        <strong className="font-semibold">
          {headline.withEvidence} of {headline.total}
        </strong>{" "}
        requirements with evidence · <strong className="font-semibold">{headline.gaps}</strong>
      </p>
      {response.truncated && (
        <p className="font-mono text-caption text-text-muted">
          Showing the 20 most specific requirements.
        </p>
      )}

      <table className="hidden w-full border-separate border-spacing-0 rounded-md border border-border-default md:table">
        <caption className="sr-only">Requirements of the role and the evidence in the CV</caption>
        <thead>
          <tr className="text-left font-mono text-meta text-text-muted uppercase">
            <th scope="col" className="w-[31%] px-4 py-2.5 font-normal">
              Requirement
            </th>
            <th scope="col" className="px-3 py-2.5 font-normal">
              Evidence
            </th>
            <th scope="col" className="w-28 px-4 py-2.5 font-normal">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {response.requirements.map((item) => (
            // The server shows each requirement once: its text is a stable key.
            <tr key={item.requirement} className="align-top">
              <th
                scope="row"
                className="border-t border-border-default px-4 py-3 text-left font-serif text-body font-normal"
              >
                {item.requirement}
              </th>
              <td className="border-t border-border-default px-3 py-3">
                <EvidenceCell item={item} onFollow={props.onFollow} />
              </td>
              <td className="border-t border-border-default px-4 py-3">
                <StatusLabel status={item.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-3 md:hidden" aria-label="Requirements of the role">
        {response.requirements.map((item) => (
          <li
            key={item.requirement}
            className="flex flex-col gap-2 rounded-md border border-border-default p-4"
          >
            <StatusLabel status={item.status} />
            <p className="font-serif text-body font-semibold">{item.requirement}</p>
            <EvidenceCell item={item} onFollow={props.onFollow} />
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3 md:flex-row">
        <button type="button" onClick={props.onFollowUp} className={primaryButton}>
          Ask a follow-up
        </button>
        <a href={props.mailto} onClick={props.onEmail} className={panelOutlineButton}>
          Email me about this role
        </a>
      </div>
    </div>
  );
}
