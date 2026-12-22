# Data and functions shared by the scripts.
$ErrorActionPreference = 'Stop'

$FamilyName  = '5319275A.WhatsAppDesktop_cv1g1gvanyjgm'
$ExtensionId = 'bgodpfagbammjidnjhinckfndgdidagi' # comes from "key" in extension/manifest.json
$Extension   = (Resolve-Path "$PSScriptRoot\..\extension").Path
$UserData    = "$env:LOCALAPPDATA\Packages\$FamilyName\LocalCache\EBWebView"

function Get-WhatsAppWebView {
    Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" |
        Where-Object { $_.CommandLine -like "*--webview-exe-name=WhatsApp.Root.exe*" }
}

# The profile stays locked, and not fully saved, until the WebView2 processes
# using it exit.
function Wait-WebViewExit([string]$ProfileRoot) {
    $lock = "$ProfileRoot\EBWebView\lockfile"
    for ($i = 0; $i -lt 60; $i++) {
        try {
            if (-not (Test-Path $lock)) { return }
            [IO.File]::Open($lock, 'Open', 'ReadWrite', 'None').Dispose()
            return
        } catch { Start-Sleep -Milliseconds 250 }
    }
    throw "WebView2 hasn't finished closing."
}

function Stop-WhatsApp([switch]$Restart) {
    $running = Get-Process WhatsApp.Root -ErrorAction Ignore
    if (-not $running) { return }
    if (-not $Restart) { throw 'WhatsApp is open. Run it again with -Restart to close and reopen it.' }
    $running | Stop-Process -Force
    Wait-WebViewExit (Split-Path $UserData)
}
