// Renders a Claude Code session JSONL transcript to a raw markdown file.
// Usage: node scripts/export-chat.cjs <session.jsonl> <out.md>
const fs = require('fs');
const [src, out] = process.argv.slice(2);
const lines = fs.readFileSync(src, 'utf8').split('\n').filter(Boolean);
const F = '```';

let md = `# Helm — Session Chat (raw transcript)\n\n> Auto-rendered from \`${src.split('/').pop()}\`. User and assistant text is verbatim; tool calls show their name + a truncated input, and tool results are truncated to keep the file readable.\n`;
let turns = 0;

for (const line of lines) {
  let o;
  try { o = JSON.parse(line); } catch { continue; }
  const m = o.message;
  if (!m || !m.role) continue;
  let body = '';
  if (typeof m.content === 'string') {
    body = m.content;
  } else if (Array.isArray(m.content)) {
    for (const b of m.content) {
      if (b.type === 'text') body += `${b.text}\n`;
      else if (b.type === 'thinking') body += `\n_(thinking)_\n`;
      else if (b.type === 'tool_use') body += `\n${F} tool: ${b.name}\n${JSON.stringify(b.input || {}).slice(0, 500)}\n${F}\n`;
      else if (b.type === 'tool_result') {
        const c = typeof b.content === 'string' ? b.content : JSON.stringify(b.content);
        body += `\n> **tool result:** ${(c || '').replace(/\s+/g, ' ').slice(0, 400)}…\n`;
      }
    }
  }
  if (!body.trim()) continue;
  md += `\n---\n\n### ${m.role}\n\n${body}\n`;
  turns += 1;
}

fs.writeFileSync(out, md);
console.log(`wrote ${out} — ${turns} turns, ${(md.length / 1024).toFixed(0)} KB, from ${lines.length} lines`);
