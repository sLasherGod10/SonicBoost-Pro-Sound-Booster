# SonicBoost Pro 1.0.0 (Chrome 116+)

A sound booster for the speakers as a Chrome extension.

## Install
1. Unzip. 2. Open chrome://extensions. 3. Turn on Developer mode. 4. Load unpacked, select the SonicBoost-Pro folder.
Click the icon on a tab that is playing audio, then Enable boost. Shortcuts: chrome://extensions/shortcuts.

## Limits
- Chrome pages and some protected media cannot be captured. DRM is not bypassed.
- Chrome may not allow true fullscreen while a tab is captured; press F11 as a workaround.
- Peak protection reduces clipping but cannot guarantee safety for hearing or speakers.
- Profiles apply when you enable boost, not automatically on page load.

## Not included in this version
Visualizer, separate dashboard and settings pages, listing of unboosted audible tabs and favicons, settings import/export, factory reset, themes, temporary boost, named custom presets and favorites, mini interface, bundled fonts, automated tests.

## Test checklist (none run in Chrome yet)
- [ ] 0, 100, 300, 600% on YouTube
- [ ] Close popup: audio continues, no echo
- [ ] Disable boost: normal audio returns
- [ ] Two tabs controlled separately; close one
- [ ] Refresh and navigate a boosted tab
- [ ] Netflix, Prime Video, Spotify Web
- [ ] Fullscreen and 1 hour playback; check dropped frames, CPU and memory (Shift+Esc)
- [ ] Keyboard shortcuts

## Chrome Web Store
Register a developer account, zip the folder contents (manifest.json at the root), upload in the Developer Dashboard, add screenshots and a description, justify each permission, publish PRIVACY.md at a public URL, submit for review.
