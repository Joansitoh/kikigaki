# Contributing to Kikigaki

Thanks for your interest. Bugs and proposals go in *Issues*; for large changes, open one before writing code.

**Never include audio, text or screenshots from real chats** in an issue, a pull request or a test. Use public recordings or synthetic voices.

## Set up

The extension isn't compiled: it is JavaScript with nothing to install. The tests need [Bun](https://bun.sh), and the installer needs the .NET SDK, version 8 or later.

```powershell
bun test                                      # audio splitting, models, updates and texts
.\scripts\start-dev.ps1 -Restart              # opens WhatsApp with the extension in this folder
.\scripts\install.ps1 -TestDir C:\tmp\test    # tries the install script without touching WhatsApp
dotnet build installer -c Release             # creates the installer in installer\bin\Release\net48
.\scripts\test-installer.ps1 -Window          # tests the .exe without touching WhatsApp
```

`start-dev.ps1` only lasts for that session, and it unregisters the installed version: run `install.ps1` to get it back. `-Restart` force-closes WhatsApp.

When running the extension from this folder, changes apply the next time you launch `start-dev.ps1`. With the installed version, run `install.ps1` again.

## Code rules

- Audio and text never leave the PC or show up in logs.
- Nothing sends messages or marks notes as played.
- Text is inserted with `textContent`, never with `innerHTML`.
- Everything that depends on WhatsApp goes in `extension/whatsapp/`: the HTML in `dom.js` and the internal code in `page.js`.
- Code, comments, documentation and commits are in English. Interface texts are in English and Spanish, in `extension/strings.js` and `installer/Strings.cs`.
- The `key` in `manifest.json` sets the extension id. If it changes, users lose the downloaded model.

## README images

`docs/demo.html` is a simulated WhatsApp Desktop chat that uses the extension's own button and transcript. If they change, open it in a browser and take `docs/screenshot.png`, `docs/languages.png` and `docs/demo.webp` again.

## Publishing a version

Every push builds and tests the installer, which can be downloaded from its run in the *Actions* tab. To publish it as a version:

1. Raise `version` in `extension/manifest.json` following [SemVer](https://semver.org/).
2. Add a section with that number to `CHANGELOG.md`. It becomes the release notes.
3. Once it reaches `main`, the `vX.Y.Z` tag and the release with the `.exe` are created automatically.

A published version never changes: publish another one instead.

## If WhatsApp changes

1. Check whether the buttons show up. If the one in the notes doesn't, or the one in the sidebar floats in a corner, review the selectors in `dom.js`.
2. If it does but says WhatsApp has changed, review the modules used by `page.js`: `WAWebMsgCollection`, `WAWebMediaInMemoryBlobCache` and `WAWebMediaStore`.
3. If clicking a word asks you to play the note first, review `seek` in `page.js`: it uses `playback.onSeekEnd`, from the React components.
4. Write down in `dom.js` the version you checked it with.

## Adding a model

Any NeMo transducer exported to ONNX fits in `extension/engine/models.js`, pinned to a revision and with the hash of each file. It also needs a name in both languages in `strings.js` and, for new languages, a flag in `flags.js`. Don't change the `folder` or the file names of a published model: whoever has it would have to download it again.

## If you change a model or the audio splitting

Measure before and after with audio longer than a minute, not just single sentences. With chunks over 20 s, or without silence around them, Parakeet may switch to English or skip whole sentences.

## Pull requests

Explain what changes, why and how you tested it. By contributing you agree to publish your code under the [MIT](LICENSE) license.
