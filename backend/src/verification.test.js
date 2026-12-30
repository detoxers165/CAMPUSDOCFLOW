import test from 'node:test';
import assert from 'node:assert/strict';
import { overallResult, isDuplicateAcrossApplications } from './verification.js';

test('overall result fails when any check fails', () => {
  assert.equal(overallResult([{result:'pass'},{result:'fail'}]), 'fail');
});
test('overall result is uncertain when there are no failures but an uncertain check', () => {
  assert.equal(overallResult([{result:'pass'},{result:'uncertain'}]), 'uncertain');
});
test('overall result passes only when every automated check passes', () => {
  assert.equal(overallResult([{result:'pass'},{result:'pass'}]), 'pass');
});
test('duplicate check detects earlier uploads across applications and same-batch duplicates', () => {
  const apps=[{id:'a',documents:[{sha256:'abc'}]}];
  assert.equal(isDuplicateAcrossApplications(apps,'b','abc'), true);
  assert.equal(isDuplicateAcrossApplications(apps,'b','xyz',['xyz']), true);
  assert.equal(isDuplicateAcrossApplications(apps,'b','new'), false);
});
