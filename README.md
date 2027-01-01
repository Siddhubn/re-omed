# re-omed

[![re-omed product website](docs/assets/social.svg)](https://siddhubn.github.io/re-omed/)

**Turn a filled walkthrough brief into a narrated video with captions, locally.**

[Website](https://siddhubn.github.io/re-omed/) · [Watch the demo](docs/assets/expense-demo.mp4) · [npm](https://www.npmjs.com/package/re-omed) · [PyPI](https://pypi.org/project/re-omed/) · [Language integrations](INTEGRATION.md) · [Contributing](CONTRIBUTING.md)

[![Tests](https://github.com/Siddhubn/re-omed/actions/workflows/test.yml/badge.svg)](https://github.com/Siddhubn/re-omed/actions/workflows/test.yml)
[![Python](https://github.com/Siddhubn/re-omed/actions/workflows/python.yml/badge.svg)](https://github.com/Siddhubn/re-omed/actions/workflows/python.yml)

re-omed captures web interfaces through Playwright or turns supplied screenshots from any platform into videos. Kokoro generates neural narration on your CPU. FFmpeg assembles MP4 and subtitle tracks. No account, API key, paid service, hosted inference, or free-tier quota is required.

## New in 0.3.0

The [refreshed expense approval video](docs/assets/expense-demo.mp4) shows chapter cards, focus zoom, pointer guidance, local narration, and captions. You can also [resume an interrupted render](RESUME.md), [draft steps from a browser page](INSPECT.md), [install a Spanish voice pack](VOICES.md), [capture desktop windows locally](DESKTOP.md), or [build a portable bundle](BUNDLES.md). These paths use the same workflow and video engine.

## Install

Node.js 22+ and npm are required. Python 3.9+ is also required for the Python distribution.

```sh
npm install -g re-omed
re-omed setup
re-omed demo
```

The default demo recreates the [expense approval walkthrough](https://siddhubn.github.io/re-omed/#demo), with 14 narrated steps, chapter cards, focus guidance, and visible captions. The video was refreshed for version 0.3.0. It may take several minutes to render. Use `re-omed demo --example ticket` or `--example profile` for shorter examples.

Or install inside a Node project with `npm install re-omed`. Use `npx re-omed setup` and `npx re-omed generate brief.json`.

```sh
python -m pip install re-omed
re-omed setup
```

Setup downloads Chromium and a pinned, checksum-verified public Kokoro model. Allow several GB for dependencies, browser, model, and working files. The model is approximately 92 MB. The CPU runtime and voice packs add substantial installation size. After setup, rendering can run offline when the target application is local.

## Optional portable bundle

After `re-omed setup`, run `re-omed bundle -o ./re-omed-portable` to create a directory that includes Node.js, the local model, Chromium, and dependencies for the current operating system and CPU architecture. It runs after extraction without a separate Node.js or npm install. Bundles are large. The development Linux bundle was about 1.8 GB. See [BUNDLES.md](BUNDLES.md) for setup, offline use, and platform limits.

## Fill a template and generate

```sh
re-omed init --brief -o brief.json
# Edit the URL, selectors, instructions, details, and outcomes.
re-omed compose brief.json -o workflow.json
# Review the generated steps before running real actions.
re-omed generate brief.json -o walkthrough.mp4
```

A brief describes the goal and the actual controls in your application.

```json
{
  "title": "Update preferences",
  "url": "http://localhost:3000",
  "goal": "update your preferences",
  "audience": "new users",
  "voice": "af_heart",
  "steps": [
    {
      "action": "click",
      "selector": "#settings",
      "instruction": "Select Settings",
      "detail": "This opens your account preferences",
      "outcome": "The available options appear",
      "expect": "#preferences"
    }
  ],
  "summary": "Your preferences are ready to review"
}
```

The composer uses the supplied details and selectors. It does not guess controls or require an AI service. `compose` saves an editable workflow. `generate` renders the brief directly. Use a demo account because actions are performed against the real application.

### Desktop, mobile, and other interfaces

For platforms without a browser UI, supply screenshots captured by your application or another local process.

```sh
re-omed init --images -o image-brief.json
# Set file paths and narration details in the template.
re-omed generate image-brief.json -o desktop.mp4
```

```json
{
  "title": "Desktop settings",
  "source": "images",
  "steps": [
    {
      "action": "image",
      "file": "./screenshots/settings.png",
      "region": { "x": 100, "y": 80, "width": 220, "height": 60 },
      "instruction": "Open Settings",
      "detail": "The preferences are grouped in this panel"
    }
  ]
}
```

Images are fitted to the viewport with padding. Optional `region` coordinates refer to the fitted output viewport. Paths resolve from the process working directory. Redact sensitive information in source images beforehand. Original images are preserved. Optional desktop adapters can capture a selected window for review. See [DESKTOP.md](DESKTOP.md) for platform tools and permissions.

## Voices

`af_heart` is the default English neural voice. Preview alternatives locally.

```sh
re-omed voices
re-omed preview-voice --voice bf_emma -o emma.wav
re-omed preview-voice --voice af_nicole --text "Welcome to the dashboard." -o nicole.wav
```

Supported neural voices include `af_heart`, `af_bella`, `af_nicole`, `bf_emma`, `am_michael`, and `bm_george`. Set `voice` and optionally `speed` in the workflow or brief. Speed defaults to 145 and accepts 80–300, scaled from the eSpeak words-per-minute convention. English is supported by the curated neural voices.

For Spanish narration, run `re-omed install-voice ef_dora`, then set `"voice": "ef_dora"` and provide Spanish text. The optional pack is about 510 KiB and synthesis works offline after installation. See [VOICES.md](VOICES.md) for language metadata, previews, and licenses.

For lightweight synthesis or other eSpeak languages, set `"speechEngine": "espeak", "voice": "hi"`. Use `re-omed setup --browser-only` to skip the neural model download. Legacy eSpeak voice names remain supported. Existing `en-us` and `en-gb` workflows now use the corresponding default neural voices unless `speechEngine` is explicitly set to `espeak`.

## Browser workflows

```sh
re-omed record --url http://localhost:3000 -o workflow.json
# Perform the task, close the browser, and review the saved workflow.
re-omed validate workflow.json
re-omed run workflow.json -o walkthrough.mp4
```

To begin from a visible page rather than writing every selector, run `re-omed inspect --url http://localhost:3000 --goal "click Settings then click Save" -o draft.json`. It creates a local, review-gated draft and reports ambiguous or hidden controls. See [INSPECT.md](INSPECT.md) for supported goal phrases and how to approve the draft.

Supported actions are `click`, `fill`, `select`, `press`, `wait`, and `screenshot`. Use stable Playwright selectors such as `#save` or `role=button[name="Save"]`. Add `expect` to wait for a visible result. Recording supports ordinary main-frame controls. Popups, iframes, drag-and-drop, uploads, and complex canvas controls need manual workflows or supplied images.

Use `--auth auth.json` for a Playwright storage state. Password fields in recordings are masked and use `${RE_OMED_PASSWORD}` placeholders. Other values are stored in the workflow. Review workflows before sharing or replaying. Browser `mask` selectors hide matching elements in captures. Never put secrets in narration.

For long renders, add `--work-dir .re-omed-work`. After Ctrl+C, run the same command with `--resume` to reuse verified completed clips. See [RESUME.md](RESUME.md) for API use, cleanup, and browser replay precautions.

## Integrate

```js
import { createVideoFromBrief, composeWorkflow, createVideo } from 're-omed';
import { readFile } from 'node:fs/promises';

const brief = JSON.parse(await readFile('brief.json', 'utf8'));
const result = await createVideoFromBrief(brief, { output: 'walkthrough.mp4' });
console.log(result.video, result.subtitles);
// Alternatively, review composeWorkflow(brief) before calling createVideo.
```

The [JSON process interface](INTEGRATION.md) works from Python, Go, Java, C#, JavaScript, and other languages. Python also exports `re_omed.api.generate` and `compose`. TypeScript declarations ship with the npm package.

## Output and privacy

Each frame has local narration and selectable MP4 subtitles, plus an SRT file. Steps that target browser controls or image regions now include a gentle focus zoom and a pointer glide toward the target. These overlays are rendered into the video and do not change the source application. Set `chapter` on a step to show a two-second title card before that step, for example `"chapter": "Review the request"`. Long captions are split into readable cues with approximate text-proportional timing. Screenshots and audio intermediates are removed after each segment and temporary directories are removed on success or handled failure. With `--work-dir`, completed clips remain after cancellation and are removed on success. Existing output files are protected. Forced termination can leave temporary directories. Source images are never deleted.

CLI and JSON bridge errors redact URLs and common credential fields before printing them. Workflow files still contain the exact URL needed for replay; keep them private when the URL carries authentication data.

Setup accesses public download hosts. Rendering can access your target application and its resources. Intel macOS uses the portable WebAssembly speech backend. Other supported platforms use native CPU inference. Set `RE_OMED_SPEECH_BACKEND=wasm` to force the portable backend. Set `RE_OMED_MODEL_DIR` to a pre-provisioned model directory for offline installations. Run `re-omed setup --speech-only` to verify or populate it. The model revision and SHA-256 hashes are in `src/speech-model.js`.

## Development

```sh
npm ci
node src/cli.js setup
npm test
npm run test:e2e
npm run test:site
PYTHONPATH=python python -m unittest discover -s test -p '*_test.py'
```

Python tests need the bundled engine installed in the user cache. CI tests Linux, Windows, and Intel macOS. See [RELEASING.md](RELEASING.md), [ROADMAP.md](ROADMAP.md), and [THIRD_PARTY.md](THIRD_PARTY.md).

GPL-3.0-or-later. See [LICENSE](LICENSE). Your hardware, application hosting, and operating system remain your responsibility.
