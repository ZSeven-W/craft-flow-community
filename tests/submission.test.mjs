import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encode } from '../scripts/registry.mjs';
import { parseSubmission, run } from '../scripts/submission.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const form = fs.readFileSync(path.join(root, '.github/ISSUE_TEMPLATE/workflow.yml'), 'utf8');
const consent = form.match(/^        - label: (.+)$/m)?.[1];
const checkTitle = form.match(/^      label: (Permission .+)$/m)?.[1];
const approval = '\n\n### ' + checkTitle + '\n\n- [x] ' + consent + '\n';
const sample = JSON.parse(fs.readFileSync(path.join(root, 'packs/community-before-after/flow.json')));
const flow = { ...sample, id: 'community-review-example' };
const draft = (pack = flow) => '## Craft Flow · 示例\n\n### 署名\n\nExample\n\n### 工作流模板\n\n```json\n' +
  encode(pack).toString() + '```';
const issue = (pack = flow) => '### Workflow submission · 工作流投稿\n\n' + draft(pack) + approval;

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-review-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const file = path.join(home, 'issue.md');
  fs.writeFileSync(file, issue());
  return { home, file, out: path.join(home, 'review') };
}

function cli(input, args = ['-']) {
  return spawnSync(process.execPath, [path.join(root, 'scripts/submission.mjs'), ...args],
    { input, encoding: 'utf8', timeout: 5000 });
}

test('the form accepts a single Markdown paste and requires the same MIT confirmation the checker reads', () => {
  assert.equal(form.match(/type: textarea/g)?.length, 1);
  assert.equal(form.match(/type: checkboxes/g)?.length, 1);
  assert.equal(form.match(/required: true/g)?.length, 2);
  assert(!form.includes('render:'));
  assert.match(consent, /permission.*MIT.*原创.*授权/);
  assert.deepEqual(parseSubmission(issue().replaceAll('\n', '\r\n')), flow);
  assert.deepEqual(parseSubmission(draft(), { draft: true }), flow);
  assert.throws(() => parseSubmission(draft()), /permission/);
  assert.throws(() => parseSubmission(issue().replace('- [x]', '- [ ]')), /permission/);
  assert.throws(() => parseSubmission(issue().replace('under MIT', 'under another license')), /permission/);
  assert.throws(() => parseSubmission(issue() + approval), /permission/);
  assert.throws(() => parseSubmission(issue().replace('## Craft Flow', '<!--\n## Craft Flow')));
});

test('offline check, stdin and explicit export write only the reviewed canonical manifest', t => {
  const { home, file, out } = fixture(t);
  const first = cli(issue());
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Issue checked.*community-review-example/);
  assert.equal(cli(draft(), ['--draft', '-']).status, 0);
  assert.match(run([file]), /Issue checked/);
  assert.deepEqual(fs.readdirSync(home), ['issue.md']);
  assert.throws(() => run(['--draft', file, '--export', out]), /Usage/);
  fs.writeFileSync(file, draft());
  assert.throws(() => run([file, '--export', out]), /permission/);
  assert(!fs.existsSync(out));
  fs.writeFileSync(file, issue());
  assert.match(run([file, '--export', out]), /Exported/);
  assert.deepEqual(fs.readdirSync(out), ['flow.json']);
  const manifest = path.join(out, 'flow.json');
  assert.deepEqual(fs.readFileSync(manifest), encode(flow));
  fs.writeFileSync(manifest, 'existing local changes');
  assert.throws(() => run([file, '--export', out]), { code: 'EEXIST' });
  assert.equal(fs.readFileSync(manifest, 'utf8'), 'existing local changes');
});

test('duplicate, hidden, oversized or malformed JSON and extra fences are rejected without echoing input', () => {
  for (const invalid of [
    issue().replace('```json', '```js'), issue().replace('```json', '~~~json'),
    issue().replace('```json', '```sh\nfalse\n```\n```json'),
    issue().replace('```json', '> ~~~json\n> {}\n> ~~~\n```json'),
    issue().replace('```json', '- ~~~js\n- hidden\n- ~~~\n```json'),
    issue().replace('```json', draft() + '\n```json'),
    issue().replace('"schemaVersion": 1', '"schemaVersion": 2, "schemaVersion": 1'),
    issue().replace('"schemaVersion": 1', '"__proto__": {}, "schemaVersion": 1'),
    issue().replace('```json\n', '```json\n' + ' '.repeat(48_001)), 'A'.repeat(131073),
  ]) assert.throws(() => parseSubmission(invalid));
  const result = cli(issue().replace('```json\n', '```json\nPRIVATE_EXAMPLE '));
  assert.equal(result.status, 1);
  assert(!result.stderr.includes('PRIVATE_EXAMPLE'));
  assert.equal(cli(Buffer.alloc(131073)).status, 1);
  assert.equal(cli(Buffer.from([0xff, 0xfe, 0x00])).status, 1);
});

test('registry validation rejects unsafe packs even when the issue includes permission', t => {
  const { file, out } = fixture(t);
  for (const edit of [
    p => p.id = 'community-../outside',
    p => p.author = '/Users/example/notes',
    p => p.author = 'user@example.test',
    p => p.steps[0].action = 'audio.music',
    p => p.steps[0].args.clips[0].path = 'https://example.org/image.png',
    p => p.runtime = 'script',
    p => p.entry = 'run.sh',
    p => p.files = ['extra.js'],
    p => p.inputs[0].default = '/home/example/asset.png',
  ]) {
    const pack = structuredClone(flow);
    edit(pack);
    fs.writeFileSync(file, issue(pack));
    assert.throws(() => run([file, '--export', out]));
    assert(!fs.existsSync(out));
  }
});

test('existing pack IDs, destinations inside the checkout and symlink aliases are never written', t => {
  const { home, file, out } = fixture(t);
  fs.writeFileSync(file, issue({ ...sample, version: '99.0.0' }));
  assert.throws(() => run([file, '--export', out]), /ID already in use/);
  assert(!fs.existsSync(out));
  fs.writeFileSync(file, issue());
  assert.throws(() => run([file, '--export', path.join(root, 'packs', flow.id)]), /outside/);
  if (process.platform !== 'win32') {
    const alias = path.join(home, 'alias');
    fs.symlinkSync(path.join(root, 'packs'), alias);
    assert.throws(() => run([file, '--export', path.join(alias, flow.id)]), /outside/);
    assert.throws(() => run([file, '--export', alias]), { code: 'EEXIST' });
    const linked = path.join(home, 'linked.md');
    fs.symlinkSync(file, linked);
    assert.throws(() => run([linked]), /regular Markdown/);
  }
});

test('the legacy idea link accepts the entire suggestion in one field, without licensing or code', () => {
  const idea = fs.readFileSync(path.join(root, '.github/ISSUE_TEMPLATE/flow-pack-submission.yml'), 'utf8');
  assert.equal(idea.match(/type: textarea/g)?.length, 1);
  assert.equal(idea.match(/required: true/g)?.length, 1);
  assert.match(idea, /template=workflow\.yml/);
  assert.doesNotMatch(idea, /type: checkboxes|render:/);
  assert.throws(() => parseSubmission('### Your workflow idea · 工作流建议\n\nMake a photo grid.'), /JSON/);
});
