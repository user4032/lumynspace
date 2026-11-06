$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$toolRoot = Join-Path $repoRoot 'node_modules/.lumyn-desktop-tools'
New-Item -ItemType Directory -Force -Path $toolRoot | Out-Null
$manifest = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'toolchain.json') | ConvertFrom-Json
foreach ($name in @('webview2','nsis','bootstrapper')) {
  $tool = $manifest.$name
  $target = Join-Path $toolRoot $tool.file
  if (-not (Test-Path -LiteralPath $target)) {
    & curl.exe -fL --connect-timeout 15 --max-time 90 $tool.url -o $target
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $name" }
  }
  if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $tool.sha256) { throw "Toolchain checksum mismatch: $name. Verify a new upstream release before updating the pinned checksum." }
}
foreach ($name in @('webview2','nsis')) { Expand-Archive -LiteralPath (Join-Path $toolRoot $manifest.$name.file) -DestinationPath (Join-Path $toolRoot $name) -Force }
'Pinned desktop toolchain verified.'
