# Roadmap

## V1 — local workflow-to-video

- npm CLI and JavaScript API
- Editable browser recordings and deterministic JSON workflows
- Local speech, target highlighting, MP4 and timed SRT/embedded subtitles
- Optional Gemini draft planning, separate from execution
- Temporary screenshot/audio cleanup and regression tests

## V2 — better local authoring

- Optional local language-model adapter (for example llama.cpp), using user-selected open-weight models whose licenses permit the intended use. Keep large model downloads opt-in, report hardware requirements, and retain the no-model workflow path.
- Inspect application controls across steps to ground natural-language plans, with explicit review before replay. A smaller local model may be less reliable than a hosted model; measure completion and selector accuracy.
- Improve recording of dynamic pages, frames, popups, keyboard navigation, and custom controls.
- Opt-in local neural voices with clear model licenses and resource costs.
- Burned captions, chapter cards, cursor motion, and optional zoom.
- Cancellation that cleans up gracefully, resumable rendering, and stronger privacy controls.
- Publish to npm once a maintainer configures package ownership and release authentication. Add a Python wrapper only if demand justifies maintaining another distribution.

The current recorder and manual workflow format already avoid Gemini entirely. V2 aims to make free-text planning local as well; it will not make large local models lightweight.
