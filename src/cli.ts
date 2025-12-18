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
