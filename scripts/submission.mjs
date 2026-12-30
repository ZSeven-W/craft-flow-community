// Offline review only. Parse the issue as data, never load paths or execute steps from it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encode, validate } from './registry.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const maxIssueBytes = 128 * 1024;
const permission = 'I created this workflow or have permission to share it, and I agree to publish it under MIT. 这是我的原创或我已获授权，我同意按 MIT 许可公开分享。';
const heading = '### Permission · 授权确认';
const usage = 'Usage: node scripts/submission.mjs [--draft] <issue.md | -> [--export <new directory outside this repo>]';

function check(ok, reason) {
  if (!ok) throw new Error(reason);
}

function readIssue(file) {
  if (file !== '-') {
    const st = fs.lstatSync(file);
    check(st.isFile() && st.size <= maxIssueBytes, 'Use a regular Markdown file of at most 128 KiB');
  }
  const fd = file === '-' ? 0 : fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(maxIssueBytes + 1);
    let size = 0;
    while (size < buf.length) {
      const n = fs.readSync(fd, buf, size, buf.length - size, null);
      if (!n) break;
      size += n;
    }
    check(size <= maxIssueBytes, 'Issue exceeds 128 KiB');
    return new TextDecoder('utf-8', { fatal: true }).decode(buf.subarray(0, size));
  } finally {
    if (file !== '-') fs.closeSync(fd);
  }
}

export function parseSubmission(text, { draft = false } = {}) {
  check(typeof text === 'string' && Buffer.byteLength(text) <= maxIssueBytes, 'Issue exceeds 128 KiB');
  const lines = text.replace(/\r\n/g, '\n').trimEnd().split('\n');
  const fences = lines.flatMap((line, i) => /```|~~~/.test(line) ? [i] : []);
  const [start, end] = fences;
  check(fences.length === 2 && lines[start] === '```json' && lines[end] === '```',
    'Paste exactly one complete Markdown JSON code block from Craft Flow');
  const intro = lines.slice(0, start).join('\n');
  check(intro.trim() && !intro.includes('<!--') && !intro.includes(heading),
    'Expected the workflow description before the JSON block');
  const tail = lines.slice(end + 1).filter(line => line.trim());
  if (!draft) {
    check(tail.length === 2 && tail[0] === heading &&
      (tail[1] === '- [x] ' + permission || tail[1] === '- [X] ' + permission),
      'Expected the checked MIT permission at the end of the original issue. Verify it on GitHub');
  } else {
    check(!tail.length, 'A plugin draft must end after the JSON block');
  }
  const body = lines.slice(start + 1, end).join('\n') + '\n';
  check(Buffer.byteLength(body) <= 48_000, 'Workflow exceeds 48,000 bytes');
  let flow;
  try { flow = JSON.parse(body); } catch { throw new Error('Invalid workflow JSON'); }
  validate(flow, flow?.id);
  check(encode(flow).equals(Buffer.from(body)), 'Expected canonical two-space JSON without duplicate keys');
  return flow;
}

function checkNewId(id) {
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'registry.json'), 'utf8'));
  check(!registry.packs.some(pack => pack.id === id) &&
    !fs.lstatSync(path.join(root, 'packs', id), { throwIfNoEntry: false }),
    'ID already in use. Review updates separately in a pull request');
}

// Never use a path from the issue. The reviewer must select a new directory
// outside the checkout. Non-recursive mkdir and exclusive create fail closed.
function exportForReview(destination, flow) {
  const requested = path.resolve(destination);
  const dir = path.join(fs.realpathSync(path.dirname(requested)), path.basename(requested));
  const outside = candidate => {
    const rel = path.relative(root, candidate);
    return rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel);
  };
  check(outside(requested) && outside(dir), 'Choose a new review folder outside the repository');
  fs.mkdirSync(dir, { mode: 0o700 });
  check(fs.lstatSync(dir).isDirectory() && fs.realpathSync(dir) === dir, 'Review directory changed');
  fs.writeFileSync(path.join(dir, 'flow.json'), encode(flow), { flag: 'wx', mode: 0o600 });
}

export function run(args) {
  const draft = args[0] === '--draft';
  const [file, flag, destination, ...extra] = draft ? args.slice(1) : args;
  check(file && !file.startsWith('--') && !extra.length &&
    (flag === undefined || (!draft && flag === '--export' && destination)), usage);
  const flow = parseSubmission(readIssue(file), { draft });
  checkNewId(flow.id);
  if (destination) exportForReview(destination, flow);
  return (draft ? 'Draft checked' : destination ? 'Exported for review' : 'Issue checked') +
    ' · ' + flow.id + ' ' + flow.version + ' · ' + flow.steps[0].action;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    // Do not echo issue text or personal filesystem paths.
    console.error(error.code === 'EEXIST' ? 'Review directory already exists' :
      error.code ? 'Cannot read input or create a safe review folder' : error.message);
    process.exitCode = 1;
  }
}
