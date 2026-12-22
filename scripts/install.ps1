# Installs Glosa in WhatsApp Desktop for the current user, without administrator.
# Registers the extension once in WhatsApp's WebView2 profile; from then on it
# always loads, however WhatsApp is opened. It doesn't modify WhatsApp's files.
#
#   .\scripts\install.ps1 -Restart              installs or updates
#   .\scripts\install.ps1 -Restart -Uninstall   removes it, along with the model
#
# -TestDir uses a separate folder instead of the real WhatsApp profile.
param([switch]$Restart, [switch]$Uninstall, [string]$TestDir)
. "$PSScriptRoot\common.ps1"

# The WebView2 SDK used here is the .NET Framework one.
if ($PSVersionTable.PSEdition -eq 'Core') {
    $forward = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $PSCommandPath)
    if ($Restart) { $forward += '-Restart' }
    if ($Uninstall) { $forward += '-Uninstall' }
    if ($TestDir) { $forward += '-TestDir', $TestDir }
    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" @forward
    exit $LASTEXITCODE
}

$SdkVersion = '1.0.4402.50'
$SdkSha256  = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'

if ($TestDir) {
    $TestDir = (New-Item -ItemType Directory -Force $TestDir).FullName
    $profileRoot = "$TestDir\profile"; $installDir = "$TestDir\app"
} else {
    $profileRoot = Split-Path $UserData; $installDir = "$env:LOCALAPPDATA\Glosa"
    if (-not (Test-Path $UserData)) { throw 'WhatsApp Desktop data not found. Install it from the Microsoft Store, open it once and try again.' }
}

function Get-WebViewSdk {
    $dir = "$env:TEMP\glosa-webview2-$SdkVersion"
    $package = "$dir\sdk.zip"
    New-Item -ItemType Directory -Force $dir | Out-Null
    if (-not (Test-Path $package) -or (Get-FileHash $package -Algorithm SHA256).Hash -ne $SdkSha256) {
        $ProgressPreference = 'SilentlyContinue'
        [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
        $id = 'microsoft.web.webview2'
        Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/$id/$SdkVersion/$id.$SdkVersion.nupkg" -OutFile $package -UseBasicParsing
        if ((Get-FileHash $package -Algorithm SHA256).Hash -ne $SdkSha256) { throw 'WebView2 SDK hash mismatch.' }
    }
    Expand-Archive $package "$dir\sdk" -Force
    $arch = switch ($env:PROCESSOR_ARCHITECTURE) { 'ARM64' { 'win-arm64' } 'x86' { 'win-x86' } default { 'win-x64' } }
    @{ Core = "$dir\sdk\lib\net462\Microsoft.Web.WebView2.Core.dll"; Loader = "$dir\sdk\runtimes\$arch\native" }
}

$sdk = Get-WebViewSdk
Add-Type -Path $sdk.Core
Add-Type -TypeDefinition (Get-Content "$PSScriptRoot\..\installer\GlosaSetup.cs" -Raw -Encoding UTF8) -ReferencedAssemblies $sdk.Core, System.Windows.Forms, System.Core

$wasRunning = -not $TestDir -and (Get-Process WhatsApp.Root -ErrorAction Ignore)
if (-not $TestDir) { Stop-WhatsApp -Restart:$Restart }
try {
    if ($Uninstall) {
        "Glosa: $([GlosaSetup]::Run($sdk.Loader, $profileRoot, $null, $ExtensionId))."
        if (Test-Path "$installDir\extension") { Remove-Item "$installDir\extension" -Recurse -Force }
    } else {
        # Own copy: WhatsApp reads the extension from this folder on every start.
        if (Test-Path "$installDir\extension") { Remove-Item "$installDir\extension" -Recurse -Force }
        New-Item -ItemType Directory -Force $installDir | Out-Null
        Copy-Item $Extension "$installDir\extension" -Recurse
        $id = [GlosaSetup]::Run($sdk.Loader, $profileRoot, "$installDir\extension", $null)
        if ($id -ne $ExtensionId) { throw "Unexpected extension id: $id" }
        "Glosa installed in $installDir."
    }
    Wait-WebViewExit $profileRoot
} finally {
    if ($wasRunning) { Start-Process "shell:AppsFolder\$FamilyName!App" }
}
