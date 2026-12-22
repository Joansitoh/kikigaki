# Abre WhatsApp Desktop con la extensión de este repositorio.
# No pide administrador ni guarda nada en el registro: la variable solo existe
# en el proceso de WhatsApp que se abre aquí. Si WhatsApp se abre desde Inicio,
# arranca sin la extensión.
# -Extra carga además otras extensiones: carpetas que contengan manifest.json.
param([switch]$Restart, [string[]]$Extra = @())
. "$PSScriptRoot\common.ps1"

$paths = @($Extension) + @($Extra | ForEach-Object { (Resolve-Path $_).Path })
foreach ($path in $paths) {
    if ($path -match "[\s,']") { throw "La ruta de la extensión no puede tener espacios, comas ni comillas: $path" }
    if (-not (Test-Path "$path\manifest.json")) { throw "No hay manifest.json en $path" }
}
$flag = "--load-extension=$($paths -join ',')"
$exe = "$((Get-AppxPackage 5319275A.WhatsAppDesktop).InstallLocation)\WhatsApp.Root.exe"
Stop-WhatsApp -Restart:$Restart

# El .exe solo se puede ejecutar desde el contexto de su paquete, y ese contexto
# no hereda nuestro entorno: la variable se define dentro.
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
if (-not $browser) { throw 'WhatsApp no ha arrancado WebView2 en 30 s.' }
# WebView2 añade comillas a la ruta.
"Argumento recibido por WebView2: $($browser.CommandLine.Replace('"', '').Contains($flag))"
