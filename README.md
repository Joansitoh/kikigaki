<h1 align="center">Kikigaki</h1>

<p align="center">
  <strong>Transcribes WhatsApp Desktop voice notes on your PC, without sending them to any service.</strong>
</p>

<p align="center">
  <a href="https://github.com/Joansitoh/kikigaki/releases/latest"><img src="docs/button-download.svg" alt="Download for Windows" height="48"></a>&nbsp;&nbsp;
  <a href="https://buymeacoffee.com/joancabrera"><img src="docs/button-coffee.svg" alt="Buy me a coffee" height="48"></a>
</p>

<p align="center">
  <a href="https://github.com/Joansitoh/kikigaki/releases/latest"><img src="https://img.shields.io/github/v/release/Joansitoh/kikigaki?color=21c063" alt="Latest version"></a>
  <a href="https://github.com/Joansitoh/kikigaki/actions/workflows/build.yml"><img src="https://github.com/Joansitoh/kikigaki/actions/workflows/build.yml/badge.svg?branch=main" alt="Build status"></a>
  <img src="https://img.shields.io/badge/WhatsApp_Desktop-Windows-0078D4" alt="WhatsApp Desktop for Windows">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="WhatsApp Desktop on Windows with a voice note transcribed inside the chat">
</p>

<p align="center"><sub>Simulated chat: the people and messages are made up.</sub></p>

*Kikigaki* (聞き書き) is Japanese for writing down what you hear. It is also the tradition of putting on paper what people tell aloud.

> Unofficial project, not affiliated with WhatsApp or Meta.

## What it does

- Adds a **Transcribe** button next to the play button of every voice note. The text appears below and can be copied.
- Click a word and the note moves to that moment, ready to play from there.
- Transcribes on your own PC, using the processor. No graphics card, account or key needed.
- Doesn't play the note to transcribe it.
- Long notes show their text as it is transcribed.
- Understands 25 European languages, and also Catalan and Basque with their own models.
- Interface in English and Spanish, depending on the language WhatsApp runs in.

## How to use it

<p align="center">
  <img src="docs/demo.webp" alt="Opening the Kikigaki panel in the sidebar, clicking the transcribe button, the text appearing, and clicking a word to play the note from there">
</p>

1. **Click the icon next to play.** The ring around it shows the progress, and the text appears below the note.
2. **Click any word** to move the note there, then press play to listen from that point.
3. **Copy** the text, or click the icon again to hide it.

### Choose the language

<p align="center">
  <img src="docs/languages.png" width="460" alt="The Kikigaki panel in WhatsApp's sidebar, with the languages of each model as flags">
</p>

The Kikigaki button in the sidebar, above Settings, sets the language of your voice notes for every chat. Each model shows what it understands and what it takes, and is downloaded or deleted there. A dot on the button means there is a model to download or a new version.

It works the same with the notes you receive and the ones you send.

## Install

