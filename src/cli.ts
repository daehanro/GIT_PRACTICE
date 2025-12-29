#!/usr/bin/env node
/**
 * Command-line entry point for the Kookmin lineup notes.
 *
 * The CLI loads structured content (the README default or a JSON file),
 * validates it through the content service and prints the introduction and/or
 * lineup. Every failure is caught at the top-level boundary and reported as a
 * single concise line on stderr — no stack traces — with a deterministic exit
 * code: `0` success, `1` content failure, `2` invalid usage.
 */

import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { describeValue } from './core/errors.ts';
import {
  DEFAULT_CONTENT,
  formatContentError,
  loadContentFromFile,
  renderContent,
  renderIntro,
  renderLineup,
} from './services/contentService.ts';
import type { FestivalContent } from './content/types.ts';

/** Exit codes returned by {@link runCli}. */
export const CLI_EXIT_CODES = {
  /** The requested block was rendered successfully. */
  ok: 0,
  /** Content could not be loaded, validated or rendered. */
  failure: 1,
  /** The command line was malformed (unknown command or option). */
  usage: 2,
} as const;

/** Supported CLI commands. */
export type CliCommand = 'all' | 'intro' | 'lineup' | 'help';

/** Parsed command-line arguments. */
export interface ParsedCliArgs {
  readonly command: CliCommand;
  readonly file: string | null;
}

/** Sinks used by {@link runCli}; injectable for tests. */
export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

/** Thrown when the command line cannot be parsed. */
export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliUsageError';
  }
}

/** Help text printed by `--help`. */
export const USAGE_TEXT = [
  'Kookmin lineup notes CLI',
  '',
  'Usage:',
  '  node src/cli.ts [command] [options]',
  '',
  'Commands:',
  '  all      Print the introduction and lineup (default)',
  '  intro    Print the self-introduction block only',
  '  lineup   Print the Korean lineup sentences only',
  '  help     Show this help message',
  '',
  'Options:',
  '  -f, --file <path>  Load structured content from a JSON file',
  '  -h, --help         Show this help message',
  '',
  'Exit codes:',
  '  0  success',
  '  1  content could not be loaded, validated or rendered',
  '  2  invalid command-line usage',
].join('\n');

/**
 * Parses raw command-line arguments into a command and optional file path.
 *
 * @param argv - Arguments after the script name (e.g. `process.argv.slice(2)`).
 * @returns The parsed command and file path (`null` when no file is given).
 * @throws {CliUsageError} If an argument is not a string, an option is unknown, a command is unknown or `--file` has no value.
 */
export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  if (!Array.isArray(argv)) {
    throw new CliUsageError(`arguments must be an array, received ${describeValue(argv)}`);
  }

  let command: CliCommand = 'all';
  let commandSet = false;
  let file: string | null = null;

  const args: readonly unknown[] = argv;
  for (let index = 0; index < args.length; index += 1) {
    const raw = args[index];
    if (typeof raw !== 'string') {
      throw new CliUsageError(`arguments must be strings, received ${describeValue(raw)}`);
    }
    if (raw === '-h' || raw === '--help') {
      return { command: 'help', file: null };
    }
    if (raw === '-f' || raw === '--file') {
      const next = args[index + 1];
      if (typeof next !== 'string' || next.trim().length === 0) {
        throw new CliUsageError(`option ${raw} requires a non-empty file path`);
      }
      file = next.trim();
      index += 1;
      continue;
    }
    if (raw.startsWith('--file=')) {
      const value = raw.slice('--file='.length).trim();
      if (value.length === 0) {
        throw new CliUsageError('option --file requires a non-empty file path');
      }
      file = value;
      continue;
    }
    if (raw.startsWith('-')) {
      throw new CliUsageError(`unknown option "${raw}"`);
    }
    if (commandSet) {
      throw new CliUsageError(`unexpected argument "${raw}"`);
    }
    if (raw === 'all' || raw === 'intro' || raw === 'lineup' || raw === 'help') {
      command = raw;
      commandSet = true;
      continue;
    }
    throw new CliUsageError(`unknown command "${raw}"`);
  }

  return { command, file };
}

/** Resolves the content to render: the README default or the requested JSON file. */
function resolveContent(file: string | null): FestivalContent {
  if (file === null) {
    return DEFAULT_CONTENT;
  }
  return loadContentFromFile(file);
}

/** Renders the requested block from validated content. */
function renderCommand(command: Exclude<CliCommand, 'help'>, content: FestivalContent): string {
  switch (command) {
    case 'intro':
      return renderIntro(content);
    case 'lineup':
      return renderLineup(content);
    case 'all':
      return renderContent(content);
  }
}

/**
 * Runs the CLI without ever throwing.
 *
 * All errors are caught at this boundary: usage problems are reported with
 * exit code `2`, content validation or loading failures with exit code `1`,
 * and stack traces are never printed.
 *
 * @param argv - Arguments after the script name; defaults to `process.argv.slice(2)`.
 * @param io - Output sinks; defaults to `console.log` / `console.error`.
 * @returns The process exit code from {@link CLI_EXIT_CODES}.
 */
export function runCli(
  argv: readonly string[] = process.argv.slice(2),
  io: Partial<CliIo> = {},
): number {
  const stdout = io.stdout ?? ((text: string) => console.log(text));
  const stderr = io.stderr ?? ((text: string) => console.error(text));

  try {
    const { command, file } = parseCliArgs(argv);
    if (command === 'help') {
      stdout(USAGE_TEXT);
      return CLI_EXIT_CODES.ok;
    }
    const content = resolveContent(file);
    stdout(renderCommand(command, content));
    return CLI_EXIT_CODES.ok;
  } catch (error) {
    if (error instanceof CliUsageError) {
      stderr(`Error: ${error.message}`);
      stderr('Run with --help to see available commands.');
      return CLI_EXIT_CODES.usage;
    }
    stderr(`Error: ${formatContentError(error)}`);
    return CLI_EXIT_CODES.failure;
  }
}

/** Returns `true` when this module is the script Node.js was invoked with. */
function isInvokedDirectly(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  try {
    return pathToFileURL(resolve(entry)).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isInvokedDirectly()) {
  process.exitCode = runCli();
}
