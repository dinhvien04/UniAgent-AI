import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {getGitState, parseTapSummary, renderReport, readProjectMetrics,
  isSuccessful, requiredDocs} from '../scripts/handoff.mjs';
import {KNOWLEDGE, CATEGORIES} from '../public/knowledge.js';
import {indexMetadata} from '../lib/semantic.js';
import {TOOL_SPECS} from '../lib/agent.js';

const tap = (tests=3, pass=3, fail=0, cancelled=0, skipped=0, todo=0) =>
  `TAP version 13\n# tests ${tests}\n# pass ${pass}\n# fail ${fail}\n# cancelled ${cancelled}\n# skipped ${skipped}\n# todo ${todo}\n`;

test('handoff parses actual TAP totals and requires a successful exit', () => {
  assert.deepEqual(parseTapSummary(tap(),0),{
    status:'PASS',tests:3,pass:3,fail:0,cancelled:0,skipped:0,todo:0
  });
  assert.equal(parseTapSummary(tap(3,2,1),1).status,'FAIL');
  assert.equal(parseTapSummary(tap(),1).status,'FAIL');
  assert.equal(parseTapSummary(tap(3,2,0,1),0).status,'FAIL');
});
test('handoff fails closed on incomplete, inconsistent or empty reports', () => {
  assert.equal(parseTapSummary('# pass 3',0).status,'FAIL');
  assert.equal(parseTapSummary(tap(0,0),0).status,'FAIL');
  assert.equal(parseTapSummary(tap(4,3),0).status,'FAIL');
  assert.equal(parseTapSummary(tap(3,2,0,0,1),0).status,'PASS');
});
test('handoff metrics reflect actual compiled corpus and tool registry', async () => {
  const m = await readProjectMetrics();
  assert.equal(m.topics, KNOWLEDGE.length);
  assert.equal(m.categories, CATEGORIES.length);
  assert.equal(m.tools, TOOL_SPECS.length);
  assert.equal(m.indexed, indexMetadata.indexed);
  assert.equal(m.dimensions, indexMetadata.dimensions);
  assert.equal(m.embeddingModel,indexMetadata.model);
});
test('handoff reports unavailable Git state without inventing a SHA', () => {
  const dir = mkdtempSync(join(tmpdir(),'uni-handoff-'));
  try { assert.deepEqual(getGitState(dir,'main'),{branch:'unknown',commit:null,dirty:null}); }
  finally { rmSync(dir,{recursive:true,force:true}); }
});
test('handoff reports exact real Git HEAD and dirty state', () => {
  const dir = mkdtempSync(join(tmpdir(),'uni-handoff-'));
  const git = (...args) => {
    const result = spawnSync('git',args,{cwd:dir,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    return result.stdout.trim();
  };
  try {
    git('init','-b','main');
    writeFileSync(join(dir,'file.txt'),'fixture');
    git('add','file.txt');
    git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m','fixture');
    const sha = git('rev-parse','HEAD');
    assert.deepEqual(getGitState(dir),{branch:'main',commit:sha,dirty:false});
    writeFileSync(join(dir,'untracked.txt'),'fixture');
    assert.equal(getGitState(dir).dirty,true);
    git('checkout','--detach','HEAD');
    assert.equal(getGitState(dir,'work/fixture').branch,'work/fixture');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
test('handoff report includes evidence, distinguishes tests from deployment and excludes raw values', async () => {
  const snapshot = {
    generatedAt:'2026-12-26T00:00:00.000Z',
    git:{branch:'main',commit:'a'.repeat(40),dirty:false},
    metrics:await readProjectMetrics(),
    checks:{test:parseTapSummary(tap(),0),build:'PASS',rawLog:'secret-should-never-print'},
    missingDocs:[],accessCode:'private-access-code'
  };
  const report = renderReport(snapshot);
  assert.match(report, /Verification: \*\*PASS\*\*/);
  assert.match(report, /Passed: 3/);
  assert.ok(report.includes(snapshot.metrics.model));
  assert.ok(report.includes(snapshot.metrics.embeddingModel));
  assert.ok(report.includes('/blob/'+'a'.repeat(40)+'/AGENTS.md'));
  assert.match(report, /no live LLM quality or production deployment is verified/);
  assert.doesNotMatch(report,/secret-should-never-print|private-access-code/);
  assert.equal(isSuccessful(snapshot),true);
  assert.deepEqual(requiredDocs,['AGENTS.md','docs/AGENTS.md','docs/HANDOFF.md','docs/TASKS.md',
    'docs/PROJECT_STATUS.md','docs/ARCHITECTURE.md','docs/CHANGELOG.md','docs/UI_UX_GUIDELINES.md']);
  assert.ok(report.includes('/blob/'+'a'.repeat(40)+'/docs/AGENTS.md'));
  const failed = {...snapshot,missingDocs:['docs/HANDOFF.md']};
  assert.equal(isSuccessful(failed),false);
  assert.match(renderReport(failed),/Missing\/empty: `docs\/HANDOFF.md`/);
  assert.equal(isSuccessful({...snapshot,metrics:null}),false);
  assert.equal(isSuccessful({...snapshot,checks:{...snapshot.checks,build:'FAIL'}}),false);
});
