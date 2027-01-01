// JSON over stdin/stdout for callers in any language. The engine path is supplied by the launcher.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

let redactDiagnostic;
try {
  const engineUrl = new URL('./index.js', pathToFileURL(process.argv[2]));
  ({ redactDiagnostic } = await import(new URL('./diagnostics.js', engineUrl).href));
  const engine = await import(engineUrl.href);
  process.stdin.setEncoding('utf8');
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const request = JSON.parse(input);
  if (!request || request.protocol !== 1) throw new Error('Expected protocol 1');
  let result;
  if (request.operation === 'validate') {
    result = engine.validateWorkflow(request.workflow);
  } else if (request.operation === 'compose') {
    result = engine.composeWorkflow(request.brief);
  } else if (request.operation === 'render' || request.operation === 'generate') {
    const options = request.options || {};
    if (typeof options.output !== 'string' || !options.output) throw new Error('An output MP4 path is required');
    const allowed = ['output', 'timeout', 'headed', 'storageState', 'tempRoot', 'workDir', 'resume'];
    for (const key of Object.keys(options)) if (!allowed.includes(key)) throw new Error('Unknown option: ' + key);
    result = request.operation === 'generate'
      ? await engine.createVideoFromBrief(request.brief, options)
      : await engine.createVideo(request.workflow, options);
  } else if (request.operation === 'version') {
    const pkg = JSON.parse(await readFile(new URL('../package.json', pathToFileURL(process.argv[2])), 'utf8'));
    result = { engine: pkg.version };
  } else throw new Error('Unknown operation');
  process.stdout.write(JSON.stringify({ protocol: 1, ok: true, result }) + '\n');
} catch (error) {
  process.stdout.write(JSON.stringify({ protocol: 1, ok: false,
    error: { message: redactDiagnostic ? redactDiagnostic(error.message) : 'Local engine could not be loaded.' } }) + '\n');
  process.exitCode = 1;
}
