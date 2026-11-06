param([string]$LocalUrl = '', [string]$ExpectedPath = '')
$ErrorActionPreference = 'Stop'
$repoRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$release = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'release.json') | ConvertFrom-Json
$installer = Join-Path $PSScriptRoot "dist/$($release.filename)"
if ((Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant() -ne $release.sha256) { throw 'Installer checksum mismatch.' }
$testRoot = [IO.Path]::GetFullPath((Join-Path $repoRoot ('node_modules/.lumyn-desktop-test/' + [guid]::NewGuid().ToString('N'))))
if (-not $testRoot.StartsWith($repoRoot + [IO.Path]::DirectorySeparatorChar)) { throw 'Test directory escaped the workspace.' }
$installRoot = Join-Path $testRoot 'installed'
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
$registryPath = 'HKCU:/Software/Microsoft/Windows/CurrentVersion/Uninstall/Lumyn'
$before = if (Test-Path -LiteralPath $registryPath) { Get-ItemProperty -LiteralPath $registryPath | ConvertTo-Json -Compress } else { '' }
$startupLog = Join-Path $testRoot 'welcome.txt'
$wizard = Start-Process -FilePath $installer -ArgumentList "/STARTUPCHECK=$startupLog" -WindowStyle Hidden -PassThru
if (-not $wizard.WaitForExit(15000) -or $wizard.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $startupLog)) { throw 'The normal setup wizard did not initialize.' }
$welcome = Get-Content -Raw -LiteralPath $startupLog -Encoding Unicode
if (-not $welcome.StartsWith('Lumyn для Windows') -or -not $welcome.Contains('Ваші дописи, проєкти й розмови')) { throw 'The setup wizard Ukrainian text is corrupted.' }
$setup = Start-Process -FilePath $installer -ArgumentList "/S /TEST /D=$installRoot" -WindowStyle Hidden -PassThru
if (-not $setup.WaitForExit(20000) -or $setup.ExitCode -ne 0) { throw 'Isolated installer failed.' }
foreach ($name in @('Lumyn.exe','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2-LICENSE.txt','Uninstall.exe','.lumyn-install-test')) { if (-not (Test-Path -LiteralPath (Join-Path $installRoot $name))) { throw "Missing installed file: $name" } }
$chromeOutput = Join-Path $testRoot 'chrome.json'
$chrome = Start-Process -FilePath (Join-Path $installRoot 'Lumyn.exe') -ArgumentList @('--chrome-test',$chromeOutput) -WindowStyle Hidden -PassThru
if (-not $chrome.WaitForExit(15000) -or $chrome.ExitCode -ne 0) { throw 'Native window controls failed.' }
$chromeResult = Get-Content -Raw -LiteralPath $chromeOutput | ConvertFrom-Json
if (-not $chromeResult.success) { throw "Native window controls failed: $($chromeResult.error)" }
$output = Join-Path $testRoot 'smoke.json'
$arguments = @('--smoke-test',$output)
if ($LocalUrl) { $arguments += @('--url',$LocalUrl) }
$app = Start-Process -FilePath (Join-Path $installRoot 'Lumyn.exe') -ArgumentList $arguments -WindowStyle Hidden -PassThru
if (-not $app.WaitForExit(45000)) { throw 'WebView2 smoke test timed out.' }
$smoke = Get-Content -Raw -LiteralPath $output | ConvertFrom-Json
if ($app.ExitCode -ne 0 -or -not $smoke.success) { throw 'WebView2 smoke test failed.' }
if ($ExpectedPath) {
  $page = $smoke.details | ConvertFrom-Json | ConvertFrom-Json
  if ($page.path -ne $ExpectedPath) { throw "Unexpected startup page: $($page.path)" }
}
$uninstaller = Start-Process -FilePath (Join-Path $installRoot 'Uninstall.exe') -ArgumentList '/S' -WindowStyle Hidden -PassThru
$null = $uninstaller.WaitForExit(10000)
$watch = [Diagnostics.Stopwatch]::StartNew()
while ((Test-Path -LiteralPath (Join-Path $installRoot 'Lumyn.exe')) -and $watch.Elapsed.TotalSeconds -lt 10) { Start-Sleep -Milliseconds 100 }
if (Test-Path -LiteralPath (Join-Path $installRoot 'Lumyn.exe')) { throw 'Isolated uninstall failed.' }
$after = if (Test-Path -LiteralPath $registryPath) { Get-ItemProperty -LiteralPath $registryPath | ConvertTo-Json -Compress } else { '' }
if ($before -ne $after) { throw 'The isolated test modified the real uninstall registry entry.' }
[ordered]@{event='windows_installer_verified';version=$release.version;sha256=$release.sha256;wizardInitialized=$true;ukrainianTextVerified=$true;windowControls=$chromeResult;runtime=$smoke.runtime;smoke=$smoke.details;uninstalled=$true;registryUnchanged=$true} | ConvertTo-Json -Depth 6 -Compress
