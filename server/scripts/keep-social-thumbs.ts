// Copies into Braindy the thumbnails of the posts already stored in Results, while their links still open. Idempotent.
// Usage: tsx scripts/keep-social-thumbs.ts [brandId] [--dry-run]
import { db } from '../src/firebase.js';
import { canCopy, isOwnThumb, keepThumbs } from '../src/connector/socialThumbs.js';

type Post = Record<string, unknown> & { id: string; image?: string };
const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const only = args.find((a) => !a.startsWith('--'));
const total = { copied: 0, own: 0, lost: 0, none: 0 };
await Promise.all((await db.collectionGroup('socialStats').get()).docs.map(async (d) => {
  const brand = d.ref.parent.parent!.id;
  const posts = (d.get('posts') ?? []) as Post[];
  if (!posts.length || (only && brand !== only)) return;
  const own = posts.filter((p) => isOwnThumb(p.image)).length;
  const none = posts.filter((p) => !p.image).length;
  const todo = posts.filter((p) => canCopy(p.image)).map((p) => ({ ...p }));
  const copied = dry ? 0 : await keepThumbs(brand, d.id, todo);
  if (copied) {
    const mine = new Map(todo.filter((p) => isOwnThumb(p.image)).map((p) => [p.id, p.image!]));
    await db.runTransaction(async (tx) => {
      const now = ((await tx.get(d.ref)).get('posts') ?? []) as Post[];
      tx.update(d.ref, { posts: now.map((p) => (mine.has(p.id) ? { ...p, image: mine.get(p.id) } : p)) });
    });
  }
  total.copied += copied; total.own += own; total.none += none; total.lost += todo.length - copied;
  console.log(`${brand} ${d.id}: ${posts.length} posts · ${copied} copied · ${own} already ours · ${todo.length - copied} ${dry ? 'to copy' : 'did not open'} · ${none} without picture`);
}));
console.log(dry ? 'DRY RUN' : 'DONE', total);
process.exit(0);
