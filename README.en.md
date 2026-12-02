<div align="center">

<br>

<img src="build/icon.png" width="92" height="92" alt="XHANNIZER0">

# XHANNIZER0

**Get Windows ready after a clean install or a new PC build.**
No ads, no telemetry, no hidden installers — every change can be undone.

<p>
  <a href="https://github.com/Xanssj/XHANNIZER0/releases/latest">
    <img src="https://img.shields.io/github/v/release/Xanssj/XHANNIZER0?label=Download&color=0071E3&style=for-the-badge&logo=windows11&logoColor=white" alt="Download the latest version">
  </a>
  <img src="https://img.shields.io/badge/Windows-11%20%2F%2010%20x64-1C1C1E?style=for-the-badge" alt="Windows 11 / 10 x64">
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-GNU%20GPLv3-2C2C2E?style=for-the-badge" alt="GNU GPLv3">
  </a>
</p>

<p>
  <a href="https://github.com/Xanssj/XHANNIZER0/releases/latest"><strong>Download</strong></a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.en.md">What's new</a>
  &nbsp;·&nbsp;
  <a href="SECURITY.md">Security</a>
  &nbsp;·&nbsp;
  <a href="PRIVACY.md">Privacy</a>
  &nbsp;·&nbsp;
  <a href="https://discord.gg/QKmUekvX2X">Discord</a>
</p>

<sub>A free, open-source app by <a href="https://xhannistudios.org"><strong>xhanni (Xhanni Studios)</strong></a> · <a href="README.md">Español</a></sub>

<br><br>

<img src="docs/web/xhannizer0/assets/images/xhannizer0/piloto-automatico.png" width="860" alt="XHANNIZER0 Autopilot">

</div>

<br>

| **No telemetry** | **Reversible** | **Verified sources** | **Native look** |
| :---: | :---: | :---: | :---: |
| No accounts, no ads, no data sent | Verified backup before every change, plus *Undo* | SHA-256, Authenticode and official channels | Windows 11 acrylic, dark/light, Spanish and English |

---

## What it does

- **Autopilot:** one button takes a freshly installed PC from zero to ready: backup, restore point, drivers, runtimes, your apps, Windows settings, cleanup and a final check. If a reboot is needed, it picks up where it left off.
- **Real drivers:** detects CPU, GPU, motherboard, audio, network and disks, and compares drivers with Windows Update by exact hardware ID. Prepares BIOS USB sticks verified by SHA-256 (it never flashes from Windows).
- **PC check and BIOS guide:** finds what Windows doesn't tell you: RAM without XMP/EXPO, monitor plugged into the motherboard or stuck at 60 Hz, blue screens and `Kernel-Power 41` shutdowns, Resizable BAR, Secure Boot. Step-by-step BIOS guides for ASUS, MSI, Gigabyte and ASRock.
- **Official catalog and profiles:** 120+ programs through WinGet or official sites, open-source emulators from GitHub and Microsoft Store search. Save your picks as a profile and share it with a code, link, QR or file.
- **Windows and network:** reversible post-install tweaks (Game Mode, HAGS, 1:1 mouse, file extensions, Windows 11 ads), startup manager, safe bloatware removal and a live DNS comparison.
- **Migrate and maintain:** back up your programs, settings and folders to a USB drive before formatting and restore them on the new install. One-step Windows repair (DISM + SFC), Windows Update reset and weekly automatic app updates.
- **Performance and PDF report:** before/after comparison, RAM stability check after XMP/EXPO and a technical PDF report you can hand to clients.

---

## Install

**Requirements:** Windows 10 or 11, 64-bit. Administrator rights (UAC) are only requested when a step needs them.

1. Download `XHANNIZER0-<version>-x64-nsis.exe` from **[GitHub Releases](https://github.com/Xanssj/XHANNIZER0/releases/latest)**. It updates itself.
2. Run it and follow the welcome assistant.

> [!TIP]
> If Windows shows **"Windows protected your PC"** (SmartScreen), click **More info → Run anyway**. This appears until the installer is code-signed; the full source code is in this repository and you can build it yourself.

---

## Developers

```powershell
git clone https://github.com/Xanssj/XHANNIZER0.git
cd XHANNIZER0
npm install
npm start
```

`npm test` runs the test suite and `npm run dist:nsis` builds the installer in `dist/`.

---

## License

Source code under **[GNU GPLv3](LICENSE)** (`GPL-3.0-or-later`). The XHANNIZER0 and Xhanni Studios names and logo are reserved: see [TRADEMARK.md](TRADEMARK.md). Third-party licenses: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
