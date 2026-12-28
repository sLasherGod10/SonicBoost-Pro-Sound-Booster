

# SonicBoost Pro 1.0.0 (Chrome 116+)

**A lightweight, zero-latency sound booster for browser speakers as a Manifest V3 Chrome extension.**

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-3b82f6?style=flat-square&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Chrome 116+](https://img.shields.io/badge/Chrome-116%2B-4285F4?style=flat-square&logo=googlechrome&logoColor=white)](https://www.google.com/chrome/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](#tech-stack)
[![Web Audio API](https://img.shields.io/badge/Audio-Web_Audio_API-f97316?style=flat-square)](#tech-stack)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](#license)

</div>

---

## Install
1. Unzip. 2. Open `chrome://extensions`. 3. Turn on **Developer mode**. 4. **Load unpacked**, select the `SonicBoost-Pro` folder.
Click the icon on a tab that is playing audio, then **Enable boost**. Shortcuts: `chrome://extensions/shortcuts`.

## Tech Stack
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Platform** | ![Chrome](https://img.shields.io/badge/-Chrome_Extensions_MV3-4285F4?logo=googlechrome&logoColor=white) | Modern extension lifecycle & security model (`minimum_chrome_version: 116`) |
| **Core Logic** | ![JavaScript](https://img.shields.io/badge/-Vanilla_JS_(ES2022)-F7DF1E?logo=javascript&logoColor=black) | Zero-dependency, lightweight service worker & popup controller |
| **Audio Engine** | ![Web Audio](https://img.shields.io/badge/-Web_Audio_API-f97316) | Real-time `GainNode` (0%–600%) + `DynamicsCompressorNode` peak limiter |
| **Persistence** | ![Offscreen](https://img.shields.io/badge/-chrome.offscreen-0f172a) | Keeps audio pipelines alive seamlessly after the popup closes |
| **UI & Styling** | ![HTML5](https://img.shields.io/badge/-HTML5-E34F26?logo=html5&logoColor=white) ![CSS3](https://img.shields.io/badge/-CSS3-1572B6?logo=css3&logoColor=white) | Clean dark-mode popup interface with system fonts |

## Architecture & Audio Pipeline
Each boosted tab gets an isolated audio graph running inside a persistent offscreen document:

`Tab Audio Stream` → `MediaStreamAudioSourceNode` → `GainNode (0%–600%)` → `DynamicsCompressorNode (Peak Limiter)` → `AudioContext.destination (Speakers)`

## Key Specs & Permissions
- **Boost Range:** `0%` (mute) to `600%` (6× gain) with quick presets (`0%`, `100%`, `300%`, `600%`).
- **Peak Limiter Defaults:** Threshold `-3 dB` · Knee `12 dB` · Ratio `12:1` · Attack `0.003s` · Release `0.1s`.
- **Badge Indicator:** Displays active boost percentage directly on the toolbar icon.
- **Permissions Used:**
  - `tabCapture` — Captures the audio stream from the active tab upon user gesture.
  - `offscreen` — Hosts the Web Audio API context so audio continues when the popup closes.
  - `activeTab` — Identifies the currently focused tab when toggling boost.
  - `storage` — Saves local extension preferences (100% offline).

## Keyboard Shortcuts
| Shortcut (Default) | Action |
| :--- | :--- |
| `Alt + B` | Toggle boost ON / OFF on the active tab |
| `Alt + Up` | Increase boost by `+50%` (up to `600%`) |
| `Alt + Down` | Decrease boost by `-50%` (down to `0%`) |

*(Customize anytime at `chrome://extensions/shortcuts`)*

## Limits
- Chrome pages and some protected media cannot be captured. DRM is not bypassed.
- Chrome may not allow true fullscreen while a tab is captured; press `F11` as a workaround.
- Peak protection reduces clipping but cannot guarantee safety for hearing or speakers.
- Profiles apply when you enable boost, not automatically on page load.

## Not included in this version
Visualizer, separate dashboard and settings pages, listing of unboosted audible tabs and favicons, settings import/export, factory reset, themes, temporary boost, named custom presets and favorites, mini interface, bundled fonts, automated tests.

## Folder Structure
```text
SonicBoost-Pro/
├── manifest.json       # MV3 extension manifest
├── background.js       # Service worker (tab state, shortcuts, offscreen lifecycle)
├── offscreen.html      # Offscreen host page
├── offscreen.js        # Web Audio API processing engine
├── popup.html          # Popup markup
├── popup.css           # Dark-mode popup styling
├── popup.js            # Popup UI controls & messaging
├── README.md           # Documentation
├── PRIVACY.md          # Privacy policy
└── icons/
    ├── icon.svg        # Vector source logo
    ├── icon16.png      # Toolbar icon (16×16)
    ├── icon48.png      # Extensions page icon (48×48)
    └── icon128.png     # Chrome Web Store icon (128×128)
