/**
 * The 7 events of ADR-006, with the exact properties of PRD §5. No property may carry PII or
 * user text. Adding an event means updating ADR-006 and the PRD first.
 */
export type EventMap = {
  view_mode_switched: { to_mode: "summary" | "deep" };
  chat_started: { entry_point: "hero" | "floating" | "suggested_question" | "job_fit" };
  chat_answer_received: {
    latency_ms: number;
    citations_count: number;
    refused: boolean;
    turn_index: number;
  };
  chat_rate_limited: { feature: "chat" | "job_fit" };
  job_fit_completed: {
    requirements_count: number;
    matched_count: number;
    gap_count: number;
    latency_ms: number;
  };
  build_artifact_opened: {
    artifact:
      | "idea_brief"
      | "market_research"
      | "prd"
      | "ux"
      | "system_design"
      | "adr"
      | "stories"
      | "tasks"
      | "release"
      | "ci_run"
      | "repo"
      | "suite";
  };
  contact_clicked: { channel: "email" | "linkedin" };
};

export type EventName = keyof EventMap;

export type AnalyticsEvent = {
  [N in EventName]: { name: N; props: EventMap[N] };
}[EventName];
