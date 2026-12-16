# TypewriterKeys

A minimal, lightweight Windows system-tray app that plays synthesized mechanical typewriter sounds on every keypress anywhere on your machine.

## Features
- **System-wide audio:** Works across every app (editors, browsers, terminals, etc.) with pre-rendered in-memory audio buffers.
- **Tuned key feedback:** Distinct sounds for normal keys, `Space`, `Backspace`, a 3-harmonic `Enter` carriage bell, and a soft `keyup` release clack.
- **Anti-repeat & subtle variation:** Holding a key plays once instead of spamming, with slight pitch and volume randomization so fast typing feels natural.
- **System tray controls:** Mute/unmute, toggle `Key-up Clack`, toggle `Start with Windows`, or `Quit`.
- **Privacy:** Keycodes are checked only in memory to trigger sounds—nothing is logged, saved, or transmitted.

---

## Install (Windows)
1. Download **[TypewriterKeysSetup.exe](https://github.com/Krish-Dua/Typewriter-Keys/releases/latest/download/TypewriterKeysSetup.exe)** (or view all downloads on the [v1.0.0 release page](https://github.com/Krish-Dua/Typewriter-Keys/releases/tag/v1.0.0)).
2. Run the installer (installs per-user into `%LocalAppData%\Programs\TypewriterKeys` — no Admin prompt required).
3. Launch **TypewriterKeys** from the Start Menu, and use the **`T`** icon in the system tray to mute, toggle startup, or quit.

---

## Run from Source (Development)
Requires **Node.js** on Windows:

```powershell
npm install
node main.js
```

Or double-click `Typewriter.vbs` to start/stop it silently in the background with no terminal window.

---

## Build `TypewriterKeysSetup.exe`
1. Install [Inno Setup 6](https://jrsoftware.org/isinfo.php) once:
   ```powershell
   winget install JRSoftware.InnoSetup --source winget --accept-source-agreements --accept-package-agreements
   ```
2. Build the installer:
   ```powershell
   npm run build
   ```
   Output: `dist\TypewriterKeysSetup.exe`

---

## Project Structure
- `main.js` — Audio synthesis, global keyboard hook (`uiohook-napi`), Web Audio playback (`node-web-audio-api`), and tray menu (`systray2`).
- `Typewriter.vbs` — Silent Windows launcher and single-instance toggle.
- `typewriter.ico` — Tray, shortcut, and installer icon.
- `build-installer.ps1` — Stages `node.exe` and Windows-only dependencies into `build\app\` and invokes Inno Setup.
- `installer.iss` — Inno Setup installer configuration.
