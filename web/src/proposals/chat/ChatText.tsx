/** Chat text with **bold** and simple bullets, without pulling a markdown library. */
export function ChatText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => {
        const bullet = /^\s*[-•*]\s+/.test(line);
        const body = line.replace(/^\s*[-•*]\s+/, '').replace(/^#+\s*/, '');
        const parts = body.split(/(\*\*[^*]+\*\*)/g).map((s, j) => (s.startsWith('**') && s.endsWith('**') ? <b key={j}>{s.slice(2, -2)}</b> : s));
        return bullet ? <div key={i} className="pchat-li">{parts}</div> : <div key={i}>{parts.length ? parts : ' '}</div>;
      })}
    </>
  );
}
