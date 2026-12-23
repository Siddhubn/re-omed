# Third-party components

Required components are locally executable open-source software. No hosted inference service is used.

| Component | Purpose | License | Source |
| --- | --- | --- | --- |
| Kokoro | Local neural speech model | Apache-2.0 | https://github.com/hexgrad/kokoro |
| Kokoro 82M ONNX | Quantized speech weights | Apache-2.0 | https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX |
| Transformers.js | Local model loading | Apache-2.0 | https://github.com/huggingface/transformers.js |
| ONNX Runtime | CPU inference | MIT | https://github.com/microsoft/onnxruntime |
| Phonemizer | Text phonemes | Apache-2.0 | https://github.com/xenova/phonemizer.js |
| eSpeak NG | Optional lightweight speech and phonemes | GPL-3.0-or-later | https://github.com/espeak-ng/espeak-ng |
| Playwright | Browser automation | Apache-2.0 | https://github.com/microsoft/playwright |
| Chromium | Browser engine | BSD-style and third-party notices | https://chromium.googlesource.com/chromium/src/ |
| ffmpeg-static | Platform binary installer | GPL-3.0-or-later | https://github.com/eugeneware/ffmpeg-static |
| FFmpeg builds | Video and audio encoding | Build-dependent LGPL/GPL | https://ffmpeg.org/download.html |

Six unmodified Kokoro voice packs are bundled in `voices/` with their Apache license and notice. The local inference adapter follows the kokoro-js model interface. The model files are downloaded from a pinned revision and verified against SHA-256 hashes in `src/speech-model.js`. The model card describes the weights and available voices. Review upstream notices and license terms when redistributing binaries or model files. If you redistribute a preinstalled FFmpeg bundle, satisfy corresponding-source obligations for the exact builds. `RE_OMED_FFMPEG` can select a compatible local build.
