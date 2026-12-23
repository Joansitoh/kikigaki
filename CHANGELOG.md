# Changelog

Versions follow [SemVer](https://semver.org/). The number comes from `extension/manifest.json`.

## 0.6.0

- Kikigaki has its own button in WhatsApp's sidebar, above Settings. It opens a panel to choose the language, and to download or delete models, without needing a voice note.
- The **Language** button is gone from below the transcripts.
- The notice of a new version moves to that panel. A dot on the button says there is something to do.
- A model can be downloaded while another one transcribes.
- The time of a voice note stays in its place instead of going down over the buttons.

## 0.5.0

- Kikigaki now says when there is a new version, below a transcript and with a link to download it. It asks GitHub at most once a day, only when you transcribe something, and sends nothing about you, the audio or the text.
- Versions before this one don't say it: update them by hand once.

## 0.4.0

- **Catalan and Basque**, each with its own model. The new **Language** button below a transcript shows what each model understands, with flags, and changes it.
- After changing it, the same note can be transcribed again.
- Downloaded models can be deleted from the same list to free the space.

## 0.3.0

- Glosa is now called **Kikigaki**. The installer is now `kikigaki-0.3.0-windows-setup.exe`, with the version in its name.
- Installing it replaces Glosa and keeps the downloaded model.

## 0.2.0

- `Glosa-Setup.exe` installer: installs, updates and removes Glosa without a terminal or administrator rights.
- Click a word and the note moves to that moment, ready to play from there.
- The transcribe button is now an icon next to play, with a ring that shows the progress.
- The text fades in word by word.
- Interface in English and Spanish.

## 0.1.0

- First version: transcribes WhatsApp Desktop voice notes on your own PC.
