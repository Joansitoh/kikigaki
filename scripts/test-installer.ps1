# Tests the installer in a temporary folder, without touching WhatsApp:
# installs, updates and removes. -Window repeats it by pressing the buttons.
param([switch]$Window, [string]$Setup)
$ErrorActionPreference = 'Stop'
$version = (Get-Content "$PSScriptRoot\..\extension\manifest.json" -Raw | ConvertFrom-Json).version
if (-not $Setup) { $Setup = "$PSScriptRoot\..\installer\bin\Release\net48\kikigaki-$version-windows-setup.exe" }
$Setup = (Resolve-Path $Setup).Path
$dir = Join-Path ([IO.Path]::GetTempPath()) "kikigaki-test-$([guid]::NewGuid().ToString('N'))"

function Invoke-Setup([string]$Action, [string]$Expected) {
    $run = Start-Process $Setup "$Action --lang en --test-dir `"$dir`"" -PassThru -RedirectStandardOutput "$dir\out.txt" -RedirectStandardError "$dir\err.txt"
    $null = $run.Handle # without this, PowerShell loses the exit code
    if (-not $run.WaitForExit(90000)) { $run.Kill(); throw "$Action didn't finish within 90 s." }
    $output = (Get-Content "$dir\out.txt", "$dir\err.txt" -Encoding UTF8) -join "`n"
    if ($run.ExitCode -ne 0 -or $output -notlike $Expected) { throw "$Action failed ($($run.ExitCode)): $output" }
    "$Action passed"
}

function Invoke-Window([string]$Language, [string]$Button, [string]$Close) {
    $run = Start-Process $Setup "--lang $Language --test-dir `"$dir`"" -PassThru
    try {
        # When it finishes, the window only keeps the Close button.
        foreach ($name in $Button, $Close) {
            $byProcess = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ProcessIdProperty, $run.Id)
            $byName = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::NameProperty, $name)
            $found = $null
            for ($i = 0; $i -lt 240 -and -not $found; $i++) {
                Start-Sleep -Milliseconds 250
                $form = [Windows.Automation.AutomationElement]::RootElement.FindFirst('Children', $byProcess)
                # The title bar has a Close button too.
                if ($form) { $found = $form.FindAll('Descendants', $byName) | Where-Object { $_.Current.ClassName -like '*BUTTON*' } | Select-Object -First 1 }
            }
            if (-not $found) { throw "The window doesn't show the $name button." }
            $found.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
        }
        if (-not $run.WaitForExit(10000)) { throw "The window doesn't close." }
        "Window: $Button passed"
    } finally {
        if (-not $run.HasExited) { $run.Kill() }
    }
}

New-Item -ItemType Directory $dir | Out-Null
try {
    foreach ($i in 1..2) {
        Invoke-Setup '--install' 'Kikigaki is installed.*'
        $installed = (Get-Content "$dir\app\extension\manifest.json" -Raw | ConvertFrom-Json).version
        if ($installed -ne $version) { throw "Installed version: $installed; expected: $version" }
    }
    # A copy left by Glosa, the previous name, is deleted when installing.
    Copy-Item "$dir\app" "$dir\Glosa" -Recurse
    Invoke-Setup '--install' 'Kikigaki is installed.*'
    if (Test-Path "$dir\Glosa") { throw 'The copy of Glosa is still there.' }
    # "removed" only shows if WebView2 had it registered in the profile.
    Invoke-Setup '--uninstall' 'Kikigaki has been removed.*'
    if (Test-Path "$dir\app") { throw 'Files left after removing it.' }
    Invoke-Setup '--uninstall' 'Kikigaki was not installed.*'
    if ($Window) {
        Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
        Invoke-Window es 'Instalar' 'Cerrar'
        if (-not (Test-Path "$dir\app\extension\manifest.json")) { throw "The window didn't install the extension." }
        Invoke-Window en 'Update' 'Close'
        Invoke-Window en 'Remove' 'Close'
        if (Test-Path "$dir\app") { throw "The window didn't remove the extension." }
    }
} finally {
    Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
}
