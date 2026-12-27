# Changelog

## 0.3.0 — 2026-12-28

- Add focus zoom, pointer guidance, and chapter cards to browser and image walkthroughs.
- Add portable bundles with Node.js, Chromium, and the local speech model for the current platform.
- Add cancellation and resumable rendering with verified clips and source checks.
- Add local browser inspection that creates review-gated workflow drafts.
- Add an optional, checksum-verified Spanish Kokoro voice pack with offline rendering.
- Add optional native desktop window capture adapters and image workflow export.
- Refresh the featured expense approval video using the current renderer, chapter cards, and visible captions.

## 0.2.1 — 2026-12-23

- Feature the 14-step expense approval walkthrough with local neural narration and visible captions.
- Make expense the default CLI demo while retaining ticket and profile examples.
- Update the website video, transcript, caption track, and product documentation.

## 0.2.0 — 2026-12-23

- Add local Kokoro neural narration, voice previews, and checksum-verified model setup.
- Add guided briefs, local composition, and screenshot-based rendering for other platforms.
- Split long subtitles into readable cues and refresh the narrated product demo.
- Replace hosted Gemini planning with local brief composition. Existing plain-text planning contexts must be converted to JSON briefs.
- Extend the JavaScript, Python, and JSON interfaces with compose and generate operations.

## 0.1.2 — 2026-12-23

- Add the Python distribution and a language-neutral JSON process interface with Python, Go, Java, C#, and JavaScript examples.

- Publish the Node.js package to npm and document global and dependency installation.

## 0.1.1 — 2026-12-23

- Launch a red, white, and black GitHub Pages product site using the shared Depthsphere showcase template.
- Add a second, independent profile-settings demonstration and a real-browser regression test for it.
- Add `re-omed demo --example profile`; ticket remains the default example.
- Make `init` application-neutral and add `--version` for support reports.
- Clarify that the engine is general-purpose for supported web UI interactions and does not contain ticket-specific automation.
- Add support, security, community, and release documentation; issue forms and a pull request template.

## 0.1.0 — 2026-12-22

- First public release: workflow validation, browser recording, highlighted screenshots, local narration, MP4 assembly, embedded subtitles, and SRT export.
- Add CLI, JavaScript API, TypeScript declarations, optional Gemini draft planning, and an offline ticket demo.
- Delete temporary screenshots and audio on success and handled failures; preserve existing output files.
- Verify the archive installation and 18 tests locally, plus Node 22/24 CI on Linux and Windows. macOS CI was queued when the release was prepared.
