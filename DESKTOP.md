# Native desktop captures

Native capture is optional. The image workflow still accepts screenshots from any platform. The adapters run local operating system tools and do not upload the screen.

```sh
re-omed desktop windows
re-omed desktop controls --window WINDOW_ID
re-omed desktop capture --window WINDOW_ID -o first.png
```

Review each PNG before rendering. Build `captures.json` as an array of `{ "file": "first.png", "narration": "Open the settings window." }` entries, then run:

```sh
re-omed desktop workflow captures.json -o workflow.json
re-omed run workflow.json -o walkthrough.mp4
```

The workflow uses `source: "images"`, so narration, video, subtitles, source image preservation, and cleanup follow the existing image renderer. Captures are saved at the path you choose and are never overwritten. The adapter reports available windows and accessibility labels for review. It does not click controls or infer a workflow from them.

| System | Window listing | Capture | Accessibility labels |
| --- | --- | --- | --- |
| Linux X11 | `wmctrl` | ImageMagick `import` | Optional `python3-pyatspi` and AT-SPI session |
| macOS | CoreGraphics through `swift` | `screencapture` | System Events through `osascript` |
| Windows | PowerShell process window handles | PowerShell with `System.Drawing` and `user32.dll` | UI Automation through PowerShell |

Linux users need the open source `wmctrl` and ImageMagick tools installed locally, an X11 session, and access to the target window. Wayland compositors may block X11 capture. macOS users need Swift command line tools and Screen Recording permission. Accessibility labels need Accessibility permission for System Events. Windows desktop sessions need PowerShell and permission to view the selected window. Protected windows or secure desktops may produce blank captures. Adapter availability is checked before use and permission failures are reported. The macOS and Windows adapters use operating system APIs. The Linux adapters use open source system packages that users install separately.

Screenshots may contain private information. Keep captures and generated workflows in a private directory, redact them before sharing, and delete them when finished. The source screenshots are kept when the video is complete. The platform adapters are loaded only when `desktop` commands or the Node desktop API are used.
