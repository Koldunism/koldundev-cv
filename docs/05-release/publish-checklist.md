# Publish checklist — `Koldunism/koldundev-cv` (E05-US05)

Making the repository public is **irreversible in practice**: forks, caches and search engines keep what was public. It is done only by the owner's explicit confirmation, at that moment. This document prepares the decision; it never executes it.

## 1. Automated gates (re-run them right before publishing)

| Gate | How | Status on 2026-12-19 (main) |
| :--- | :--- | :--- |
| No secret in the **full git history** | `security` job of CI (gitleaks, image pinned by digest); locally: `docker run … gitleaks detect --redact` | 85 commits scanned, no leaks |
| `source/` never committed | `git log --all -- source/` must print nothing | empty |
| Private paths ignored and untracked | `pnpm prepublish:check` (also a CI step): `.env*` (except `.env.example`), `CLAUDE.local.md`, `.claude/settings.local.json`, `source/`, `*.pem|*.key|*.p12` | no findings |
| No phone number or personal mailbox in any tracked file | same script; the owner's email is allowed only in the CV content and its snapshot (A-03), reviewed exceptions are listed in the script | no findings |
| Dependency audit, SAST, Trivy, AgentShield | `security` job of CI | green on every PR |

If the history scan ever reports a secret: **do not publish**. First rotate the secret at its provider; then the owner decides, explicitly, whether to rewrite history. Never publish with a finding open.

## 2. Decisions that are the owner's (not automated)

1. **Content review.** A-08: everything in `docs/` is published as is (it is the evidence of the process), except the phone (never), the email (web only) and `source/` (never). The gates above enforce the "never" part; the rest is a read-through by the owner.
2. **License.** Decided on 2026-12-21: MIT for the code (`LICENSE`), with the CV content in `src/modules/profile/content/` excluded (all rights reserved).
3. **`.claude/skills/` and `.claude/rules/`.** Decided on 2026-12-21: they stay out of this repo. They are a local install of the public suite [`Koldunism/ai-swe-suite`](https://github.com/Koldunism/ai-swe-suite) (MIT), which `CLAUDE.md` and the README link. CI skips AgentShield's file-dependent checks accordingly.
4. **Neon region.** Decided on 2026-12-21: AWS us-east-1 (N. Virginia), the region the project was created in. The privacy notice states it (`PROCESSORS` in `src/modules/privacy/domain/privacy-policy.ts`) and ADR-002 records it. **Transfer safeguard:** decided on 2026-12-21. The notice states that Vercel, Neon and Anthropic process data in the US under the EU Standard Contractual Clauses of each provider's DPA (`INTERNATIONAL_TRANSFERS` in the same file). Only the SCCs are claimed: all three public DPAs include them, while Data Privacy Framework certification was not verified on the official list for all three. Re-check if a provider changes its DPA (Neon's now points to Databricks').
5. **Branch protection.** It could not be enabled while the repository was private on this plan (GitHub returned 403). Enabled on 2026-12-21, right after publishing. `main` requires:
   - all five PR checks, bound to the GitHub Actions app so another app cannot report them: Lint/Typecheck/Tests & Build, Playwright E2E, Lighthouse CI, Security and Build metrics. Evals and Deploy run only on `main`, so they are not PR checks;
   - the branch to be up to date before merging;
   - a linear history.

   Force pushes and branch deletion are blocked, and the rules apply to admins too.
6. **PostHog cookieless tracking.** The app sends every event with `cookieless_mode: "always"` (ADR-006). PostHog drops those events, with an ingestion warning, unless the project has **Settings → Project → Web analytics → Enable cookieless tracking** turned on; it is off by default and PostHog never turns it on by itself. Check it before trusting any production numbers, and test from a browser without an ad blocker and without Do Not Track (the app honours DNT). **Configured on 2026-12-22:** the owner created the PostHog Cloud EU project, turned cookieless tracking on and set `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` for Production in Vercel. Both are inlined at build time, so a change needs a new deploy (re-running the Deploy job is enough). Events took a few minutes to show up in PostHog.

## Published on 2026-12-21

The owner reviewed `docs/` and authorized the publication. Right before it, the gates of §1 were re-run on `main`:
- `source/` has never been in the history;
- `prepublish:check` reported no findings;
- gitleaks `detect` on the full history found no leaks;
- no `.env*` file is tracked.

Afterwards `https://github.com/Koldunism/koldundev-cv` returned HTTP `200` to an anonymous request. GitHub labels the license "Other" because of the paragraph that excludes the CV content; that label is expected.

## 3. The command (owner only)

```powershell
gh repo edit Koldunism/koldundev-cv --visibility public --accept-visibility-change-consequences
```

Running it on an already public repository changes nothing. Afterwards verify, as an anonymous visitor (no `gh` auth), that the links of "How this was built" return HTTP `200`:

```powershell
curl.exe -s -o NUL -w "%{http_code}" https://github.com/Koldunism/koldundev-cv
```

Going back to private later does **not** remove copies already cached or forked: assume that before confirming.
