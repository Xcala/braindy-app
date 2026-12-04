// One headless Claude Code session with a short list of allowed tools (anything else is refused: dontAsk).
// Shared by the «Update» buttons of the calendar and Results (socialSync.ts) and by «Update everything» (allSync.ts).
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const HOME = join(process.env.BRAINDY_WORKER_DIR ?? join(homedir(), 'braindy-worker'), 'social');
export const MAX_MS = 20 * 60 * 1000;

/** chrome: also turns on Claude in Chrome (the PC's signed-in Chrome) for the sales portals. */
export function runClaude(text: string, logFile: string, tools: string[], opts: { chrome?: boolean; maxMs?: number } = {}): Promise<{ code: number | null; tail: string }> {
  return new Promise((resolve) => {
    const log = createWriteStream(logFile);
    let tail = '';
    const args = ['-p', '--permission-mode', 'dontAsk', '--allowedTools', tools.join(','), '--output-format', 'text', ...(opts.chrome ? ['--chrome'] : [])];
    const p = spawn('claude', args, { cwd: HOME, shell: true });
    const keep = (d: Buffer) => { log.write(d); tail = (tail + d.toString()).slice(-3000); };
    p.stdout.on('data', keep); p.stderr.on('data', keep);
    const timer = setTimeout(() => p.kill(), opts.maxMs ?? MAX_MS);
    p.on('close', (code) => { clearTimeout(timer); log.end(); resolve({ code, tail }); });
    p.stdin.end(text);
  });
}
