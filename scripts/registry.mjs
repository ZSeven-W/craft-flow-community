// Validate data only. Never import, evaluate or execute a file from packs/.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const raw = 'https://raw.githubusercontent.com/ZSeven-W/craft-flow-community/main/packs/';
const publicFields = [
  'id', 'name', 'zhName', 'version', 'badge', 'category', 'author', 'authorUrl',
  'description', 'enDescription', 'runtime', 'community', 'noApiKey',
];
const slug = /^community-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const version = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const token = /(?:AIza[\w-]{20,}|gh[pousr]_[\w-]{12,}|github_pat_|sk-[\w-]{16,})/iu;
const privateText = /(?:\b[A-Za-z]:[\\/]|~[\\/]|[\\]|(?:^|\s)(?:\/|[.]{1,2}\/)|\/(?:Users|home|tmp|var|mnt|private|etc|Volumes)\/|https?:|file:|data:|[^\s@]+@[^\s@]+\.[a-z]+|(?:token|password|secret|api[_ -]?key|authorization)\s*[:=]|Bearer\s+\S+|-----BEGIN |[\w-]{32,}|[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>])/iu;
const inputRef = /^\{\{inputs\.([A-Za-z][A-Za-z0-9_-]*)\}\}$/;
const images = ['zoom-in', 'zoom-out', 'pan-left', 'pan-right'];
const parallax = ['orbit', 'dolly-in', 'pan-horizontal', 'float-breathe', 'dramatic-reveal'];

function requireField(ok, reason) {
  if (!ok) throw new Error(reason);
}
function keys(item, allowed, field) {
  requireField(item && typeof item === 'object' && !Array.isArray(item), field + ' must be an object');
  requireField(Object.keys(item).every(k => allowed.includes(k)), field + ' has an unsupported field');
}
function label(value, max, field) {
  requireField(typeof value === 'string' && value.length <= max && value.trim() === value && value !== '',
    field + ' must be a nonempty string of at most ' + max + ' characters');
  requireField(!privateText.test(value.normalize('NFKC')) && !token.test(value.normalize('NFKC')) && !/[{}]/.test(value),
    field + ' may contain a personal path, URL, credential or markup');
}
function range(value, min, max, field) {
  requireField(Number.isFinite(value) && value >= min && value <= max, field + ' is out of bounds');
}
function unique(id, ids) {
  requireField(typeof id === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(id) &&
    !token.test(id) && !(id in Object.prototype) && id !== 'prototype' && !ids.has(id), 'Invalid or duplicate field ID');
  ids.add(id);
}
function array(value, min, max, field) {
  requireField(Array.isArray(value) && value.length >= min && value.length <= max,
    field + ' expects ' + min + ' to ' + max + ' entries');
}

export function validate(flow, folder) {
  keys(flow, [...publicFields, 'schemaVersion', 'projectScope', 'inputs', 'steps', 'nextModule'], 'flow.json');
  requireField(flow.schemaVersion === 1 && flow.runtime === 'declarative' && flow.community === true,
    'Expected a schema 1 declarative community pack');
  requireField(flow.noApiKey === true, 'Only local noApiKey packs are accepted');
  requireField(typeof folder === 'string' && folder.length <= 49 && slug.test(folder) && !token.test(folder) && flow.id === folder,
    'Expected a matching community- slug of length ≤49');
  requireField(typeof flow.version === 'string' && version.test(flow.version), 'Use a three-part numeric version');
  for (const [field, max] of Object.entries({
    name: 70, zhName: 70, badge: 6, author: 48, description: 300, enDescription: 300,
  })) label(flow[field], max, field);
  requireField(['effects', 'publishing', 'ecommerce', 'social', 'film'].includes(flow.category), 'Unknown category');
  if (flow.authorUrl !== undefined) {
    requireField(typeof flow.authorUrl === 'string' &&
      /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(flow.authorUrl) &&
      !flow.authorUrl.includes('--') && !token.test(flow.authorUrl.slice(19)), 'Use a public GitHub profile URL');
  }

  const inputs = new Map();
  const ids = new Set();
  const used = new Set();
  array(flow.inputs, 0, 16, 'inputs');
  for (const input of flow.inputs) {
    const base = ['id', 'label', 'enLabel', 'type', 'required'];
    keys(input, input?.type === 'number' ? [...base, 'min', 'max', 'step', 'default'] : base, 'input');
    unique(input.id, ids);
    label(input.label, 90, 'label');
    label(input.enLabel, 90, 'enLabel');
    requireField(input.required === undefined || typeof input.required === 'boolean', 'Invalid required flag');
    if (input.type === 'image') {
      requireField(input.required === true, 'Every image must be provided by the user');
    } else {
      requireField(input.type === 'number', 'Supported inputs are image and number');
      range(input.min, 0, 10, 'min');
      range(input.max, input.min, 10, 'max');
      range(input.default, input.min, input.max, 'default');
      range(input.step, 0.01, 10, 'step');
    }
    inputs.set(input.id, input);
  }
  function ref(value, type) {
    const id = typeof value === 'string' && value.match(inputRef)?.[1];
    requireField(id && inputs.get(id)?.type === type, 'Expected a declared ' + type + ' input reference');
    used.add(id);
    return inputs.get(id);
  }
  function number(value, min, max, field) {
    if (typeof value === 'number') return range(value, min, max, field);
    const input = ref(value, 'number');
    range(input.min, min, max, field);
    range(input.max, min, max, field);
  }

  // Two intentionally narrow first-release profiles. Inputs cannot supply action
  // names, arbitrary paths, output names, shell commands or dynamic dimensions.
  array(flow.steps, 1, 1, 'steps');
  const step = flow.steps[0];
  keys(step, ['id', 'action', 'args'], 'step');
  unique(step.id, ids);
  const a = step.args;
  if (step.action === 'timeline.render') {
    requireField(flow.projectScope === 'new' && flow.nextModule === 'timeline', 'Timeline requires a new project');
    keys(a, ['width', 'height', 'transitionSec', 'clips'], 'timeline args');
    for (const dim of [a.width, a.height]) {
      requireField(Number.isInteger(dim) && dim % 2 === 0 && dim >= 160 && dim <= 1920, 'Invalid output dimension');
    }
    number(a.transitionSec, 0, 0.8, 'transitionSec');
    array(a.clips, 1, 10, 'clips');
    const clips = new Set();
    for (const clip of a.clips) {
      keys(clip, ['id', 'label', 'path', 'durationSec', 'motion'], 'clip');
      unique(clip.id, clips);
      label(clip.label, 90, 'clip label');
      ref(clip.path, 'image');
      number(clip.durationSec, 1, 10, 'durationSec');
      requireField(images.includes(clip.motion), 'Unknown camera motion');
    }
  } else if (step.action === 'compositor.parallax') {
    requireField(flow.projectScope === 'active' && flow.nextModule === 'parallax', 'Parallax requires active layers');
    keys(a, ['motion', 'durationSec', 'fps', 'intensity'], 'parallax args');
    requireField(parallax.includes(a.motion) && [30, 60].includes(a.fps), 'Invalid parallax motion or fps');
    number(a.durationSec, 1, 10, 'durationSec');
    number(a.intensity, 0, 2, 'intensity');
  } else {
    throw new Error('Only local timeline.render and compositor.parallax are allowed');
  }
  requireField(used.size === inputs.size, 'Unreferenced input');
}

