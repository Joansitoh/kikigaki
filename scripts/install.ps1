# Instala Glosa en WhatsApp Desktop para el usuario actual, sin administrador.
# Registra la extensión una vez en el perfil WebView2 de WhatsApp; desde entonces
# carga siempre, se abra como se abra. No modifica los archivos de WhatsApp.
#
#   .\scripts\install.ps1 -Restart              instala o actualiza
#   .\scripts\install.ps1 -Restart -Uninstall   la quita, junto con el modelo
#
# -TestDir usa una carpeta aparte en lugar del perfil real de WhatsApp.
param([switch]$Restart, [switch]$Uninstall, [string]$TestDir)
. "$PSScriptRoot\common.ps1"

# El SDK de WebView2 que se usa aquí es el de .NET Framework.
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
    if (-not (Test-Path $UserData)) { throw 'No encuentro los datos de WhatsApp Desktop. Instálalo desde Microsoft Store, ábrelo una vez y repite.' }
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
        if ((Get-FileHash $package -Algorithm SHA256).Hash -ne $SdkSha256) { throw 'La huella del SDK de WebView2 no coincide.' }
    }
    Expand-Archive $package "$dir\sdk" -Force
    $arch = switch ($env:PROCESSOR_ARCHITECTURE) { 'ARM64' { 'win-arm64' } 'x86' { 'win-x86' } default { 'win-x64' } }
    @{ Core = "$dir\sdk\lib\net462\Microsoft.Web.WebView2.Core.dll"; Loader = "$dir\sdk\runtimes\$arch\native" }
}

$source = @'
using System;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

public static class GlosaSetup
{
    public static string Run(string loaderDir, string userData, string extensionDir, string removeId)
    {
        CoreWebView2Environment.SetLoaderDllFolderPath(loaderDir);
        string result = null;
        Exception error = null;
        // WebView2 necesita un bucle de mensajes.
        var context = new ApplicationContext();
        var timer = new Timer { Interval = 1 };
        timer.Tick += async (s, e) =>
        {
            timer.Stop();
            try { result = await Apply(userData, extensionDir, removeId); }
            catch (Exception ex) { error = ex; }
            context.ExitThread();
        };
        timer.Start();
        Application.Run(context);
        if (error != null) throw error;
        return result;
    }

    static async Task<string> Apply(string userData, string extensionDir, string removeId)
    {
        var options = new CoreWebView2EnvironmentOptions { AreBrowserExtensionsEnabled = true };
        var environment = await CoreWebView2Environment.CreateAsync(null, userData, options);
        var messageOnlyWindow = new IntPtr(-3);
        var controller = await environment.CreateCoreWebView2ControllerAsync(messageOnlyWindow);
        try
        {
            var profile = controller.CoreWebView2.Profile;
            if (!string.IsNullOrEmpty(removeId))
            {
                var installed = (await profile.GetBrowserExtensionsAsync()).FirstOrDefault(x => x.Id == removeId);
                if (installed == null) return "no estaba instalada";
                await installed.RemoveAsync();
                return "quitada";
            }
            var added = await profile.AddBrowserExtensionAsync(extensionDir);
            if (!added.IsEnabled) await added.EnableAsync(true);
            return added.Id;
        }
        finally
        {
            controller.Close();
        }
    }
}
'@

$sdk = Get-WebViewSdk
Add-Type -Path $sdk.Core
Add-Type -TypeDefinition $source -ReferencedAssemblies $sdk.Core, System.Windows.Forms, System.Core

$wasRunning = -not $TestDir -and (Get-Process WhatsApp.Root -ErrorAction Ignore)
if (-not $TestDir) { Stop-WhatsApp -Restart:$Restart }
try {
    if ($Uninstall) {
        "Glosa: $([GlosaSetup]::Run($sdk.Loader, $profileRoot, $null, $ExtensionId))."
        if (Test-Path "$installDir\extension") { Remove-Item "$installDir\extension" -Recurse -Force }
    } else {
        # Copia propia: WhatsApp lee la extensión de esta carpeta en cada arranque.
        if (Test-Path "$installDir\extension") { Remove-Item "$installDir\extension" -Recurse -Force }
        New-Item -ItemType Directory -Force $installDir | Out-Null
        Copy-Item $Extension "$installDir\extension" -Recurse
        $id = [GlosaSetup]::Run($sdk.Loader, $profileRoot, "$installDir\extension", $null)
        if ($id -ne $ExtensionId) { throw "Identificador inesperado: $id" }
        "Glosa instalada en $installDir."
    }
    Wait-WebViewExit $profileRoot
} finally {
    if ($wasRunning) { Start-Process "shell:AppsFolder\$FamilyName!App" }
}
