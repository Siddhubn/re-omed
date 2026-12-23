# re-omed

[![re-omed — Your application's UI. A walkthrough anyone can follow.](docs/assets/social.svg)](https://siddhubn.github.io/re-omed/)

**Turn your web application’s UI into narrated walkthrough videos. Locally.**

[Website](https://siddhubn.github.io/re-omed/) · [Language integrations](INTEGRATION.md) · [npm](https://www.npmjs.com/package/re-omed) · [PyPI](https://pypi.org/project/re-omed/) · [Releases](https://github.com/Siddhubn/re-omed/releases) · [Support](SUPPORT.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

[![Tests](https://github.com/Siddhubn/re-omed/actions/workflows/test.yml/badge.svg)](https://github.com/Siddhubn/re-omed/actions/workflows/test.yml)
[![Pages](https://github.com/Siddhubn/re-omed/actions/workflows/pages.yml/badge.svg)](https://github.com/Siddhubn/re-omed/actions/workflows/pages.yml)
[![License: GPL v3 or later](https://img.shields.io/badge/license-GPL--3.0--or--later-red)](LICENSE)

Record a workflow in your own web application: update a profile, manage inventory, publish content, configure a dashboard, or create a ticket. The engine uses browser UI selectors and contains no ticket-specific automation. The ticket app is only a bundled example, alongside an independent profile-settings demo. Review the generated workflow, then replay it to produce an MP4 with highlighted targets, spoken instructions, and synchronized subtitles. You can also write workflows directly or import the JavaScript API.

No subscription, account, API key, hosted rendering, or free-tier service is required. Playwright captures the browser, bundled eSpeak-NG generates speech, and FFmpeg assembles the video. Gemini is an optional draft-writing helper, never a rendering dependency.

## Quick start

Requires Node.js 22 or newer and a supported desktop operating system.

```sh
npm install -g re-omed
re-omed setup
re-omed demo
```

Open `demo.mp4` in a video player such as VLC. It contains a complete ticket-creation and status-update tutorial. Enable the subtitle track if your player does not enable it automatically. `demo.srt` is also provided for editing or uploading captions separately.

The package is available on the [npm registry](https://www.npmjs.com/package/re-omed). Alternatively, install a release archive from GitHub with `npm install -g ./re-omed-0.1.2.tgz`.

Try a completely different interface with `re-omed demo --example profile -o profile.mp4`. Both demonstrations run through the same general-purpose engine. This release supports web applications with the interactions listed below; it does not automate native desktop or mobile apps.

## Make your own walkthrough

```sh
re-omed record --url http://localhost:3000 -o ticket.json
# Perform the task in the browser, then close its window.
# Review ticket.json: adjust narration, selectors, and any sensitive values.
re-omed validate ticket.json
re-omed run ticket.json -o ticket-tutorial.mp4
```

Both recording and replay perform real actions against your application. Use a demonstration account with resettable data: recording and replaying a create-ticket task creates two tickets. The recorder captures ordinary main-frame buttons, links, text fields, selects, and Enter presses. It generates basic narration from labels; edit it to tell a better story. Password fields use `${RE_OMED_PASSWORD}` placeholders and are masked. Other typed values are stored in the workflow, so review them before sharing it.

Prefer stable element IDs or `data-testid` attributes. Generated structural selectors can change when your application changes. Popups, iframes, drag-and-drop, uploads, custom canvas widgets, closed shadow roots, and complex keyboard interactions are outside the V1 recorder's supported scope. CAPTCHA and MFA require an already authenticated test session.

If you prefer to write steps yourself:

```sh
re-omed init -o workflow.json
# Set the URL and selectors to match your application.
re-omed run workflow.json -o tutorial.mp4
```

## Workflow format

```json
{
  "title": "Create a ticket",
  "url": "http://localhost:3000",
  "voice": "en-us",
  "speed": 155,
  "viewport": { "width": 1280, "height": 720 },
  "mask": [".customer-email"],
  "steps": [
    { "action": "click", "selector": "#new-ticket", "narration": "Click New ticket.", "expect": "#title" },
    { "action": "fill", "selector": "#title", "value": "Example request", "narration": "Give your ticket a title." },
    { "action": "click", "selector": "#save", "narration": "Save your ticket.", "expect": "#success" },
    { "action": "screenshot", "narration": "Your ticket is ready." }
  ]
}
```

| Action | Fields | Behavior |
| --- | --- | --- |
| `click` | `selector` | Highlight and capture the target, then click |
| `fill` | `selector`, `value` | Capture the field, then replace its value |
| `select` | `selector`, `value` | Select a native dropdown option by value |
| `press` | `selector`, `value` | Send a key such as `Enter` |
| `wait` | `ms` | Wait up to 30 seconds before capturing |
| `screenshot` | — | Capture the current page without changing it |

Every step needs `narration`. An optional `expect` selector waits for a visible result after the action. Playwright waits for target elements and click actionability. Add `expect` for asynchronous application updates; add a final `screenshot` to show the completed result. Videos use still frames, not screen recordings of animations.

Use Playwright selectors such as `#save`, `[data-testid="save"]`, or `role=button[name="Save"]`. Selectors should match exactly one target. `fill` supports environment placeholders such as `${DEMO_EMAIL}`. Voice identifiers are eSpeak voices, for example `en-us`, `en-gb`, or `hi`. Narration is lightweight synthetic speech, not a neural studio voice.

## Use as a dependency

### Python distribution

The Python distribution provides the same CLI through a Python entry point. It requires Python 3.9+, Node.js 22+, and npm. Install it from PyPI or build it from the repository root.

```sh
python -m pip install re-omed
re-omed setup
re-omed demo
```

The first CLI invocation installs the bundled JavaScript engine in the user cache. See [PYPI.md](PYPI.md) for Python installation details. The [language-neutral JSON interface](INTEGRATION.md) works with any language that can launch a process, including Go, Java, C#, and JavaScript.

```sh
npm install re-omed
npx re-omed setup
```

```js
import { createVideo } from 're-omed';
import { readFile } from 'node:fs/promises';

const workflow = JSON.parse(await readFile('ticket.json', 'utf8'));
const result = await createVideo(workflow, {
  output: 'ticket.mp4',
  timeout: 15000,
  onProgress: ({ step, total }) => console.log(`${step}/${total}`),
});
console.log(result.video, result.subtitles);
```

Other options: `headed: true`, `storageState: 'auth.json'`, and `tempRoot` pointing to an existing temporary directory. `validateWorkflow` is also exported. Python applications can invoke the CLI through `subprocess` using the Python distribution described above.

For authenticated applications, create a Playwright storage-state file using your application's test login procedure, then use `re-omed run ticket.json --auth auth.json`. The recorder accepts the same option. Keep authentication files out of source control. Mask selectors hide matching elements in captured images, not in the application, workflow text, or narration. Narration must not contain secrets.

## Optional natural-language planning

```sh
# Set GEMINI_API_KEY in your environment, then:
re-omed plan --url http://localhost:3000 \
  --event "Create a ticket and change its status to In progress" \
  --context selectors.txt --model YOUR_AVAILABLE_MODEL -o draft.json
re-omed validate draft.json
# Review the draft before replaying it.
re-omed run draft.json -o tutorial.mp4
```

`selectors.txt` should describe the relevant screens, buttons, and actual selectors. The helper sends only your URL, event, and supplied context to Gemini; it does not inspect your browser or send screenshots or cookies. A natural-language request alone cannot reliably identify controls in an arbitrary application. Generated selectors and steps need review. No generated JavaScript is executed.

The default model is `gemini-2.5-flash-lite`; use `--model` for a model available to your account. Model availability, pricing, quotas, and free access are controlled by Google. This project does not promise that any Gemini model is free. The adapter follows Google's [structured-output API documentation](https://ai.google.dev/gemini-api/docs/structured-output). Live API testing requires your key; automated tests mock the provider.

## Installation size, platforms, and offline use

- The application source is small; installed video and browser engines are not. In the Linux development environment the npm dependencies occupied approximately **115 MB**, and Playwright additionally downloaded approximately **342 MB** of compressed browser and support archives. Extracted browser storage is larger. Allow around 1 GB of disk space plus working space for longer videos.
- eSpeak's JavaScript/WASM and voice data are installed with the package. FFmpeg is downloaded by `ffmpeg-static` during npm installation. Chromium is downloaded once by `re-omed setup`. Initial setup needs internet access; rendering a local application works offline afterward.
- Target platforms are Windows, macOS, and mainstream glibc Linux supported by [Playwright](https://playwright.dev/docs/browsers) and [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static). Linux x64 is locally verified; the CI matrix also checks Windows and macOS. This is not a promise of support for every CPU, Linux distribution, mobile OS, or browser-only environment.
- Minimal Linux/CI images may need `npx playwright install-deps chromium` and administrator access for OS libraries. Recording requires a desktop display; rendering is headless by default.
- Set `RE_OMED_FFMPEG` to an existing compatible FFmpeg executable if needed. It must support H.264, AAC, and MP4 `mov_text` subtitles. For controlled installations, pre-provision dependency archives and Playwright browser caches for the target OS. There is no hosted runtime or license server.

## Outputs and cleanup

Each step captures a viewport-sized screenshot before performing its action, highlights its target, and generates narration. Frame duration comes from the actual speech duration plus a short pause. FFmpeg combines the frames and audio into H.264/AAC MP4 and adds selectable subtitles. Caption timing is also exported as SRT; captions are not burned into the image.

Screenshots and WAV files are deleted after each segment renders. The isolated temporary directory, including video segments, is removed on success and handled failures. Partial final outputs are removed on failure. Existing MP4/SRT files are never overwritten. Abrupt termination (power loss, forced kill, or Ctrl+C) can leave temporary `re-omed-*` directories in your OS temp folder; remove those when no render is running. File deletion is ordinary filesystem deletion, not secure erasure.

## Development

```sh
git clone https://github.com/Siddhubn/re-omed.git
cd re-omed
npm ci
node src/cli.js setup
npm test
npm run test:e2e
npm run test:site
npm pack
```

Unit tests cover workflow validation, subtitle timing, local speech, and the mocked planner. Integration tests run independent ticket and profile-settings workflows, decode its media streams, extract and check every subtitle cue, and verify cleanup on success and failure. No cloud credentials are used by tests. Website checks cover responsive layouts, copy buttons, local assets, and video captions. See [CONTRIBUTING.md](CONTRIBUTING.md), [ROADMAP.md](ROADMAP.md), and [RELEASING.md](RELEASING.md).

## License

GPL-3.0-or-later. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md). All required runtime components are open source. You can use the tool without paying for an API or service; your own hardware and application hosting remain your responsibility.
