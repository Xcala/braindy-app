export type FileKind = 'image' | 'video' | 'pdf' | 'design' | 'other';

export interface FileItem {
  id: string;
  title: string;
  contentType: string;
  size: number;
  ext?: string;
  mtimeMs?: number;
  /** When the file entered Braindy (upload or import): decides its brand version after a rebrand. */
  addedMs?: number;
  folder?: string;
  /** What the AI saw in it (scripts/describe-files.ts): search matches it too. */
  ai?: { summary?: string; tags?: string[]; text?: string };
  /** Logos, brand book, fonts, product photos: picked by hand, or guessed from the name (server/src/allFiles.ts). */
  cats?: string[];
  /** The search found it by what it shows, not by its name. */
  why?: 'ai';
}

const DESIGN = /^(ai|psd|indd|eps|fig|sketch|xd|afdesign|aep|prproj)$/i;

export function kindOf(f: Pick<FileItem, 'contentType' | 'ext' | 'title'>): FileKind {
  const ext = (f.ext || f.title.split('.').pop() || '').toLowerCase();
  if (DESIGN.test(ext)) return 'design';
  if (f.contentType.startsWith('image/')) return 'image';
  if (f.contentType.startsWith('video/')) return 'video';
  if (f.contentType === 'application/pdf') return 'pdf';
  return 'other';
}

export const extLabel = (f: Pick<FileItem, 'ext' | 'title'>) =>
  (f.ext || f.title.split('.').pop() || 'file').toUpperCase().slice(0, 5);

export const thumbClass: Record<FileKind, string> = {
  image: 'th-img', video: 'th-vid', pdf: 'th-pdf', design: 'th-design', other: 'th-html',
};
