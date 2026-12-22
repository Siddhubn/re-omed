# Third-party components

The package installs these open-source components. Their licenses and notices remain in their respective npm packages. `package-lock.json` records exact dependency versions and integrity values.

| Component | Purpose | License | Upstream source |
| --- | --- | --- | --- |
| Playwright | Browser automation | Apache-2.0 | https://github.com/microsoft/playwright |
| Chromium | Browser engine downloaded by Playwright | BSD-style and third-party notices | https://chromium.googlesource.com/chromium/src/ |
| espeak-ng.js | Bundled JavaScript/WASM speech engine | GPL-3.0-or-later | https://github.com/ianmarmour/espeak-ng.js |
| eSpeak NG | Speech synthesis and voice data | GPL-3.0-or-later | https://github.com/espeak-ng/espeak-ng |
| ffmpeg-static | Platform binary installer | GPL-3.0-or-later | https://github.com/eugeneware/ffmpeg-static |
| FFmpeg builds | Video/audio encoding | Build-dependent LGPL/GPL; bundled builds include GPL codecs | https://ffmpeg.org/download.html |

The project tarball ships its own source, examples, and documentation. It does not repackage Chromium or FFmpeg binaries. Installers fetch the platform-specific binaries from their upstream distribution channels. If you redistribute a preinstalled bundle, preserve notices and satisfy corresponding-source obligations for the exact binary builds you distribute. Consult upstream build/source links, not just this table. `RE_OMED_FFMPEG` can select a separately installed compatible build.

Google Gemini is an optional external API. It is not open-source infrastructure and is not required by this package's capture, speech, subtitles, recording, or rendering features.
