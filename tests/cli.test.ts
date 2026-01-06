import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CLI_EXIT_CODES,
  CliUsageError,
  USAGE_TEXT,
  parseCliArgs,
  runCli,
} from '../src/cli.ts';
import type { CliIo } from '../src/cli.ts';

const fixture = (name: string): string =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

const cliPath = fileURLToPath(new URL('../src/cli.ts', import.meta.url));

function createIo(): { io: CliIo; stdout: string[]; stderr: string[] } {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    io: {
      stdout: (text) => stdout.push(text),
      stderr: (text) => stderr.push(text),
    },
    stdout,
    stderr,
  };
}

const DEFAULT_RENDERED = [
  '안녕하세요 반갑습니다.',
  '저는 대한입니다.',
  '',
  '국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나',
  '저는 최예나 좋아합니다.',
].join('\n');

describe('parseCliArgs', () => {
  it('defaults to rendering everything from the README content', () => {
    assert.deepEqual(parseCliArgs([]), { command: 'all', file: null });
  });

  it('accepts the documented commands', () => {
    assert.deepEqual(parseCliArgs(['all']), { command: 'all', file: null });
    assert.deepEqual(parseCliArgs(['intro']), { command: 'intro', file: null });
    assert.deepEqual(parseCliArgs(['lineup']), { command: 'lineup', file: null });
  });

  it('accepts --file, -f and --file= forms', () => {
    assert.deepEqual(parseCliArgs(['lineup', '--file', 'data.json']), {
      command: 'lineup',
      file: 'data.json',
    });
    assert.deepEqual(parseCliArgs(['-f', ' data.json ', 'intro']), {
      command: 'intro',
      file: 'data.json',
    });
    assert.deepEqual(parseCliArgs(['--file=data.json']), {
      command: 'all',
      file: 'data.json',
    });
  });

  it('lets --help win regardless of position', () => {
    assert.deepEqual(parseCliArgs(['--help']), { command: 'help', file: null });
    assert.deepEqual(parseCliArgs(['intro', '-h']), { command: 'help', file: null });
    assert.deepEqual(parseCliArgs(['help']), { command: 'help', file: null });
  });

  it('rejects unknown commands and options', () => {
    assert.throws(() => parseCliArgs(['nope']), CliUsageError);
    assert.throws(() => parseCliArgs(['--nope']), /unknown option "--nope"/);
  });

  it('rejects unexpected positional arguments', () => {
    assert.throws(() => parseCliArgs(['intro', 'lineup']), /unexpected argument "lineup"/);
  });

  it('rejects --file without a value', () => {
    assert.throws(() => parseCliArgs(['--file']), /requires a non-empty file path/);
    assert.throws(() => parseCliArgs(['--file=']), /requires a non-empty file path/);
    assert.throws(() => parseCliArgs(['-f', '   ']), /requires a non-empty file path/);
  });

  it('rejects non-string arguments', () => {
    assert.throws(() => parseCliArgs([42] as unknown as string[]), CliUsageError);
    assert.throws(() => parseCliArgs(null as unknown as string[]), CliUsageError);
  });
});
