import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// 使用项目已有的 TypeScript 编译器，保持 Node 20 兼容，无需新增测试依赖。
const source = await readFile(
  new URL('../src/utils/recruitDeadlineValue.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { normalizeDeadlineInput, isRecruitDeadlinePast, parseRecruitDeadline } =
  await import(
    `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
  );

test('datetime-local 按墙钟时间序列化并补齐秒数', () => {
  assert.equal(normalizeDeadlineInput('2027-03-01T23:59'), '2027-03-01 23:59:00');
  assert.equal(normalizeDeadlineInput('2027-03-01T23:59:07'), '2027-03-01 23:59:07');
  for (const invalid of [
    '',
    '2027-02-29T12:00',
    '2027-03-01T24:00',
    '0000-01-01T00:00',
    '2027-03-01T00:00Z',
  ]) {
    assert.equal(normalizeDeadlineInput(invalid), null);
  }
});

test('截止时间使用 UTC+8，恰好等于截止时间时不算超时', () => {
  const deadline = '2027-03-01 23:59:00';
  const at = Date.parse('2027-03-01T15:59:00Z');
  assert.equal(isRecruitDeadlinePast(deadline, at - 1), false);
  assert.equal(isRecruitDeadlinePast(deadline, at), false);
  assert.equal(isRecruitDeadlinePast(deadline, at + 1), true);
  assert.equal(isRecruitDeadlinePast('', at + 1), false);
});

test('接受春招未配置与秋招默认值，保留 rev', () => {
  const spring = { cycle: '2027spring', deadline: '', rev: 0 };
  const autumn = { cycle: '2027autumn', deadline: '2027-10-06 23:59:00', rev: 0 };
  assert.deepEqual(parseRecruitDeadline(spring), spring);
  assert.deepEqual(parseRecruitDeadline(autumn), autumn);
  assert.deepEqual(parseRecruitDeadline({ ...autumn, rev: 2 }), { ...autumn, rev: 2 });
  for (const invalid of [
    null,
    {},
    { ...autumn, rev: -1 },
    { ...autumn, rev: '2' },
    { ...autumn, deadline: 'bad' },
    { ...autumn, cycle: 'bad' },
  ]) {
    assert.throws(() => parseRecruitDeadline(invalid));
  }
});
