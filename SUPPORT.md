# Support

Start with the [README](README.md), [product website](https://siddhubn.github.io/re-omed/), and `re-omed --help`.

For a reproducible problem, [open a bug report](https://github.com/Siddhubn/re-omed/issues/new?template=bug_report.yml). Include the package version, Node version, OS, command, and a minimal workflow using fictional data. For questions or feature ideas, use the other issue templates. Support is community-based, with no guaranteed response time.

## Common issues

| Problem | What to check |
| --- | --- |
| Browser executable missing | Run `re-omed setup` after installing or upgrading. |
| Missing Linux libraries | Run `npx playwright install-deps chromium` from a local project with Playwright installed. This may need administrator access. |
| Cannot open the recorder | Recording needs a desktop display. Headless servers can render an existing workflow. |
| Selector times out | Check the URL, authentication, visibility, unique selectors, and whether the control is in a frame or popup. Add `expect` for asynchronous results. |
| Output already exists | Choose a new `-o` path. Both the MP4 and corresponding SRT must be unused. |
| Captions are not visible | Enable the subtitle track in your player or use the SRT sidecar. V1 does not burn captions into frames. |
| Duplicate records after replay | Recording and replay both change the application. Reset demo data before replaying a creation workflow. |
| Voice sounds robotic | V1 uses small local eSpeak voices. Neural voices are a roadmap item. |
| Gemini draft has incorrect selectors | Supply UI selectors in the context file and review the draft. Recording or writing steps requires no model. |
| Browser download blocked | Install browser dependencies on an allowed network or provision compatible Playwright browser caches for that OS. |

For vulnerabilities, use the private route in [SECURITY.md](SECURITY.md), not a public support issue.
