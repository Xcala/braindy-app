/** Files dropped from the desktop, folders included (12-17): each file with the sub-folder it came from inside what was dropped. */
export type Dropped = { file: File; dir: string };

type Entry = { isFile: boolean; isDirectory: boolean; name: string; file?: (ok: (f: File) => void, ko: (e: unknown) => void) => void; createReader?: () => { readEntries: (ok: (e: Entry[]) => void, ko: (e: unknown) => void) => void } };

async function walk(e: Entry, dir: string, out: Dropped[]) {
  if (out.length >= 1000) return;
  if (e.isFile && e.file) { out.push({ file: await new Promise<File>((ok, ko) => e.file!(ok, ko)), dir }); return; }
  if (!e.isDirectory || !e.createReader) return;
  const reader = e.createReader();
  const sub = dir ? `${dir}/${e.name}` : e.name;
  // readEntries returns the folder in pages; it is done when a page comes back empty.
  for (;;) {
    const page = await new Promise<Entry[]>((ok, ko) => reader.readEntries(ok, ko));
    if (!page.length) break;
    for (const c of page) await walk(c, sub, out);
  }
}

export async function droppedFiles(dt: DataTransfer): Promise<Dropped[]> {
  const entries = [...dt.items].map((i) => (i.kind === 'file' ? (i as DataTransferItem & { webkitGetAsEntry?: () => Entry | null }).webkitGetAsEntry?.() : null));
  if (!entries.some(Boolean)) return [...dt.files].map((file) => ({ file, dir: '' }));
  const out: Dropped[] = [];
  for (const e of entries) if (e) await walk(e, '', out);
  return out;
}
