# pre-commit: blocks staged .env files (except .env.example) and key material.
# Called by lefthook via `powershell -NoProfile -File` so `sh` never expands `$`.
$staged = git diff --cached --name-only
$blocked = $staged | Where-Object { $_ -match '(^|/|\\)\.env($|\.(?!example$))' -or $_ -match '\.(pem|key|p12)$' }
if ($blocked) {
  Write-Error ('BLOCKED: attempting to commit sensitive files: ' + ($blocked -join ', '))
  exit 1
}
exit 0