function stat(file, directory = false) {
  const s = fs.lstatSync(file);
  requireField(directory ? s.isDirectory() : s.isFile() && s.nlink === 1, 'Expected an ordinary file or directory');
  return s;
}
function read(file, limit) {
  requireField(stat(file).size <= limit, 'File exceeds the size limit');
  return fs.readFileSync(file);
}
export function encode(value) {
  return Buffer.from(JSON.stringify(value, null, 2) + '\n');
}
export function buildRegistry(root) {
  const dir = path.join(root, 'packs');
  stat(dir, true);
  const folders = fs.readdirSync(dir).sort();
  array(folders, 1, 500, 'packs');
  const packs = folders.map((id, index) => {
    try {
      const pack = path.join(dir, id);
      stat(pack, true);
      const files = fs.readdirSync(pack);
      requireField(files.length === 1 && files[0] === 'flow.json', 'Expected only flow.json');
      const bytes = read(path.join(pack, 'flow.json'), 48_000);
      let flow;
      try { flow = JSON.parse(bytes.toString('utf8')); } catch { throw new Error('Invalid JSON'); }
      // The exact serialization also rejects duplicate keys, invalid UTF-8 and BOMs.
      requireField(bytes.equals(encode(flow)), 'Use JSON.stringify(value, null, 2) plus one LF');
      validate(flow, id);
      const metadata = Object.fromEntries(publicFields.filter(k => Object.hasOwn(flow, k)).map(k => [k, flow[k]]));
      return { ...metadata, sourceUrl: raw + id + '/flow.json',
        sha256: createHash('sha256').update(bytes).digest('hex') };
    } catch (e) {
      const where = slug.test(id) && !token.test(id) && id.length <= 49 ? id : 'folder ' + (index + 1);
      throw new Error(where + ': ' + e.message);
    }
  });
  const output = { schemaVersion: 1, registryName: 'Craft Flow Community', packs };
  requireField(encode(output).length <= 1024 * 1024, 'Registry must fit in 1 MiB');
  return output;
}

export function checkVersions(previous, current) {
  const existing = new Map(current.packs.map(p => [p.id, p]));
  for (const old of previous.packs) {
    const next = existing.get(old.id);
    requireField(next, 'Missing previously published ID ' + old.id);
    if (old.sha256 === next.sha256) continue;
    const a = old.version.split('.').map(Number);
    const b = next.version.split('.').map(Number);
    const part = a.findIndex((n, i) => n !== b[i]);
    requireField(part >= 0 && b[part] > a[part], old.id + ' changed without a version increase');
  }
}

export function run(root, write, previous) {
  const target = path.join(root, 'registry.json');
  const registry = buildRegistry(root);
  if (previous) checkVersions(previous, registry);
  const bytes = encode(registry);
  if (write) {
    const temp = fs.mkdtempSync(path.join(root, '.registry-'));
    try {
      fs.writeFileSync(path.join(temp, 'next'), bytes, { flag: 'wx' });
      fs.renameSync(path.join(temp, 'next'), target);
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  } else {
    requireField(bytes.equals(read(target, 1024 * 1024)), 'Registry drift. Run node scripts/registry.mjs --write');
  }
  return registry.packs.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    requireField(!args.length || args.length === 1 && args[0] === '--write' || args.length === 2 && args[0] === '--base',
      'Usage: node scripts/registry.mjs [--write | --base <previous-registry.json>]');
    const previous = args[0] === '--base' ? JSON.parse(read(args[1], 1024 * 1024)) : null;
    const n = run(process.cwd(), args[0] === '--write', previous);
    console.log((args[0] === '--write' ? 'Generated' : 'Verified') + ' registry.json for ' + n + ' packs');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
