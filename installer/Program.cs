using System;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;

static class Program
{
    // Opens the window without arguments. For tests:
    //   --install | --uninstall   does it without a window
    //   --test-dir <folder>       leaves WhatsApp alone
    //   --lang es|en              instead of the Windows language
    [STAThread]
    static int Main(string[] args)
    {
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            new AssemblyName(e.Name).Name == "Microsoft.Web.WebView2.Core" ? LoadCore() : null;

        Strings.Use(Option(args, "--lang") ?? CultureInfo.CurrentUICulture.TwoLetterISOLanguageName);
        var installer = new Installer(Option(args, "--test-dir"));
        var uninstall = args.Contains("--uninstall");
        if (uninstall || args.Contains("--install"))
        {
            try
            {
                Console.WriteLine(KikigakiSetup.Pump(() => installer.Run(uninstall)));
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex);
                return 1;
            }
        }

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SetupWindow(installer));
        return 0;
    }

    static string Option(string[] args, string name)
    {
        var at = Array.IndexOf(args, name);
        return at >= 0 ? args[at + 1] : null;
    }

    static Assembly LoadCore()
    {
        using (var source = Installer.Resource("core.dll"))
        using (var bytes = new MemoryStream())
        {
            source.CopyTo(bytes);
            return Assembly.Load(bytes.ToArray());
        }
    }
}

sealed class SetupWindow : Form
{
    readonly Installer installer;
    readonly Label text = new Label { AutoSize = true, MaximumSize = new Size(380, 0), Margin = new Padding(0, 0, 0, 14) };
    readonly ProgressBar progress = new ProgressBar { Style = ProgressBarStyle.Marquee, Width = 380, Height = 8, Visible = false, Margin = new Padding(0, 0, 0, 14) };
    readonly Button install = new Button { AutoSize = true, Padding = new Padding(10, 3, 10, 3) };
    readonly Button remove = new Button { AutoSize = true, Padding = new Padding(10, 3, 10, 3), Text = Strings.Current.Remove };
    readonly Button close = new Button { AutoSize = true, Padding = new Padding(10, 3, 10, 3), Text = Strings.Current.Close, Visible = false };
    bool busy;

    public SetupWindow(Installer installer)
    {
        this.installer = installer;
        Text = "Kikigaki " + Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
        Font = SystemFonts.MessageBoxFont;
        AutoScaleMode = AutoScaleMode.Font;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        AutoSize = true;
        AutoSizeMode = AutoSizeMode.GrowAndShrink;
        Padding = new Padding(20);

        text.Text = Strings.Current.Intro;
        install.Text = installer.IsInstalled ? Strings.Current.Update : Strings.Current.Install;
        remove.Visible = installer.IsInstalled;
        install.Click += (s, e) => Start(false);
        remove.Click += (s, e) => Start(true);
        close.Click += (s, e) => Close();
        AcceptButton = install;

        var buttons = new FlowLayoutPanel { AutoSize = true, FlowDirection = FlowDirection.LeftToRight, Margin = Padding.Empty };
        buttons.Controls.AddRange(new Control[] { install, remove, close });
        var layout = new FlowLayoutPanel { AutoSize = true, FlowDirection = FlowDirection.TopDown, WrapContents = false, Location = new Point(20, 20) };
        layout.Controls.AddRange(new Control[] { text, progress, buttons });
        Controls.Add(layout);

        // Closing halfway would leave the extension unregistered.
        FormClosing += (s, e) => e.Cancel = busy;
    }

    async void Start(bool uninstall)
    {
        busy = progress.Visible = true;
        install.Enabled = remove.Enabled = false;
        text.Text = uninstall ? Strings.Current.Removing : Strings.Current.Installing;
        try
        {
            text.Text = await installer.Run(uninstall);
            install.Visible = remove.Visible = false;
            close.Visible = true;
            AcceptButton = close;
        }
        catch (Exception ex)
        {
            text.Text = Strings.Current.Failed + "\n\n" + ex.Message;
        }
        busy = progress.Visible = false;
        install.Enabled = remove.Enabled = true;
    }
}
