/**
 * Exports a Claude Code session log to docs/AI_TRANSCRIPT.md.
 *
 *   node scripts/export-transcript.mjs ~/.claude/projects/<project>/<session>.jsonl
 *
 * It copies the user's prompts and the assistant's messages word for word and lists the assistant's
 * actions by their descriptions. The log keeps some progress updates only as condensed notes; these are
 * included and labelled. Tool output and harness messages are left out.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';

const logPath = process.argv[2];
if (!logPath) {
  console.error('Usage: node scripts/export-transcript.mjs <session.jsonl>');
  process.exit(1);
}

const redact = (text) =>
  text
    .replaceAll(homedir(), '~')
    .replaceAll(userInfo().username, '<user>')
    .replace(/[\w.+-]+@(?!noreply\b)[\w-]+\.[\w.]+/g, '<email>');

const clean = (text) => redact(text.replace(/<\/?pasted_content[^>]*>/g, '')).trim();
const quote = (text) => text.replace(/^/gm, '> ').replace(/ +$/gm, '');

const entries = readFileSync(logPath, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));

const sections = [];
let lastSpeaker;

function add(speaker, timestamp, body) {
  if (speaker !== lastSpeaker) {
    sections.push(`## ${speaker} — ${timestamp.slice(0, 16).replace('T', ' ')} UTC`);
    lastSpeaker = speaker;
  }
  sections.push(body);
}

for (const { type, origin, isSidechain, message, timestamp } of entries) {
  if (isSidechain || !Array.isArray(message?.content)) {
    if (type === 'user' && origin?.kind === 'human' && typeof message?.content === 'string') {
      add('User', timestamp, quote(clean(message.content)));
    }
    continue;
  }
  for (const part of message.content) {
    if (type === 'user' && origin?.kind === 'human' && part.type === 'text') {
      const text = clean(part.text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, ''));
      if (text) add('User', timestamp, quote(text));
    } else if (type === 'assistant' && part.type === 'text' && part.text.trim()) {
      add('Assistant', timestamp, clean(part.text));
    } else if (type === 'assistant' && part.type === 'thinking' && part.thinking.trim()) {
      add('Assistant', timestamp, `_Condensed note:_ ${clean(part.thinking)}`);
    } else if (type === 'assistant' && part.type === 'tool_use') {
      const { description, file_path: file } = part.input;
      const action = description ?? (file ? `${part.name} ${file.split('/').pop()}` : part.name);
      add('Assistant', timestamp, `- _Action:_ ${clean(action)}`);
    }
  }
}

const header = `# AI transcript

This is the real conversation behind this project, exported from the Claude Code session log with
\`scripts/export-transcript.mjs\`. The user's prompts and the assistant's messages are verbatim. Entries
marked "Condensed note" are progress updates that the log keeps only in shortened form, so their wording
differs from what was shown in the chat. Actions are listed by the description the assistant gave them.
Tool output is not included. Email addresses, the local user name and home directory paths are redacted.

The export contains everything up to the moment it was made. To add later messages, run the script
again: \`node scripts/export-transcript.mjs ~/.claude/projects/<project>/<session>.jsonl\`.`;

const body = sections.join('\n\n').replace(/^(- _Action:_ .*)\n\n(?=- _Action:_)/gm, '$1\n');
writeFileSync('docs/AI_TRANSCRIPT.md', `${header}\n\n${body}\n`);
console.log(`Exported ${sections.length} sections.`);
