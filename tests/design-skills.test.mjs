import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const has = path => existsSync(new URL('../' + path, import.meta.url));
const styles = ['bento','clean','minimal','professional','enterprise','agentic','cosmic','perspective','spacious'];
const fundamentals = ['accessibility','spacing-principles','typography-principles','ui-principles','ux-principles'];

test('portable UI skill is discoverable from project instructions and handoff', () => {
  for (const path of ['AGENTS.md','docs/AGENTS.md','docs/HANDOFF.md','README.md']) {
    assert.match(read(path), /skills\/uniagent-ui\/SKILL\.md/);
  }
  const skill = read('skills/uniagent-ui/SKILL.md');
  assert.match(skill, /^---\nname: uniagent-ui\ndescription: .+\n---/);
  assert.match(skill, /approval|approved/i);
  assert.match(skill, /reduced motion/i);
  assert.match(skill, /npm run test:ui/);
});

test('pinned TypeUI catalog, local sources and license files are available', () => {
  const registry = JSON.parse(read('skills/references/typeui-styles/index.json'));
  assert.equal(Object.keys(registry).length, 67);
  for (const [slug, entry] of Object.entries(registry)) {
    assert.equal(entry.slug, slug);
    assert.equal(entry.skillPath, 'skills/' + slug + '/SKILL.md');
  }
  for (const slug of styles) {
    assert.ok(has('skills/references/typeui-styles/' + slug + '.md'));
    assert.ok(registry[slug]);
  }
  for (const name of fundamentals) assert.ok(has('skills/references/typeui/fundamentals/' + name + '.md'));
  assert.ok(has('skills/references/typeui/fundamentals/OVERVIEW.md'));
  for (const path of ['skills/references/typeui/LICENSE.md', 'skills/references/typeui-styles/LICENSE']) {
    assert.match(read(path), /Permission is hereby granted/);
  }
});

test('documented UI tokens reflect existing CSS without introducing production dependencies', () => {
  const spec = read('DESIGN.md');
  const css = read('public/design-system.css');
  for (const token of ['--bg','--surface','--surface-2','--ink','--muted','--line','--primary','--primary-2','--soft','--success','--warning','--sidebar']) {
    const row = spec.split('\n').find(line => line.startsWith('| `' + token + '` |'));
    assert.ok(row, token);
    for (const value of row.match(/#[0-9a-f]{6}/g) || []) assert.ok(css.includes(token + ':' + value), token + ' ' + value);
  }
  const pkg = JSON.parse(read('package.json'));
  assert.deepEqual(pkg.dependencies || {}, {});
});
