# Integrate from any programming language

Install Python 3.9+, Node.js 22+ and npm, then install the package and browser.

```sh
python -m pip install re-omed
re-omed setup
```

The Python distribution installs two commands. `re-omed` is the interactive CLI. `re-omed-api` accepts one JSON request on standard input and writes one JSON response to standard output. Close stdin after sending the request. It works with any language that can start a process and read and write streams. No HTTP server, API key, or language-specific SDK is required.

The first API or CLI invocation installs the bundled engine and its npm dependencies in the user cache. Internet access is needed for that step and for browser and speech-model setup. Subsequent local rendering can run offline. The Python distribution still requires Node.js and npm on PATH.

## Protocol 1

Request operations are `validate`, `render`, `compose`, `generate`, and `version`. Compose and generate accept a `brief` object in place of `workflow`. Generate also requires `options.output`. A workflow has the same format as the [CLI workflow](README.md#workflow-format). Render requires an output path ending in `.mp4`.

```json
{
  "protocol": 1,
  "operation": "render",
  "workflow": {
    "title": "Open dashboard",
    "url": "http://localhost:3000",
    "steps": [
      {"action": "click", "selector": "#dashboard", "narration": "Open the dashboard."},
      {"action": "screenshot", "narration": "The dashboard is ready."}
    ]
  },
  "options": {"output": "dashboard.mp4"}
}
```

Success returns `{"protocol":1,"ok":true,"result":...}` and exit code 0. Validation returns the normalized workflow. Rendering returns absolute video and subtitle paths, step count, and duration in seconds. Version returns the engine version. Failure returns `{"protocol":1,"ok":false,"error":{"message":"..."}}` and a nonzero exit code. Installation or process startup failures may also write diagnostics to stderr.

Render options include `output`, `timeout` in milliseconds, `headed`, `storageState` for a Playwright authentication file, and `tempRoot` for temporary files. Paths are relative to the process working directory. Existing output files are protected. Rendering performs real actions on the target application, so use a resettable demo account. Keep credentials out of workflow files.

## Examples

Each example reads the request above from `request.json`. Use argument arrays and streams when launching processes. Avoid interpolating untrusted data into shell commands.

### Python

```python
from re_omed.api import render

result = render({
    "title": "Open dashboard",
    "url": "http://localhost:3000",
    "steps": [{"action": "click", "selector": "#dashboard", "narration": "Open the dashboard."}]
}, "dashboard.mp4")
print(result["video"])
```

### Node.js

```js
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const processResult = spawnSync('re-omed-api', [], {
  input: readFileSync('request.json'), encoding: 'utf8', maxBuffer: 10_000_000
});
if (processResult.error) throw processResult.error;
const response = JSON.parse(processResult.stdout);
if (processResult.status !== 0 || !response.ok) throw new Error(response.error?.message || processResult.stderr);
console.log(response.result);
```

### Go

```go
request, err := os.Open("request.json")
if err != nil { return err }
defer request.Close()
cmd := exec.Command("re-omed-api")
cmd.Stdin = request
output, err := cmd.Output()
if err != nil { return fmt.Errorf("render failed: %s: %w", output, err) }
fmt.Println(string(output))
```

### Java

```java
Process p = new ProcessBuilder("re-omed-api")
    .redirectInput(new File("request.json"))
    .redirectError(ProcessBuilder.Redirect.INHERIT).start();
String response = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
if (p.waitFor() != 0) throw new IOException(response);
System.out.println(response);
```

### C#

```csharp
var info = new ProcessStartInfo("re-omed-api") {
    RedirectStandardInput = true, RedirectStandardOutput = true,
    RedirectStandardError = true, UseShellExecute = false
};
using var p = Process.Start(info)!;
var errors = p.StandardError.ReadToEndAsync();
p.StandardInput.Write(await File.ReadAllTextAsync("request.json"));
p.StandardInput.Close();
var response = await p.StandardOutput.ReadToEndAsync();
await p.WaitForExitAsync();
if (p.ExitCode != 0) throw new Exception(response + await errors);
Console.WriteLine(response);
```

On Windows, launch the installed `re-omed-api.exe` from the Python environment's Scripts directory if it is not on PATH. Other languages can use the same stdin/stdout protocol through their process APIs.

## Guided briefs and screenshots

Use `re-omed init --brief` for a browser template or `re-omed init --images` for a screenshot template. Fill each step with an action and `instruction`, plus optional `detail` and `outcome`. Set `source` to `images` and use `image` actions with local `file` paths for desktop and mobile screenshots. Source files are preserved. Redact images before supplying them.

```json
{
  "protocol": 1,
  "operation": "generate",
  "brief": {
    "title": "Desktop settings",
    "source": "images",
    "steps": [
      {"action": "image", "file": "settings.png", "instruction": "Open Settings", "detail": "Review the available preferences"}
    ]
  },
  "options": {"output": "settings.mp4"}
}
```

The Python client exports `compose(brief)` and `generate(brief, output, **options)`. Node.js exports `composeWorkflow` and `createVideoFromBrief`.
