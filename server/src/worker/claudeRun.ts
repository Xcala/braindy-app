// One headless Claude Code session with a short list of allowed tools (anything else is refused: dontAsk).
// Shared by the «Update» buttons of the calendar and Results (socialSync.ts) and by «Update everything» (allSync.ts).
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const HOME = join(process.env.BRAINDY_WORKER_DIR ?? join(homedir(), 'braindy-worker'), 'social');
export const MAX_MS = 20 * 60 * 1000;
const WAIT = 'Antes de empezar: si una herramienta que necesitas no aparece, cárgala con ToolSearch por su nombre. Si aún no está, espera con el comando `sleep 20` y búscala otra vez, hasta 8 veces (los conectores pueden tardar un par de minutos en conectarse). Solo después de eso puedes dar fallo por herramienta no disponible.';
/** Braindy App comes both as the claude.ai connector and as the PC's own server (mcp__braindy-app__): either one is fine. */
const withLocal = (tools: string[]) => tools.flatMap((t) => (t.startsWith('mcp__claude_ai_Braindy_App__') ? [t, t.replace('mcp__claude_ai_Braindy_App__', 'mcp__braindy-app__')] : [t]));

/** chrome: also turns on Claude in Chrome (the PC's signed-in Chrome) for the sales portals. */
export function runClaude(text: string, logFile: string, tools: string[], opts: { chrome?: boolean; maxMs?: number } = {}): Promise<{ code: number | null; tail: string }> {
  return new Promise((resolve) => {
    const log = createWriteStream(logFile);
    let tail = '';
    // Connectors still connecting when the session starts (2026-12-15: every Update failed with «Metricool not connected»)
    // show up through ToolSearch a few seconds later, so the session may look them up before giving up.
    const args = ['-p', '--permission-mode', 'dontAsk', '--allowedTools', ['ToolSearch', 'Bash(sleep *)', ...withLocal(tools)].join(','), '--output-format', 'text', ...(opts.chrome ? ['--chrome'] : [])];
    const p = spawn('claude', args, { cwd: HOME, shell: true });
    const keep = (d: Buffer) => { log.write(d); tail = (tail + d.toString()).slice(-3000); };
    p.stdout.on('data', keep); p.stderr.on('data', keep);
    const timer = setTimeout(() => p.kill(), opts.maxMs ?? MAX_MS);
    p.on('close', (code) => { clearTimeout(timer); log.end(); resolve({ code, tail }); });
    p.stdin.end(`${WAIT}\n\n${text}`);
  });
}
