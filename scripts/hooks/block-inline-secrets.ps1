# pre-commit: blocks staged diffs that look like real secrets.
# Local/CI-service Postgres URLs (localhost, 127.0.0.1, postgres) are throwaway test creds.
# Called by lefthook via `powershell -NoProfile -File` so `sh` never expands `$`.
$diff = git diff --cached -U0
$patterns = @(
  'phx_[A-Za-z0-9]{20,}',
  're_[A-Za-z0-9_]{20,}',
  'sk_live_[A-Za-z0-9]{16,}',
  'napi_[A-Za-z0-9]{20,}',
  'postgresql://[^:\s]+:[^@\s]{8,}@(?!localhost[:/]|127\.0\.0\.1[:/]|postgres[:/])'
)
foreach ($p in $patterns) {
  if ($diff -match $p) {
    Write-Error ('BLOCKED: possible real secret in staged diff (pattern: ' + $p + ')')
    exit 1
  }
}
exit 0
