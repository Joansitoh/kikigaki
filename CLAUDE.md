# Kikigaki

MV3 extension loaded into WhatsApp Desktop (Store, WebView2) that transcribes voice notes locally. What it does, installation and limits are in `README.md`; setup, rules and publishing in `CONTRIBUTING.md`.

## Decisions
- Current scope: **transcription only**, local. Translating and summarizing come later.
- Everything in the repository is in English, commits included. The interface is in English and Spanish.
- Audio and text stay on the PC. Anything that would send them to an external service needs the maintainer's approval first.
- Default engine: Parakeet TDT 0.6b v3 int8 in WASM (CPU). Tested against Whisper large-v3-turbo q4f16 in WebGPU: more mistakes and over 4 times slower on an i5-1235U. Whisper small in WebGPU didn't finish 134 s of audio in 110 s.
- The same model in a native program (sherpa-onnx) only goes from 0.21 to 0.18 s per second of audio: not worth installing another program.
- Chunks of 10 to 20 s with 0.5 s of silence around them (`engine/split.js`). With chunks of up to 30 s and no silence, one test went from 12% to 46% wrong words. Passing the decoder state between chunks or penalizing English words makes it worse.
- One model per group of languages (`engine/models.js`), chosen by hand and used for every chat. All are NeMo transducers, so they share `engine/transducer.js`. The choice lives in the extension's `localStorage`, in the hidden document.
- Catalan: AINA's Conformer Transducer, 8.5% wrong words on 10 FLEURS sentences against 75% with Parakeet. Its converter reports that it skips phrases when there is music; it didn't happen in 4 minutes of clean speech. Lowering the score of blank doesn't improve it, and at 3 it makes words up on noise.
- Language and models are a general setting, not something of each note: they live in a panel opened from WhatsApp's sidebar (`settings.js`), above Settings. The maintainer rejected having them below the transcripts. If the sidebar isn't found, the button floats in a corner.
- Flags are drawn in `flags.js`: Windows has no flag emoji, and Catalan and Basque have none.
- Clicking a word calls React's `playback.onSeekEnd`, not `audio.currentTime`: on play, WhatsApp goes back to the position React holds. It only moves the note; it doesn't play it.
- WhatsApp positions a note's time against the whole message, so it went down with the panel and over its buttons. `dom.js` anchors it to the bubble.
- Installed with `AddBrowserExtensionAsync` on the profile, without administrator. Registry policies require it.
- The installer, `kikigaki-<version>-windows-setup.exe` (.NET Framework 4.8, unsigned) carries the extension and WebView2 inside. It shares `installer/KikigakiSetup.cs` with `install.ps1`, which compiles it as C# 5.
- Called Glosa until 0.2.0. The extension id is the same, so installing replaces it and keeps the model; the installers also delete `%LOCALAPPDATA%\Glosa`.
- New versions are announced in that panel, with a dot on the button (`engine/updates.js`, approved by the maintainer). It reads `manifest.json` in `main`, not GitHub's API, which allows 60 requests an hour per network: a version in `main` whose release fails is announced anyway.
- The version comes only from `manifest.json`. If it is new when it reaches `main`, CI publishes the release with the notes in `CHANGELOG.md`.

## Verified (2026-12-22, WebView2 159.0.4402.72, WhatsApp Web 2.3000.1060370297)
- In an isolated WebView2 window without a session: `chrome.offscreen`, WASM threads, OPFS, model download, and the whole flow on made-up notes rendered by WhatsApp's own code.
- Time of each word: 0.01 s median deviation and 0.41 s at worst, over 48 s of synthetic voice. Play starts at the clicked word, also if the note was already playing.
- `install.ps1` with `-TestDir`: install, load without arguments, reinstall and remove.
- On real WhatsApp Desktop (2.2649.103.0): `install.ps1` leaves it registered and enabled in the profile, and WhatsApp opens again. With `start-dev.ps1` an extension also loads.
- Real notes in WhatsApp Desktop with a session: tried by the maintainer, works well.
- A note's time stays in its place with the panel open, received and sent (2026-12-23): WhatsApp's own components without a session.
- `start-dev.ps1` over an installed version (2026-12-23, isolated profile): the profile entry becomes a command-line one, which is not loaded again. `install.ps1` fixes it.
- Choosing, downloading, changing and deleting models, and the new-version notice (2026-12-23): in headless Edge, on a made-up page served as `web.whatsapp.com` and in WhatsApp's own sidebar without a session, in both themes.

## Not verified
- The sidebar panel and the new-version link inside real WhatsApp Desktop.
- The installer on the real WhatsApp profile: only with `--test-dir`.

## Tricks
- In a made-up note, `audio.src` has to be set from `InMemoryMediaBlobCache.getOrCreateURL`, or play waits forever.
- Without a session, a message can be created with `MsgCollection.add` and rendered with `WAWebPttMessageComponent.react`; WhatsApp reloads the page after a while.
- Without a session, the sidebar can be rendered with `WAWebNavigationBar.react`, once loaded, if `WAWebUserUtils.getMeUserOrThrow` returns a made-up `@lid`. The `testid` of its buttons is removed from the published code: `data-navbar-item` is what stays, and it is added after drawing them.
- A covered window pauses `requestAnimationFrame`: the buttons show up once it is visible again.
- WhatsApp already loads its own extension, Zoom (`ppncngpjbffnoddcfkinoiplldkmafkc`). Leave it alone.
- The hidden document only has part of `chrome.runtime`: `getManifest` is missing.
- The `.ps1` files have a BOM: PowerShell 5.1 needs it for non-ASCII characters.

## Working rules
- The installer is tested in CI. Don't run it on someone's PC without asking.
- `-Restart` force-closes WhatsApp: ask first.
- No audio, text or screenshots from real chats in logs, git or services.