You need Windows 10 or 11 and [WhatsApp from the Microsoft Store](https://apps.microsoft.com/detail/9NKSQGP7F2NH), opened at least once. **You don't need to be an administrator.**

1. Download `kikigaki-<version>-windows-setup.exe` from the [**latest release**](https://github.com/Joansitoh/kikigaki/releases/latest).
2. Open it and click **Install**. If WhatsApp is open, it closes and opens again.
3. Click the Kikigaki button in the sidebar, above Settings, and download the model of your language (209 to 725 MB).
4. On a voice note, click the icon next to the play button.

The installer isn't signed, so Windows may warn you when you open it: **More info → Run anyway**. Its SHA-256 is in the notes of each [release](https://github.com/Joansitoh/kikigaki/releases).

**To update Kikigaki**, download and open the installer of the new version. It doesn't update itself, but the button in the sidebar gets a dot when there is a new version. **To remove it**, open the installer again. If you had Glosa, its previous name, installing Kikigaki replaces it. See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

<details>
<summary>Install from source, without the .exe</summary>

Download the repository and run this in its folder:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Restart
```

`-Restart` closes WhatsApp and opens it again. Add `-Uninstall` to remove Kikigaki.

</details>

## Privacy

- Neither audio nor text leaves your PC.
- Kikigaki only connects to the Internet for two things: to download the models from Hugging Face, and to ask GitHub which is the latest version, at most once a day and only when you transcribe. Like any website, they see your IP address, but nothing about you, the audio or the text is sent. WhatsApp downloads any missing audio, as if you had pressed its own button.
- Transcripts aren't saved: they are gone when WhatsApp closes.
- No telemetry and no logs. It never sends messages.

## Quality and limits

| Model | Languages | Download |
|---|---|---|
| European languages | [25](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3), detected on its own | 660 MB |
| Catalan and Spanish | Detected on its own. Writes without capitals or punctuation | 209 MB |
| Basque | Only Basque | 725 MB |

Measured on a laptop with an Intel Core i5-1235U and 16 GB of memory, using public recordings compressed like voice notes:

| Model | Audio | Wrong words | Time per second of audio |
|---|---|---|---|
| European | Spanish: 22 single sentences from Common Voice (Spain and Latin America) | 2.6% | 0.21 s |
| European | Spanish: 4 readings of about 90 s from Multilingual LibriSpeech | 5.0% | 0.16–0.20 s |
| Catalan and Spanish | Catalan: 10 single sentences from FLEURS | 8.5% | 0.31 s |
| Catalan and Spanish | Spanish: 6 single sentences from FLEURS | 2.1% | 0.33 s |
| Basque | Basque: 10 single sentences from Common Voice | 7.1% | up to 0.48 s |

The European model got 75% of the words wrong on those same Catalan sentences.

- These are people reading aloud. Expect more mistakes with noise, music or several people talking at once.
- Names and foreign words come out worst.
- One model is used at a time, for every chat. **Galician isn't included.** Only Spanish, Catalan and Basque have been measured.
- With the European model loaded it takes about 1.5 GB of memory, released after 5 minutes without use.
- View-once notes can't be transcribed.

## How it works

WhatsApp Desktop is WhatsApp Web inside WebView2. Kikigaki is a Manifest V3 extension registered in that profile, without modifying WhatsApp's files.

| Part | What it does |
|---|---|
| `extension/whatsapp/` | The only part that knows WhatsApp: finds the notes and asks the page itself for the audio |
| `extension/content.js` | The state of each note: what is being transcribed and what came out |
| `extension/view.js`, `settings.js`, `strings.js`, `flags.js` | What you see: the button and the text of each note, and the panel in the sidebar |
| `extension/engine/` | Downloads the models (`models.js` lists them), checks for new versions, splits the audio and transcribes it in a hidden document |
| `installer/` | The installer: copies the extension and registers it in WhatsApp's profile |

The default model is NVIDIA's [Parakeet TDT 0.6b v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3), run with [ONNX Runtime Web](https://onnxruntime.ai). It was compared with Whisper large-v3-turbo on the integrated graphics: on the same 10 sentences, Whisper got more words wrong (8.4% against 3.7%) and took over 4 times longer.

## Risks

- WhatsApp's terms don't allow unofficial extensions. Use it at your own risk.
- It reads the audio through WhatsApp's internal code. An update may break it; if so, Kikigaki says it below the note.

## What's next

Translating messages and summarizing conversations. For now, Kikigaki only transcribes.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Kikigaki's code is under the [MIT](LICENSE) license. It uses third-party work:

- **Parakeet TDT 0.6b v3**, by NVIDIA, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Downloaded [converted to ONNX and quantized to int8](https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx) by istupakov.
- **stt_ca-es_conformer_transducer_large**, by the [AINA project](https://huggingface.co/projecte-aina/stt_ca-es_conformer_transducer_large) of the Barcelona Supercomputing Center, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Downloaded [converted to ONNX and quantized to 8 bits](https://huggingface.co/ferran-artero/stt_ca-es_conformer_transducer_large-onnx) by Ferran Artero.
- **Parakeet TDT 0.6b v3 Basque**, by [Itzune](https://huggingface.co/itzune/parakeet-tdt-0.6b-v3-basque), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Downloaded [converted to ONNX and quantized to int8](https://huggingface.co/xezpeleta/parakeet-tdt-0.6b-v3-basque-onnx-asr) by xezpeleta.
- **onnx-asr** 0.13.0, by istupakov, under [MIT](extension/vendor/onnx-asr/LICENSE): the files that turn audio into the input of the models.
- **ONNX Runtime Web** 1.31.1, by Microsoft, under [MIT](extension/vendor/onnxruntime-web/LICENSE).
- **WebView2 SDK**, by Microsoft, inside the installer, under [its own license](installer/WebView2-LICENSE.txt).
