import { cp, chmod, copyFile, mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { modelDirectory, verifySpeech } from './speech-model.js';
import { run } from './media.js';

/** Build a directory that can run on the same operating system and CPU architecture. */
export async function createPortableBundle(destination) {
  const output = resolve(destination);
  try { await stat(output); throw new Error('Bundle destination already exists: ' + output); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  await verifySpeech();
  const browserRoot = process.env.PLAYWRIGHT_BROWSERS_PATH || (
    process.platform === 'win32' ? join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ms-playwright')
      : process.platform === 'darwin' ? join(homedir(), 'Library', 'Caches', 'ms-playwright')
        : join(homedir(), '.cache', 'ms-playwright'));
  const revision = chromium.executablePath().split(sep).find(part => /^chromium-\d+$/.test(part))?.split('-').at(-1);
  if (!revision) throw new Error('Could not identify the installed Chromium revision.');
  const browserDirs = [`chromium-${revision}`, `chromium_headless_shell-${revision}`];
  const present = await readdir(browserRoot);
  if (browserDirs.some(name => !present.includes(name))) {
    throw new Error('Chromium is missing. Run re-omed setup before bundling.');
  }
  const browser = await chromium.launch();
  await browser.close();
  await mkdir(dirname(output), { recursive: true });
  const staging = await mkdtemp(join(dirname(output), '.re-omed-bundle-'));
  try {
    await copyFile(fileURLToPath(new URL('../package.json', import.meta.url)), join(staging, 'package.json'));
    const npmCli = process.platform === 'win32' ? join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js') : join(dirname(dirname(process.execPath)), 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js');
    const npmCommand = await stat(npmCli).then(() => process.execPath, () => process.platform === 'win32' ? null : 'npm');
    if (!npmCommand) throw new Error('npm CLI was not found next to Node.js. Run bundling from a standard Node.js installation.');
    const npmPrefix = npmCommand === process.execPath ? [npmCli] : [];
    await run(npmCommand, [...npmPrefix, 'pack', '--pack-destination', staging], { cwd: fileURLToPath(new URL('../', import.meta.url)) });
    const archives = (await readdir(staging)).filter(name => name.endsWith('.tgz'));
    if (archives.length !== 1) throw new Error('Expected one package archive');
    await run(npmCommand, [...npmPrefix, 'install', '--prefix', staging, '--no-audit', '--no-fund', '--no-save', join(staging, archives[0])]);
    await rm(join(staging, archives[0]));
    await rm(join(staging, 'package.json'));
    await copyFile(process.execPath, join(staging, process.platform === 'win32' ? 'node.exe' : 'node'));
    await cp(modelDirectory(), join(staging, 'model'), { recursive: true });
    for (const name of browserDirs) await cp(join(browserRoot, name), join(staging, 'browsers', name), { recursive: true });
    if (process.platform === 'win32') {
      await writeFile(join(staging, 're-omed.cmd'), '@echo off\r\nset "RE_OMED_MODEL_DIR=%~dp0model"\r\nset "PLAYWRIGHT_BROWSERS_PATH=%~dp0browsers"\r\n"%~dp0node.exe" "%~dp0node_modules\\re-omed\\src\\cli.js" %*\r\n');
    } else {
      await writeFile(join(staging, 're-omed'), '#!/bin/sh\nROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)\nRE_OMED_MODEL_DIR="$ROOT/model" PLAYWRIGHT_BROWSERS_PATH="$ROOT/browsers" exec "$ROOT/node" "$ROOT/node_modules/re-omed/src/cli.js" "$@"\n');
      await chmod(join(staging, 're-omed'), 0o755);
      await chmod(join(staging, 'node'), 0o755);
    }
    await writeFile(join(staging, 'README.txt'), `re-omed portable bundle for ${process.platform}/${process.arch}\nRun ./re-omed --help or re-omed.cmd --help from this directory.\nThis bundle includes Node.js, Chromium, the speech model, and npm dependencies.\nIt is intended for the same operating system and CPU architecture.\n`);
    await rename(staging, output);
    return output;
  } catch (error) { await rm(staging, { recursive: true, force: true }); throw error; }
}
