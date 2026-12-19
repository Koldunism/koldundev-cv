# pre-push: blocks Node 20 (EOL April 2026) in Dockerfile, .nvmrc and CI.
# Called by lefthook via `powershell -NoProfile -File` so `sh` never expands `$`.
$files = @('Dockerfile', '.nvmrc', '.github/workflows/ci.yml') | Where-Object { Test-Path $_ }
foreach ($f in $files) {
  $txt = Get-Content $f -Raw
  if ($txt -match 'node:20|node-version:\s*[''"]?20') {
    Write-Error ('BLOCKED: Node 20 (EOL April 2026) detected in ' + $f + '. Use Node 22+ LTS.')
    exit 1
  }
}
exit 0
