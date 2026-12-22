# Installs Kikigaki in WhatsApp Desktop for the current user, without administrator.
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
    $profileRoot = "$TestDir\profile"; $installDir = "$TestDir\app"; $previousDir = "$TestDir\Glosa"
} else {
    $profileRoot = Split-Path $UserData; $installDir = "$env:LOCALAPPDATA\Kikigaki"
    $previousDir = "$env:LOCALAPPDATA\Glosa" # its name up to 0.2.0
    if (-not (Test-Path $UserData)) { throw 'WhatsApp Desktop data not found. Install it from the Microsoft Store, open it once and try again.' }
}

function Remove-Copy([string]$Dir) {
    if (Test-Path "$Dir\extension") { Remove-Item "$Dir\extension" -Recurse -Force }
    if ((Test-Path $Dir) -and -not (Get-ChildItem $Dir -Force)) { Remove-Item $Dir -Force }
}

function Get-WebViewSdk {
    $dir = "$env:TEMP\kikigaki-webview2-$SdkVersion"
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
Add-Type -TypeDefinition (Get-Content "$PSScriptRoot\..\installer\KikigakiSetup.cs" -Raw -Encoding UTF8) -ReferencedAssemblies $sdk.Core, System.Windows.Forms, System.Core

$wasRunning = -not $TestDir -and (Get-Process WhatsApp.Root -ErrorAction Ignore)
if (-not $TestDir) { Stop-WhatsApp -Restart:$Restart }
try {
    if ($Uninstall) {
        "Kikigaki: $([KikigakiSetup]::Run($sdk.Loader, $profileRoot, $null, $ExtensionId))."
        Remove-Copy $installDir
    } else {
        # Own copy: WhatsApp reads the extension from this folder on every start.
        Remove-Copy $installDir
        New-Item -ItemType Directory -Force $installDir | Out-Null
        Copy-Item $Extension "$installDir\extension" -Recurse
        $id = [KikigakiSetup]::Run($sdk.Loader, $profileRoot, "$installDir\extension", $null)
        if ($id -ne $ExtensionId) { throw "Unexpected extension id: $id" }
        "Kikigaki installed in $installDir."
    }
    Remove-Copy $previousDir
    Wait-WebViewExit $profileRoot
} finally {
    if ($wasRunning) { Start-Process "shell:AppsFolder\$FamilyName!App" }
}
