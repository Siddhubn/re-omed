import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { copyFile, rm, stat, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { resolve } from 'node:path';
import { validateWorkflow } from './workflow.js';

const execute = promisify(execFile);
const supported = new Set(['linux', 'darwin', 'win32']);

export function desktopAdapter(platform = process.platform, runner = execute) {
  if (!supported.has(platform)) throw new Error(`Desktop capture is unsupported on ${platform}. Supply screenshots with source images.`);
  const command = platform === 'linux' ? 'wmctrl' : platform === 'darwin' ? 'swift' : 'powershell.exe';
  const captureCommand = platform === 'linux' ? 'import' : platform === 'darwin' ? 'screencapture' : 'powershell.exe';
  const invoke = async (tool, args) => {
    try { return (await runner(tool, args, { timeout: 30000, maxBuffer: 4 * 1024 * 1024 })).stdout; }
    catch (error) {
      if (error.code === 'ENOENT') throw new Error(`${tool} is unavailable. See DESKTOP.md for ${platform} setup.`);
      throw new Error(`${tool} failed. Check screen recording and accessibility permissions. ${error.message}`);
    }
  };
  const listWindows = async () => {
    if (platform === 'linux') {
      const output = await invoke(command, ['-lp']);
      return output.trim().split(/\r?\n/).filter(Boolean).map(line => {
        const match = line.match(/^(0x[\da-fA-F]+)\s+\S+\s+(\d+)\s+\S+\s+(.+)$/);
        return match ? { id: match[1], owner: match[2], title: match[3] } : null;
      }).filter(Boolean);
    }
    if (platform === 'darwin') {
      const script = `import Foundation; import CoreGraphics
let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
let rows = windows.compactMap { w -> [String: String]? in
  guard let id = w[kCGWindowNumber as String] as? Int, let owner = w[kCGWindowOwnerName as String] as? String else { return nil }
  let title = w[kCGWindowName as String] as? String ?? ""
  return title.isEmpty ? nil : ["id": String(id), "owner": owner, "title": title]
}
let data = try! JSONSerialization.data(withJSONObject: rows)
print(String(data: data, encoding: .utf8)!)`;
      return JSON.parse(await invoke(command, ['-e', script]));
    }
    const script = 'Get-Process | Where-Object {$_.MainWindowHandle -ne 0 -and $_.MainWindowTitle} | ForEach-Object {[pscustomobject]@{id=[string]$_.MainWindowHandle;owner=$_.ProcessName;title=$_.MainWindowTitle}} | ConvertTo-Json -Compress';
    const output = (await invoke(command, ['-NoProfile', '-NonInteractive', '-Command', script])).trim();
    return output ? [JSON.parse(output)].flat() : [];
  };
  const captureWindow = async (id, destination) => {
    if (!/^(?:0x[\da-fA-F]+|\d+)$/.test(String(id))) throw new Error('Choose a window ID from listWindows');
    const windows = await listWindows();
    if (!windows.some(window => window.id === String(id))) throw new Error('Window is no longer available. List windows again.');
    destination = resolve(destination);
    try { await stat(destination); throw new Error('Capture already exists: ' + destination); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const temporary = destination + '.' + randomUUID() + '.png';
    try {
      if (platform === 'linux') await invoke(captureCommand, ['-window', String(id), 'png:' + temporary]);
      else if (platform === 'darwin') await invoke(captureCommand, ['-x', '-l', String(id), temporary]);
      else {
      const script = `Add-Type -AssemblyName System.Drawing; Add-Type @'
using System; using System.Runtime.InteropServices;
public class WindowRect { [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; } [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out Rect r); }
'@; $r=New-Object WindowRect+Rect; if(-not [WindowRect]::GetWindowRect([IntPtr]::new([long]${id}),[ref]$r)){throw 'Window not found'}; $w=$r.Right-$r.Left; $h=$r.Bottom-$r.Top; $b=New-Object System.Drawing.Bitmap($w,$h); $g=[System.Drawing.Graphics]::FromImage($b); $g.CopyFromScreen($r.Left,$r.Top,0,0,$b.Size); $b.Save($args[0],[System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()`;
        await invoke(captureCommand, ['-NoProfile', '-NonInteractive', '-Command', script, temporary]);
      }
      if (!(await stat(temporary).catch(() => null))?.isFile()) throw new Error('Capture did not produce a PNG. Check recording permission.');
      await copyFile(temporary, destination, constants.COPYFILE_EXCL);
    } finally { await rm(temporary, { force: true }); }
    return destination;
  };
  const listControls = async id => {
    const window = (await listWindows()).find(item => item.id === String(id));
    if (!window) throw new Error('Window is no longer available. List windows again.');
    if (platform === 'linux') {
      const script = `import json, sys, pyatspi
title=sys.argv[1]
found=[]
def walk(node, depth=0):
    if depth>12 or len(found)>=200: return
    try:
        name=node.name or ''
        role=node.getRoleName()
        if name and role: found.append({'name':name[:120], 'role':role})
        for i in range(min(node.childCount, 300)): walk(node.getChildAtIndex(i), depth+1)
    except Exception: pass
for app in pyatspi.Registry.getDesktop(0):
    for i in range(app.childCount):
        node=app.getChildAtIndex(i)
        if node and node.name==title: walk(node)
print(json.dumps(found))`;
      try { return JSON.parse(await invoke('python3', ['-c', script, window.title])); }
      catch (error) { throw new Error(`Linux accessibility requires python3-pyatspi and an active AT-SPI session. ${error.message}`); }
    }
    if (platform === 'darwin') {
      const script = `tell application "System Events"\n tell process ${JSON.stringify(window.owner)}\n  tell window ${JSON.stringify(window.title)}\n   get name of every UI element\n  end tell\n end tell\nend tell`;
      const output = await invoke('osascript', ['-e', script]);
      return output.trim().split(', ').filter(Boolean).map(name => ({ name, role: 'UI element' }));
    }
    const script = `Add-Type -AssemblyName UIAutomationClient; $e=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]::new([long]${id})); if($null -eq $e){throw 'Accessibility unavailable'}; $all=$e.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition); $rows=@(); for($i=0;$i -lt [Math]::Min($all.Count,200);$i++){ $c=$all.Item($i).Current; if($c.Name){$rows += [pscustomobject]@{name=$c.Name;role=$c.ControlType.ProgrammaticName}} }; $rows | ConvertTo-Json -Compress`;
    const output = (await invoke(command, ['-NoProfile', '-NonInteractive', '-Command', script])).trim();
    return output ? [JSON.parse(output)].flat() : [];
  };
  return { platform, listWindows, captureWindow, listControls, async available() {
    try { await listWindows(); return { available: true }; }
    catch (error) { return { available: false, reason: error.message }; }
  } };
}

/** Save a reviewed capture as an ordinary image workflow without modifying the source screenshot. */
export async function saveDesktopWorkflow(captures, destination, { title = 'Desktop walkthrough', voice = 'af_heart' } = {}) {
  if (!Array.isArray(captures) || !captures.length || captures.some(item => !item.file || !item.narration)) {
    throw new Error('Provide captures with file and narration fields');
  }
  const workflow = validateWorkflow({ title, source: 'images', voice,
    steps: captures.map(({ file, narration, region }) => ({ action: 'image', file: resolve(file), narration, ...(region ? { region } : {}) })) });
  await writeFile(destination, JSON.stringify(workflow, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return workflow;
}
