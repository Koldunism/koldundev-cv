/**
 * Pre-publication gate for the repository (E05-US05). Read-only: it never changes visibility.
 *
 *   node scripts/prepublish-check.ts
 *
 * Exit 1 while any check fails. The secret scan of the full history is the `security` job of CI
 * (gitleaks); this script covers what a scanner cannot know: private paths and personal data.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Finding = { check: string; detail: string };

/**
 * The widened pattern of the CV content guard (9+ digits with separators), but not inside a word
 * or an identifier (`HANDOFF-20261219-151447`, `phc_test_key_0000000000`), and ISO dates are
 * removed before matching.
 */
const PHONE = /(?<![\w-])\+?\d(?:[\s.\-()]*\d){8,}(?![\w-])/;
const ISO_DATE = /\d{4}-\d{2}-\d{2}/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/** Personal mailbox providers: an address here is the owner's, and may only live on the web (A-03). */
const PERSONAL_MAILBOX =
  /@(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|proton(mail)?|me)\./i;

const FORBIDDEN_TRACKED = [
  /(^|\/)\.env(\..*)?$/,
  /(^|\/)CLAUDE\.local\.md$/,
  /(^|\/)\.claude\/settings\.local\.json$/,
  /^source\//,
  /\.(pem|key|p12)$/,
];
const ALLOWED_TRACKED = [/(^|\/)\.env\.example$/];

const REQUIRED_IGNORES = [
  "source/",
  ".env",
  ".env.*",
  "CLAUDE.local.md",
  ".claude/settings.local.json",
];

/**
 * Reviewed exceptions. The owner's real email is public on the web only (A-03), so the CV content
 * and its snapshot may hold it; the guard's own tests use obviously synthetic phone numbers.
 */
const ALLOWED_PERSONAL_DATA: { file: RegExp; checks: string[]; reason: string }[] = [
  {
    file: /^src\/modules\/profile\/content\/cv\.ts$/,
    checks: ["personal-email"],
    reason: "A-03: the email lives on the web",
  },
  {
    file: /^src\/modules\/profile\/infrastructure\/__snapshots__\/load-cv\.spec\.ts\.snap$/,
    checks: ["personal-email"],
    reason: "snapshot of the CV content above",
  },
  {
    file: /^src\/modules\/profile\/domain\/cv-content\.schema\.spec\.ts$/,
    checks: ["phone-like-number"],
    reason: "synthetic numbers that test the phone guard",
  },
  {
    file: /^scripts\/prepublish-check\.spec\.ts$/,
    checks: ["phone-like-number", "personal-email"],
    reason: "synthetic samples that test this very check",
  },
  {
    file: /^docs\/04-specs\/tasks\/e01-us01-tasks\.md$/,
    checks: ["phone-like-number"],
    reason: "masked example of the phone guard test",
  },
];

/**
 * Files whose digits are not phone numbers (lockfile hashes, build output of fixtures, and the
 * ids and timestamps Drizzle Kit writes into its migration metadata).
 */
const SKIP_CONTENT = [
  /(^|\/)pnpm-lock\.yaml$/,
  /\.(png|jpe?g|webp|ico|woff2?|svg)$/,
  /^drizzle\/meta\/[^/]+\.json$/,
];

export function forbiddenTracked(files: string[]): Finding[] {
  return files
    .filter(
      (file) =>
        FORBIDDEN_TRACKED.some((pattern) => pattern.test(file)) &&
        !ALLOWED_TRACKED.some((pattern) => pattern.test(file)),
    )
    .map((file) => ({ check: "private-path-tracked", detail: file }));
}

export function missingIgnores(gitignore: string): Finding[] {
  const lines = new Set(gitignore.split(/\r?\n/).map((line) => line.trim()));
  return REQUIRED_IGNORES.filter((entry) => !lines.has(entry)).map((entry) => ({
    check: "gitignore-missing",
    detail: entry,
  }));
}

/** Never prints the matched value: a report must not become a copy of the leak. */
export function personalData(file: string, content: string): Finding[] {
  const findings: Finding[] = [];
  content.split(/\r?\n/).forEach((line, index) => {
    const where = `${file}:${index + 1}`;
    if (PHONE.test(line.replace(ISO_DATE, "")))
      findings.push({ check: "phone-like-number", detail: where });
    for (const address of line.match(EMAIL) ?? []) {
      if (PERSONAL_MAILBOX.test(address)) findings.push({ check: "personal-email", detail: where });
    }
  });
  return findings;
}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

export function run(): Finding[] {
  const findings: Finding[] = [];
  const tracked = git("ls-files").split("\n").filter(Boolean);

  findings.push(...forbiddenTracked(tracked));
  findings.push(...missingIgnores(readFileSync(".gitignore", "utf8")));

  const everInSource = git("log", "--all", "--oneline", "--", "source/").trim();
  if (everInSource)
    findings.push({ check: "source-in-history", detail: "git log --all -- source/" });

  for (const file of tracked) {
    if (SKIP_CONTENT.some((pattern) => pattern.test(file))) continue;
    let content: string;
    try {
      content = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    findings.push(
      ...personalData(file, content).filter(
        (finding) =>
          !ALLOWED_PERSONAL_DATA.some(
            (rule) => rule.file.test(file) && rule.checks.includes(finding.check),
          ),
      ),
    );
  }
  return findings;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const findings = run();
  if (findings.length === 0) {
    console.log("prepublish-check: no findings");
  } else {
    for (const finding of findings) console.error(`${finding.check}: ${finding.detail}`);
    console.error(`prepublish-check: ${findings.length} finding(s); do not publish`);
    process.exit(1);
  }
}
