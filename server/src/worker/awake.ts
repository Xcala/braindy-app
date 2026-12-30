// Keeps Nicolas's PC from going to sleep while the worker has sessions running (2026-12-17). Windows only: a hidden
// PowerShell asks the system to stay awake (SetThreadExecutionState) until the worker kills it; the screen may still
// turn off. Elsewhere it does nothing.
import { spawn, type ChildProcess } from 'node:child_process';

let holder: ChildProcess | null = null;

const SCRIPT = `Add-Type -Namespace W -Name P -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);';`
  + `[W.P]::SetThreadExecutionState(0x80000001) | Out-Null; while ($true) { Start-Sleep -Seconds 60 }`;

export function keepAwake(on: boolean) {
  if (process.platform !== 'win32') return;
  if (on && !holder) {
    try {
      holder = spawn('powershell', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(SCRIPT, 'utf16le').toString('base64')], { stdio: 'ignore', windowsHide: true });
      holder.on('exit', () => { holder = null; }).on('error', () => { holder = null; });
    } catch { holder = null; }
  } else if (!on && holder) {
    holder.kill(); holder = null;
  }
}

process.on('exit', () => holder?.kill());
