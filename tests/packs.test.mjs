import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildRegistry } from '../scripts/registry.mjs';

const root = new URL('../', import.meta.url);
const catalog = buildRegistry(fileURLToPath(root));
const readme = readFileSync(new URL('README.md', root), 'utf8');

// The order here is what the user supplies. The storefront uses the first
// photo twice, and must not ask for a third file.
const examples = [
  ['storefront', 1080, 1080, 5, ['hero', 'detail'], ['hero', 'detail', 'hero']],
  ['portrait', 864, 1080, 8, ['setting', 'profile', 'gaze']],
  ['product-tour', 1280, 720, 9, ['silhouette', 'feature', 'use', 'packshot']],
  ['vertical-short', 720, 1280, 5.5, ['hook', 'setup', 'action', 'result']],
  ['before-after', 1280, 720, 4.6, ['before', 'after']],
  ['lookbook', 720, 1280, 5.6, ['scene', 'detail', 'hero']],
];

for (const [slug, width, height, seconds, images, shots = images] of examples) {
  test(slug + ' uses the documented local inputs and default edit', () => {
    const id = 'community-' + slug;
    const entry = catalog.packs.find(p => p.id === id);
    assert.ok(entry?.noApiKey);
    const file = 'packs/' + id + '/flow.json';
    const flow = JSON.parse(readFileSync(new URL(file, root)));
    assert.equal(flow.projectScope, 'new');
    assert.equal(flow.steps[0].action, 'timeline.render');
    const supplied = flow.inputs.filter(i => i.type === 'image');
    assert.deepEqual(supplied.map(i => i.id), images);
    assert.ok(supplied.every(i => i.required === true));
    const { clips, transitionSec, ...dimensions } = flow.steps[0].args;
    assert.deepEqual(dimensions, { width, height });
    assert.deepEqual(clips.map(c => c.path), shots.map(id => '{{inputs.' + id + '}}'));
    const controls = flow.inputs.filter(i => i.type === 'number');
    assert.equal(controls.length, 1);
    const [control] = controls;
    const value = '{{inputs.' + control.id + '}}';
    const duration = secondsPerShot => clips.reduce((sum, shot) =>
      sum + (shot.durationSec === value ? secondsPerShot : shot.durationSec), 0)
      - transitionSec * (clips.length - 1);
    assert.ok(Math.abs(duration(control.default) - seconds) < 0.001);
    assert.ok(duration(control.min) < seconds && duration(control.max) > seconds);
    assert.ok(entry.description.includes(seconds + ' 秒'));
    const row = readme.split('\n').find(line => line.includes('](' + file + ')'));
    assert.ok(row?.includes(width + ' × ' + height + ' · ' + seconds + ' s'));
    assert.ok(row.includes('][' + slug + ']'));
    assert.ok(readme.includes('[' + slug + ']: ' + entry.sourceUrl));
  });
}
