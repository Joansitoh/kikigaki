# Glosa

MV3 extension loaded into WhatsApp Desktop (Store, WebView2) that transcribes voice notes locally. What it does, installation and limits are in `README.md`; setup, rules and publishing in `CONTRIBUTING.md`.

## Decisions
- Current scope: **transcription only**, local. Translating and summarizing come later. Themes are not of interest.
- Everything in the repository is in English, commits included. The interface is in English and Spanish. Talk to the user in Spanish.
- If something required sending audio or text to an external service, ask the user first.
- Engine: Parakeet TDT 0.6b v3 int8 in WASM (CPU). Tested against Whisper large-v3-turbo q4f16 in WebGPU: more mistakes and over 4 times slower on an i5-1235U. Whisper small in WebGPU didn't finish 134 s of audio in 110 s.
- The same model in a native program (sherpa-onnx) only goes from 0.21 to 0.18 s per second of audio: not worth installing another program.
- Chunks of 10 to 20 s with 0.5 s of silence around them (`engine/split.js`). With chunks of up to 30 s and no silence, one test went from 12% to 46% wrong words. Passing the decoder state between chunks or penalizing English words makes it worse.
- Clicking a word calls React's `playback.onSeekEnd`, not `audio.currentTime`: on play, WhatsApp goes back to the position React holds. It only moves the note; it doesn't play it.
- Installed with `AddBrowserExtensionAsync` on the profile, without administrator. Registry policies require it.
- `Glosa-Setup.exe` (.NET Framework 4.8, unsigned) carries the extension and WebView2 inside. It shares `installer/GlosaSetup.cs` with `install.ps1`, which compiles it as C# 5.
- The version comes only from `manifest.json`. If it is new when it reaches `main`, CI publishes the release with the notes in `CHANGELOG.md`.

## Verified (2026-12-22, WebView2 159.0.4402.72, WhatsApp Web 2.3000.1060370297)
- In an isolated WebView2 window without a session: `chrome.offscreen`, WASM threads, OPFS, model download, and the whole flow on made-up notes rendered by WhatsApp's own code.
- Time of each word: 0.01 s median deviation and 0.41 s at worst, over 48 s of synthetic voice. Play starts at the clicked word, also if the note was already playing.
- `install.ps1` with `-TestDir`: install, load without arguments, reinstall and remove.
- On real WhatsApp Desktop (2.2649.103.0): `install.ps1` leaves it registered and enabled in the profile, and WhatsApp opens again. With `start-dev.ps1` an extension also loads.

## Not verified
- Downloading and reading a real note in WhatsApp Desktop with a session.
- `Glosa-Setup.exe` on the real WhatsApp profile: only with `--test-dir`.

## Tricks
- In a made-up note, `audio.src` has to be set from `InMemoryMediaBlobCache.getOrCreateURL`, or play waits forever.
- Without a session, a message can be created with `MsgCollection.add` and rendered with `WAWebPttMessageComponent.react`; WhatsApp reloads the page after a while.
- A covered window pauses `requestAnimationFrame`: the buttons show up once it is visible again.
- WhatsApp already loads its own extension, Zoom (`ppncngpjbffnoddcfkinoiplldkmafkc`). Leave it alone.
- The `.ps1` files have a BOM: PowerShell 5.1 needs it for non-ASCII characters.

## Environment
- Don't run `Glosa-Setup.exe` on the user's PC: it is tested in CI.
- Closing WhatsApp interrupts the user: warn and wait for an answer before using `-Restart`.
- No audio, text or screenshots from real chats in logs, git or services.
