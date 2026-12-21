/** A delivered file on a page without login (shared piece, review by link): shown inline when the browser can
 *  (image, video, audio, PDF, web page), otherwise null so the page offers Open / Download. */
export function PublicFile({ name, contentType, url }: { name: string; contentType: string; url: string | null }) {
  if (!url) return null;
  if (contentType.startsWith('image/')) return <img src={url} alt={name} className="w-full rounded-2xl" style={{ background: '#fff' }} />;
  if (contentType.startsWith('video/')) return <video src={url} controls playsInline preload="metadata" className="w-full rounded-2xl" style={{ background: '#000', maxHeight: '80vh' }} />;
  if (contentType.startsWith('audio/')) return <audio src={url} controls className="w-full" />;
  if (contentType === 'application/pdf') return <iframe src={url} title={name} className="w-full rounded-2xl" style={{ height: '80vh', border: 0, background: '#fff' }} />;
  if (contentType === 'text/html') return <iframe src={url} title={name} sandbox="allow-scripts allow-popups" className="w-full rounded-2xl" style={{ height: '80vh', border: 0, background: '#fff' }} />;
  return null;
}
export const showsInline = (contentType: string) => /^(image|video|audio)\//.test(contentType) || contentType === 'application/pdf' || contentType === 'text/html';
