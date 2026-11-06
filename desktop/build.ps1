param([switch]$SkipPolicyTests)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$toolRoot = Join-Path $repoRoot 'node_modules/.lumyn-desktop-tools'
$packageRoot = Join-Path $toolRoot 'webview2'
$binRoot = Join-Path $PSScriptRoot 'bin'
$distRoot = Join-Path $PSScriptRoot 'dist'
$version = (Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'release.json') | ConvertFrom-Json).version
New-Item -ItemType Directory -Force -Path $binRoot,$distRoot | Out-Null
$bootstrap = Join-Path $toolRoot 'MicrosoftEdgeWebview2Setup.exe'
$signature = Get-AuthenticodeSignature -LiteralPath $bootstrap
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') { throw 'The WebView2 bootstrapper must have a valid Microsoft signature.' }
foreach ($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')) {
  $source = Join-Path $packageRoot "lib/net462/$name"
  $signature = Get-AuthenticodeSignature -LiteralPath $source
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') { throw "Unverified WebView2 assembly: $name" }
  Copy-Item -LiteralPath $source -Destination (Join-Path $binRoot $name) -Force
}
Copy-Item -LiteralPath (Join-Path $packageRoot 'runtimes/win-x64/native/WebView2Loader.dll') -Destination $binRoot -Force
Copy-Item -LiteralPath (Join-Path $packageRoot 'LICENSE.txt') -Destination (Join-Path $binRoot 'WebView2-LICENSE.txt') -Force
Add-Type -AssemblyName System.Drawing
if (-not ('LumynIconWriter' -as [type])) {
  $drawingReferences = @('System.Drawing.Common','System.Drawing.Primitives')
  foreach ($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) { if (Test-Path -LiteralPath (Join-Path $PSHOME "$assembly.dll")) { $drawingReferences += $assembly } }
  Add-Type -ReferencedAssemblies $drawingReferences -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
public static class LumynIconWriter {
  public static void Write(string png, string output) {
    int[] sizes = {16,24,32,48,64,128,256};
    using(var source = Image.FromFile(png)) using(var stream = File.Create(output)) using(var writer = new BinaryWriter(stream)) {
      writer.Write((short)0);writer.Write((short)1);writer.Write((short)sizes.Length);
      int offset = 6 + sizes.Length * 16;
      foreach(int size in sizes) {
        int mask = ((size + 31) / 32) * 4 * size;
        int length = 40 + size * size * 4 + mask;
        writer.Write((byte)(size==256?0:size));writer.Write((byte)(size==256?0:size));writer.Write((byte)0);writer.Write((byte)0);
        writer.Write((short)1);writer.Write((short)32);writer.Write(length);writer.Write(offset);offset+=length;
      }
      foreach(int size in sizes) using(var image = new Bitmap(size,size,System.Drawing.Imaging.PixelFormat.Format32bppArgb)) {
        using(var graphics = Graphics.FromImage(image)) {graphics.InterpolationMode=InterpolationMode.HighQualityBicubic;graphics.DrawImage(source,0,0,size,size);}
        int mask = ((size + 31) / 32) * 4 * size;
        writer.Write(40);writer.Write(size);writer.Write(size*2);writer.Write((short)1);writer.Write((short)32);writer.Write(0);writer.Write(size*size*4);writer.Write(0);writer.Write(0);writer.Write(0);writer.Write(0);
        for(int y=size-1;y>=0;y--)for(int x=0;x<size;x++){Color color=image.GetPixel(x,y);writer.Write(color.B);writer.Write(color.G);writer.Write(color.R);writer.Write(color.A);}
        writer.Write(new byte[mask]);
      }
    }
  }
}
'@
}
[LumynIconWriter]::Write((Join-Path $repoRoot 'public/icon-512.png'),(Join-Path $binRoot 'Lumyn.ico'))
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$references = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Web.dll','System.Web.Extensions.dll',(Join-Path $binRoot 'Microsoft.Web.WebView2.Core.dll'),(Join-Path $binRoot 'Microsoft.Web.WebView2.WinForms.dll'))
$arguments = @('/nologo','/optimize+','/platform:x64','/codepage:65001') + ($references | ForEach-Object { "/reference:$_" })
& $compiler @arguments '/target:winexe' "/win32icon:$(Join-Path $binRoot 'Lumyn.ico')" "/out:$(Join-Path $binRoot 'Lumyn.exe')" (Join-Path $PSScriptRoot 'Desktop.cs') (Join-Path $PSScriptRoot 'WindowChrome.cs')
if ($LASTEXITCODE -ne 0) { throw 'Desktop compilation failed.' }
if (-not $SkipPolicyTests) {
  & $compiler @arguments '/target:exe' '/main:Lumyn.PolicyTests' "/out:$(Join-Path $binRoot 'PolicyTests.exe')" (Join-Path $PSScriptRoot 'Desktop.cs') (Join-Path $PSScriptRoot 'WindowChrome.cs') (Join-Path $PSScriptRoot 'PolicyTests.cs')
  if ($LASTEXITCODE -ne 0) { throw 'Desktop policy tests did not compile.' }
  & (Join-Path $binRoot 'PolicyTests.exe')
  if ($LASTEXITCODE -ne 0) { throw 'Desktop policy tests failed.' }
}
$nsis = Join-Path $toolRoot 'nsis/nsis-3.12/makensis.exe'
Push-Location $PSScriptRoot
try { & $nsis /V2 /INPUTCHARSET UTF8 "/DVERSION=$version" 'installer.nsi'; if ($LASTEXITCODE -ne 0) { throw 'Installer compilation failed.' } }
finally { Pop-Location }
$installer = Join-Path $distRoot "Lumyn-Setup-$version.exe"
$release = [ordered]@{ version=$version; filename="Lumyn-Setup-$version.exe"; size=(Get-Item -LiteralPath $installer).Length; sha256=(Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant() }
$release | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'release.json') -Encoding utf8NoBOM
$release | ConvertTo-Json -Compress
