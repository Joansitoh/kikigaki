// Registers or removes the extension in a WebView2 profile. Used by the installer
// (.exe) and by scripts/install.ps1, which compiles it with PowerShell 5.1: C# 5 only.
using System;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

public static class KikigakiSetup
{
    public static string Run(string loaderDir, string userData, string extensionDir, string removeId)
    {
        return Pump(() => Apply(loaderDir, userData, extensionDir, removeId));
    }

    // WebView2 needs a message loop.
    public static string Pump(Func<Task<string>> work)
    {
        string result = null;
        Exception error = null;
        var context = new ApplicationContext();
        var timer = new Timer { Interval = 1 };
        timer.Tick += async (s, e) =>
        {
            timer.Stop();
            try { result = await work(); }
            catch (Exception ex) { error = ex; }
            context.ExitThread();
        };
        timer.Start();
        Application.Run(context);
        if (error != null) throw error;
        return result;
    }

    // With removeId, removes that extension and returns whether it was there;
    // otherwise registers the one in extensionDir and returns its id.
    public static async Task<string> Apply(string loaderDir, string userData, string extensionDir, string removeId)
    {
        CoreWebView2Environment.SetLoaderDllFolderPath(loaderDir);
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
                if (installed == null) return "not installed";
                await installed.RemoveAsync();
                return "removed";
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
