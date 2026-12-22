# Datos y funciones compartidos por los scripts.
$ErrorActionPreference = 'Stop'

$FamilyName  = '5319275A.WhatsAppDesktop_cv1g1gvanyjgm'
$ExtensionId = 'bgodpfagbammjidnjhinckfndgdidagi' # sale de "key" en extension/manifest.json
$Extension   = (Resolve-Path "$PSScriptRoot\..\extension").Path
$UserData    = "$env:LOCALAPPDATA\Packages\$FamilyName\LocalCache\EBWebView"

function Get-WhatsAppWebView {
    Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" |
        Where-Object { $_.CommandLine -like "*--webview-exe-name=WhatsApp.Root.exe*" }
}

# El perfil sigue bloqueado, y sin guardar del todo, hasta que terminan los
# procesos de WebView2 que lo usan.
function Wait-WebViewExit([string]$ProfileRoot) {
    $lock = "$ProfileRoot\EBWebView\lockfile"
    for ($i = 0; $i -lt 60; $i++) {
        try {
            if (-not (Test-Path $lock)) { return }
            [IO.File]::Open($lock, 'Open', 'ReadWrite', 'None').Dispose()
            return
        } catch { Start-Sleep -Milliseconds 250 }
    }
    throw 'WebView2 no ha terminado de cerrarse.'
}

function Stop-WhatsApp([switch]$Restart) {
    $running = Get-Process WhatsApp.Root -ErrorAction Ignore
    if (-not $running) { return }
    if (-not $Restart) { throw 'WhatsApp está abierto. Repite con -Restart para cerrarlo y volver a abrirlo.' }
    $running | Stop-Process -Force
    Wait-WebViewExit (Split-Path $UserData)
}
