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
import {
  BOUNDARY_FIXTURE_FILE,
  EXPECTED_BOUNDARY_LINES,
  INVALID_FIXTURE_FILES,
} from './fixtures/content.fixtures.ts';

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

describe('runCli', () => {
  it('prints the introduction and lineup by default', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(runCli([], io), CLI_EXIT_CODES.ok);
    assert.deepEqual(stdout, [DEFAULT_RENDERED]);
    assert.deepEqual(stderr, []);
  });

  it('prints only the introduction for the intro command', () => {
    const { io, stdout } = createIo();

    assert.equal(runCli(['intro'], io), CLI_EXIT_CODES.ok);
    assert.deepEqual(stdout, ['안녕하세요 반갑습니다.\n저는 대한입니다.']);
  });

  it('prints only the lineup for the lineup command', () => {
    const { io, stdout } = createIo();

    assert.equal(runCli(['lineup'], io), CLI_EXIT_CODES.ok);
    assert.deepEqual(stdout, [
      ['국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나', '저는 최예나 좋아합니다.'].join(
        '\n',
      ),
    ]);
  });

  it('prints the usage text for --help', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(runCli(['--help'], io), CLI_EXIT_CODES.ok);
    assert.deepEqual(stdout, [USAGE_TEXT]);
    assert.deepEqual(stderr, []);
  });

  it('loads structured content from a JSON file', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(
      runCli(['all', '--file', fixture('content.json')], io),
      CLI_EXIT_CODES.ok,
    );
    assert.deepEqual(stdout, [
      [
        '안녕하세요 반갑습니다.',
        '저는 대한입니다.',
        '',
        '국민대 라인업 2일차 빈지노, Kiss of Life',
        '저는 Kiss of Life 좋아합니다.',
      ].join('\n'),
    ]);
    assert.deepEqual(stderr, []);
  });

  it('reports validation errors with exit code 1 and no stack trace', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(
      runCli(['all', '--file', fixture('invalid-content.json')], io),
      CLI_EXIT_CODES.failure,
    );
    const text = stderr.join('\n');
    assert.equal(stdout.length, 0);
    assert.match(text, /^Error: content\.lineup\[0\]\.day: must be between 1 and 5/);
    assert.match(text, /\(out-of-range\)/);
    assert.ok(!text.includes('    at '));
    assert.ok(!text.includes('node:internal'));
  });

  it('reports malformed JSON and missing files with exit code 1', () => {
    const broken = createIo();
    assert.equal(
      runCli(['--file', fixture('broken-content.json')], broken.io),
      CLI_EXIT_CODES.failure,
    );
    assert.match(broken.stderr.join('\n'), /^Error: content: must be valid JSON/);

    const missing = createIo();
    assert.equal(
      runCli(['--file', fixture('does-not-exist.json')], missing.io),
      CLI_EXIT_CODES.failure,
    );
    assert.match(missing.stderr.join('\n'), /could not be read/);
    assert.ok(!missing.stderr.join('\n').includes('    at '));
  });

  it('reports usage problems with exit code 2', () => {
    const unknownCommand = createIo();
    assert.equal(runCli(['nope'], unknownCommand.io), CLI_EXIT_CODES.usage);
    assert.match(unknownCommand.stderr.join('\n'), /Error: unknown command "nope"/);
    assert.match(unknownCommand.stderr.join('\n'), /--help/);

    const unknownOption = createIo();
    assert.equal(runCli(['--nope'], unknownOption.io), CLI_EXIT_CODES.usage);
    assert.match(unknownOption.stderr.join('\n'), /unknown option "--nope"/);

    const missingValue = createIo();
    assert.equal(runCli(['--file'], missingValue.io), CLI_EXIT_CODES.usage);
    assert.match(missingValue.stderr.join('\n'), /requires a non-empty file path/);
  });
});

describe('cli entry point', () => {
  it('runs directly with node and exits 0 on success', () => {
    const result = spawnSync(process.execPath, [cliPath, 'intro'], {
      encoding: 'utf8',
    });

    assert.equal(result.status, 0);
    assert.equal(result.stdout, '안녕하세요 반갑습니다.\n저는 대한입니다.\n');
    assert.equal(result.stderr, '');
  });

  it('exits 2 on usage errors without a stack trace', () => {
    const result = spawnSync(process.execPath, [cliPath, 'nope'], {
      encoding: 'utf8',
    });

    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /unknown command "nope"/);
    assert.ok(!result.stderr.includes('    at '));
  });

  it('exits 1 on validation errors without a stack trace', () => {
    const result = spawnSync(
      process.execPath,
      [cliPath, '--file', fixture('invalid-content.json')],
      { encoding: 'utf8' },
    );

    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /content\.lineup\[0\]\.day/);
    assert.ok(!result.stderr.includes('    at '));
    assert.ok(!result.stderr.includes('node:internal'));
  });
});

describe('cli fixtures', () => {
  it('renders the boundary fixture file with both day boundaries', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(
      runCli(['all', '--file', fixture(BOUNDARY_FIXTURE_FILE)], io),
      CLI_EXIT_CODES.ok,
    );
    assert.deepEqual(stdout, [EXPECTED_BOUNDARY_LINES.join('\n')]);
    assert.deepEqual(stderr, []);
  });

  it('reads the boundary fixture through the -f short option', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(
      runCli(['lineup', '-f', fixture(BOUNDARY_FIXTURE_FILE)], io),
      CLI_EXIT_CODES.ok,
    );
    assert.deepEqual(stdout, [EXPECTED_BOUNDARY_LINES.slice(3).join('\n')]);
    assert.deepEqual(stderr, []);
  });

  it('renders only the intro for a JSON file', () => {
    const { io, stdout, stderr } = createIo();

    assert.equal(runCli(['intro', '--file', fixture('content.json')], io), CLI_EXIT_CODES.ok);
    assert.deepEqual(stdout, ['안녕하세요 반갑습니다.\n저는 대한입니다.']);
    assert.deepEqual(stderr, []);
  });

  for (const invalid of INVALID_FIXTURE_FILES) {
    it(`prints the exact single-line error for ${invalid.file}`, () => {
      const { io, stdout, stderr } = createIo();

      assert.equal(runCli(['--file', fixture(invalid.file)], io), CLI_EXIT_CODES.failure);
      assert.deepEqual(stdout, []);
      assert.deepEqual(stderr, [`Error: ${invalid.expected.cliLine}`]);
    });
  }

  it('prints the boundary fixture from the process entry point', () => {
    const result = spawnSync(
      process.execPath,
      [cliPath, '--file', fixture(BOUNDARY_FIXTURE_FILE)],
      { encoding: 'utf8' },
    );

    assert.equal(result.status, 0);
    assert.equal(result.stdout, `${EXPECTED_BOUNDARY_LINES.join('\n')}\n`);
    assert.equal(result.stderr, '');
  });
});
