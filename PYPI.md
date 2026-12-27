# re-omed

Generate narrated walkthrough videos and subtitles from web application workflows. Record the UI, review the workflow, and render locally. No API key is required.

## Python installation

Install **Python 3.9+**, **Node.js 22+**, and **npm**. Then run the following commands once.

```sh
pip install re-omed
re-omed setup
re-omed demo
```

The Python package provides the `re-omed` command, `python -m re_omed`, and the language-neutral `re-omed-api` JSON command. On first use, the command installs the bundled JavaScript engine and its open-source npm dependencies in your user cache. It needs internet access for this installation and for downloading Chromium and the pinned Kokoro model with `re-omed setup`. Subsequent local renders can run offline. Browser and video engines require substantial disk space.

## Your application

```sh
re-omed record --url http://localhost:3000 -o workflow.json
# Perform the task, close the browser, and review the saved workflow.
re-omed validate workflow.json
re-omed run workflow.json -o walkthrough.mp4
```

The engine supports ordinary web UI controls. For other interfaces, provide screenshots. Optional local desktop adapters can capture selected windows on Linux, macOS, and Windows when their system tools and permissions are available. See the repository's desktop guide. Recording and replay perform real actions, so use a demonstration account. The output includes an MP4 and an SRT file. Temporary captures are removed after rendering or handled failures.

The default `re-omed demo` renders the refreshed 14-step expense approval walkthrough with chapter cards and visible captions. Use `re-omed demo --example ticket` or `--example profile` for shorter examples. Run `re-omed --help` for options. Browser inspection can draft reviewable steps, long renders can resume, and an optional Spanish voice pack can be installed explicitly. These features require no API key.

Set `RE_OMED_CACHE` to choose the engine cache directory. The Python distribution uses the same engine as the npm package. Node.js and npm remain runtime requirements.

Read the [full documentation](https://github.com/Siddhubn/re-omed#readme), [website](https://siddhubn.github.io/re-omed/), and [license](https://github.com/Siddhubn/re-omed/blob/main/LICENSE). GPL-3.0-or-later.

## Any language

Run `re-omed-api` as a subprocess, send one protocol-1 JSON request on stdin, close stdin, and read the JSON response from stdout. See the [integration guide](https://github.com/Siddhubn/re-omed/blob/main/INTEGRATION.md) for Python, JavaScript, Go, Java, and C# examples. Python callers can also import `re_omed.api`.

## Guided briefs

Run `re-omed init --brief`, fill in the template, then run `re-omed generate brief.json -o walkthrough.mp4`. For supplied desktop or mobile screenshots, use `re-omed init --images`. The Python client also exports `re_omed.api.generate` and `compose`.
