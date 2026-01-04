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
