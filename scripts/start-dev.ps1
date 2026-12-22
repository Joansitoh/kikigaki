# Opens WhatsApp Desktop with the extension in this repository.
# It needs no administrator and writes nothing to the registry: the variable only
# exists in the WhatsApp process opened here. Opened from Start, WhatsApp runs
# without it.
# -Extra also loads other extensions: folders that contain manifest.json.
param([switch]$Restart, [string[]]$Extra = @())
. "$PSScriptRoot\common.ps1"

$paths = @($Extension) + @($Extra | ForEach-Object { (Resolve-Path $_).Path })
foreach ($path in $paths) {
    if ($path -match "[\s,']") { throw "The extension path can't contain spaces, commas or quotes: $path" }
    if (-not (Test-Path "$path\manifest.json")) { throw "No manifest.json in $path" }
}
$flag = "--load-extension=$($paths -join ',')"
$exe = "$((Get-AppxPackage 5319275A.WhatsAppDesktop).InstallLocation)\WhatsApp.Root.exe"
Stop-WhatsApp -Restart:$Restart

# The .exe can only run from its package context, which doesn't inherit our
# environment: the variable is set inside.
$inner = "`$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='$flag'; Start-Process '$exe'"
$encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($inner))
Invoke-CommandInDesktopPackage -PackageFamilyName $FamilyName -AppId App `
    -Command "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" `
    -Args "-NoProfile -WindowStyle Hidden -EncodedCommand $encoded"

for ($i = 0; $i -lt 60; $i++) {
    $browser = Get-WhatsAppWebView | Where-Object { $_.CommandLine -notlike '*--type=*' }
    if ($browser) { break }
    Start-Sleep -Milliseconds 500
}
if (-not $browser) { throw "WhatsApp didn't start WebView2 within 30 s." }
# WebView2 adds quotes to the path.
"Argument received by WebView2: $($browser.CommandLine.Replace('"', '').Contains($flag))"
