// Installer texts. English unless Windows is in Spanish.
sealed class Strings
{
    public static Strings Current { get; private set; } = new Strings();

    public static void Use(string language) => Current = language == "es" ? Spanish : new Strings();

    public string Intro = "Kikigaki transcribes WhatsApp voice notes on this PC.\n\nIf WhatsApp is open, it will close and open again.";
    public string Install = "Install";
    public string Update = "Update";
    public string Remove = "Remove";
    public string Close = "Close";
    public string Installing = "Installing Kikigaki…";
    public string Removing = "Removing Kikigaki…";
    public string Installed = "Kikigaki is installed. Open a chat and click the icon next to the play button of a voice note.";
    public string Removed = "Kikigaki has been removed.";
    public string NotInstalled = "Kikigaki was not installed.";
    public string Failed = "It couldn't be completed.";
    public string NoWhatsApp = "WhatsApp's data wasn't found. Install it from the Microsoft Store, open it once and try again.";
    public string StillClosing = "WebView2 hasn't finished closing. Close WhatsApp and try again.";

    static readonly Strings Spanish = new Strings
    {
        Intro = "Kikigaki transcribe las notas de voz de WhatsApp en este PC.\n\nSi WhatsApp está abierto, se cerrará y se volverá a abrir.",
        Install = "Instalar",
        Update = "Actualizar",
        Remove = "Quitar",
        Close = "Cerrar",
        Installing = "Instalando Kikigaki…",
        Removing = "Quitando Kikigaki…",
        Installed = "Kikigaki está instalada. Abre un chat y pulsa el icono que hay junto al botón de reproducir de una nota de voz.",
        Removed = "Kikigaki se ha quitado.",
        NotInstalled = "Kikigaki no estaba instalada.",
        Failed = "No se ha podido completar.",
        NoWhatsApp = "No encuentro los datos de WhatsApp. Instálalo desde Microsoft Store, ábrelo una vez y repite.",
        StillClosing = "WebView2 no ha terminado de cerrarse. Cierra WhatsApp y repite.",
    };
}
