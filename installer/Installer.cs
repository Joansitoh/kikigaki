using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;

// Same steps as scripts/install.ps1, with everything it needs inside the .exe.
sealed class Installer
{
    const string FamilyName = "5319275A.WhatsAppDesktop_cv1g1gvanyjgm";
    const string ExtensionId = "bgodpfagbammjidnjhinckfndgdidagi"; // comes from "key" in extension/manifest.json

    readonly bool isTest;
    readonly string profileRoot;
    readonly string installDir;
    readonly string previousDir; // up to 0.2.0 it was called Glosa

    // testDir uses a separate folder instead of the real WhatsApp profile.
    public Installer(string testDir)
    {
        isTest = testDir != null;
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        profileRoot = isTest ? Path.Combine(Path.GetFullPath(testDir), "profile") : Path.Combine(local, "Packages", FamilyName, "LocalCache");
        installDir = isTest ? Path.Combine(Path.GetFullPath(testDir), "app") : Path.Combine(local, "Kikigaki");
        previousDir = Path.Combine(isTest ? Path.GetFullPath(testDir) : local, "Glosa");
    }

    string ExtensionDir => Path.Combine(installDir, "extension");

    public bool IsInstalled => Directory.Exists(ExtensionDir) || Directory.Exists(Path.Combine(previousDir, "extension"));

    // Returns the message for the user. Needs a message loop.
    public async Task<string> Run(bool uninstall)
    {
        if (!isTest && !Directory.Exists(Path.Combine(profileRoot, "EBWebView")))
            throw new InvalidOperationException(Strings.Current.NoWhatsApp);

        var wasRunning = !isTest && await Task.Run(StopWhatsApp);
        var loaderDir = Path.Combine(Path.GetTempPath(), "kikigaki-" + Guid.NewGuid().ToString("N"));
        try
        {
            await Task.Run(() => ExtractLoader(loaderDir));
            string message;
            if (uninstall)
            {
                message = await KikigakiSetup.Apply(loaderDir, profileRoot, null, ExtensionId) == "removed" ? Strings.Current.Removed : Strings.Current.NotInstalled;
                DeleteCopy(installDir);
            }
            else
            {
                // Own copy: WhatsApp reads the extension from this folder on every start.
                await Task.Run(ExtractExtension);
                var id = await KikigakiSetup.Apply(loaderDir, profileRoot, ExtensionDir, null);
                if (id != ExtensionId) throw new InvalidOperationException("Unexpected extension id: " + id);
                message = Strings.Current.Installed;
            }
            DeleteCopy(previousDir);
            await Task.Run(WaitWebViewExit);
            return message;
        }
        finally
        {
            RemoveLoader(loaderDir);
            if (wasRunning) Process.Start("explorer.exe", $@"shell:AppsFolder\{FamilyName}!App");
        }
    }

    bool StopWhatsApp()
    {
        var running = Process.GetProcessesByName("WhatsApp.Root");
        foreach (var process in running)
        {
            try { process.Kill(); }
            catch (InvalidOperationException) { } // it had already closed
        }
        if (running.Length > 0) WaitWebViewExit();
        return running.Length > 0;
    }

    // The profile stays locked, and not fully saved, until the WebView2 processes
    // using it exit.
    void WaitWebViewExit()
    {
        var lockFile = Path.Combine(profileRoot, "EBWebView", "lockfile");
        for (var i = 0; i < 60; i++)
        {
            try
            {
                if (!File.Exists(lockFile)) return;
                File.Open(lockFile, FileMode.Open, FileAccess.ReadWrite, FileShare.None).Dispose();
                return;
            }
            catch (Exception ex) when (ex is IOException || ex is UnauthorizedAccessException) { Thread.Sleep(250); }
        }
        throw new TimeoutException(Strings.Current.StillClosing);
    }

    void ExtractExtension()
    {
        DeleteCopy(installDir);
        Directory.CreateDirectory(installDir);
        using (var zip = new ZipArchive(Resource("extension.zip"))) zip.ExtractToDirectory(ExtensionDir);
    }

    static void DeleteCopy(string dir)
    {
        var extension = Path.Combine(dir, "extension");
        if (Directory.Exists(extension)) Directory.Delete(extension, true);
        if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any()) Directory.Delete(dir);
    }

    static void ExtractLoader(string dir)
    {
        Directory.CreateDirectory(dir);
        var arch = RuntimeInformation.ProcessArchitecture.ToString().ToLowerInvariant();
        using (var source = Resource($"loader-{arch}.dll"))
        using (var target = File.Create(Path.Combine(dir, "WebView2Loader.dll"))) source.CopyTo(target);
    }

    // Windows can't delete a library while it is loaded.
    static void RemoveLoader(string dir)
    {
        try
        {
            var module = GetModuleHandle(Path.Combine(dir, "WebView2Loader.dll"));
            if (module != IntPtr.Zero) FreeLibrary(module);
            if (Directory.Exists(dir)) Directory.Delete(dir, true);
        }
        catch (Exception ex) when (ex is IOException || ex is UnauthorizedAccessException) { } // it stays in the temp folder
    }

    public static Stream Resource(string name) =>
        Assembly.GetExecutingAssembly().GetManifestResourceStream(name) ?? throw new FileNotFoundException("Missing from the installer: " + name);

    [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
    [DllImport("kernel32")] static extern bool FreeLibrary(IntPtr module);
}
