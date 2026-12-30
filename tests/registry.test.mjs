import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegistry, checkVersions, encode, run, validate } from '../scripts/registry.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const id = 'community-before-after';
const sample = fs.readFileSync(path.join(root, 'packs', id, 'flow.json'));
const example = () => JSON.parse(sample);

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'craft-flow-catalog-'));
  t.after(() => fs.rmSync(home, { force: true, recursive: true }));
  const folder = path.join(home, 'packs', id);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'flow.json'), sample);
  return { home, folder, file: path.join(folder, 'flow.json') };
}
function reject(modify) {
  const flow = example();
  modify(flow);
  assert.throws(() => validate(flow, flow.id));
}

test('checked-in index is reproducible with exact bytes, metadata and canonical URLs', () => {
  const registry = buildRegistry(root);
  assert.deepEqual(encode(registry), fs.readFileSync(path.join(root, 'registry.json')));
  for (const item of registry.packs) {
    const bytes = fs.readFileSync(path.join(root, 'packs', item.id, 'flow.json'));
    const { sha256, sourceUrl, ...metadata } = item;
    assert.equal(sha256, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(sourceUrl, 'https://raw.githubusercontent.com/ZSeven-W/craft-flow-community/main/packs/' + item.id + '/flow.json');
    const flow = JSON.parse(bytes);
    for (const [key, value] of Object.entries(metadata)) assert.equal(flow[key], value);
  }
});

test('changed file requires reindexing and a numerically higher version', t => {
  const { home, file } = fixture(t);
  assert.equal(run(home, true), 1);
  const previous = buildRegistry(home);
  const flow = example();
  flow.description = '本地双图预览';
  fs.writeFileSync(file, encode(flow));
  assert.throws(() => run(home, false), /drift/);
  assert.throws(() => run(home, true, previous), /version increase/);
  assert.throws(() => checkVersions(previous, { packs: [] }), /Missing previously published/);
  flow.version = '0.9.99';
  fs.writeFileSync(file, encode(flow));
  assert.throws(() => run(home, true, previous), /version increase/);
  flow.version = '1.0.10';
  fs.writeFileSync(file, encode(flow));
  assert.equal(run(home, true, previous), 1);
  assert.equal(run(home, false, previous), 1);
});

test('invalid versions, IDs, input contracts and duplicate identifiers are rejected', () => {
  for (const version of ['1', '1.2.pre', '01.2.3', '2.1.0-beta', '0.0.0+dev', '1.0.1234567', 1]) reject(f => f.version = version);
  for (const bad of ['community-', 'community-..', 'community-two--dashes', 'community-X', 'community-' + 'a'.repeat(40), 'local']) reject(f => f.id = bad);
  assert.throws(() => validate(example(), 'community-other'));
  reject(f => f.schemaVersion = '1');
  reject(f => f.inputs.push(f.inputs[0]));
  reject(f => f.inputs[0].id = 'constructor');
  reject(f => f.inputs[2].default = 100);
  reject(f => f.steps[0].args.clips[0].path = '{{inputs.seconds}}');
  reject(f => f.steps[0].args.clips[0].path = '{{inputs.missing}}');
  reject(f => f.steps[0].args.clips[0].durationSec = '{{inputs.before}}');
  reject(f => f.steps[0].args.clips[0].id = f.steps[0].args.clips[1].id);
  reject(f => f.steps[0].args.width = 64000);
  reject(f => f.steps[0].args.height = 719);
  reject(f => f.steps[0].args.clips[1].motion = 'pan-down');
  reject(f => f.projectScope = 'active');
});

test('cloud calls, undeclared script files and dynamic action selection never qualify', () => {
  reject(f => f.noApiKey = false);
  reject(f => f.noApiKey = 'true');
  reject(f => f.runtime = 'script');
  reject(f => f.entry = 'run.py');
  reject(f => f.files = []);
  reject(f => f.preSteps = [{ action: 'audio.music' }]);
  reject(f => f.steps.push({ action: 'nb3.extract' }));
  for (const action of ['nb3.edit', 'audio.music', 'video.generate', 'timeline.render ', '{{inputs.motion}}']) {
    reject(f => f.steps[0].action = action);
  }
});

test('metadata, references and inputs reject private locations, hidden defaults and credentials', () => {
  for (const bad of [
    '/Users/example/test.png', '/home/example/not-public', 'C:\\Users\\example\\foo.png',
    '~/personal.txt', 'file:///tmp/image', 'https://flow.google.com/project/private',
    'API key: example', 'Bearer placeholder', 'test@example.org', '<script>', 'a\u202eb',
    'ghp_' + 'x'.repeat(28), 'secret=hidden', 'token = value',
  ]) reject(f => f.author = bad);
  for (const url of ['http://github.com/example', 'https://github.com@localhost', 'https://github.com/example?token=hidden', 'https://github.com/example/repo']) {
    reject(f => f.authorUrl = url);
  }
  reject(f => f.id = 'community-sk-' + 'a'.repeat(24));
  reject(f => f.steps[0].id = 'ghp_' + 'a'.repeat(20));
  reject(f => f.inputs[0].default = 'test.png');
  reject(f => f.steps[0].args.clips[1].path = 'local.png');
  reject(f => f.steps[0].args.bgmPath = 'test.mp3');
  reject(f => f.steps[0].args.clips[0].label = 'api_key=sample');
  reject(f => Object.defineProperty(f, '__proto__', { value: {}, enumerable: true }));
});

test('parallax uses known motions and the active project only', () => {
  const flow = example();
  flow.inputs = [];
  flow.projectScope = 'active';
  flow.nextModule = 'parallax';
  flow.steps = [{ id: 'orbit', action: 'compositor.parallax', args: {
    motion: 'orbit', durationSec: 4, intensity: 1.2, fps: 30,
  } }];
  validate(flow, flow.id);
  flow.steps[0].args.motion = '../../test';
  assert.throws(() => validate(flow, flow.id));
});

test('extra files, duplicate JSON keys, oversized packs and links are refused', t => {
  const { home, folder, file } = fixture(t);
  const extra = path.join(folder, 'script.mjs');
  fs.writeFileSync(extra, 'throw new Error("not data")');
  assert.throws(() => buildRegistry(home), /only flow.json/);
  fs.unlinkSync(extra);
  fs.writeFileSync(file, sample.toString().replace('"schemaVersion": 1', '"schemaVersion": 2, "schemaVersion": 1'));
  assert.throws(() => buildRegistry(home), /JSON.stringify/);
  fs.writeFileSync(file, Buffer.alloc(48001));
  assert.throws(() => buildRegistry(home), /size limit/);
  const outside = path.join(home, 'outside');
  fs.renameSync(file, outside);
  fs.linkSync(outside, file);
  assert.throws(() => buildRegistry(home), /ordinary file/);
  if (process.platform !== 'win32') {
    fs.unlinkSync(file);
    fs.symlinkSync(outside, file);
    assert.throws(() => buildRegistry(home), /ordinary file/);
  }
});
