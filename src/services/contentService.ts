/**
 * Content service layer for the structured README copy.
 *
 * The service loads structured festival content (in-memory defaults, JSON
 * text or a JSON file), validates and normalises it through
 * {@link validateContent}, and renders the Korean introduction and lineup
 * blocks used by the CLI. Everything returns fresh values and never mutates
 * its inputs, so callers can treat the service as pure apart from the
 * explicit {@link loadContentFromFile} read.
 */

import { readFileSync } from 'node:fs';

import { LINEUP_ENTRIES, favoriteStatement, lineupStatement } from '../content/lineup.ts';
import { PROFILE, profileLines } from '../content/profile.ts';
import type { FestivalContent, PartialFestivalContent } from '../content/types.ts';
import {
  EmptyValueError,
  InvalidTypeError,
  describeValue,
  formatValidationIssue,
  isAggregateValidationError,
  isValidationError,
} from '../core/errors.ts';
import { validateContent } from '../core/validateContent.ts';
import type { NormalizedFestivalContent } from '../core/validateContent.ts';

/** Structured copy of the README introduction and lineup rows. */
export const DEFAULT_CONTENT: FestivalContent = {
  profile: PROFILE,
  lineup: LINEUP_ENTRIES,
};

/**
 * Thrown when a content source (such as a JSON file) cannot be read.
 *
 * Kept separate from the field-level validation errors so callers can tell
 * "the source could not be loaded" apart from "the loaded content is invalid".
 */
export class ContentLoadError extends Error {
  /** Path or identifier of the unreadable source. */
  readonly fieldPath: string;
  /** Explanation of the failure without the `fieldPath: ` prefix. */
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(fieldPath.length === 0 ? detail : `${fieldPath}: ${detail}`);
    this.name = 'ContentLoadError';
    this.fieldPath = fieldPath;
    this.detail = detail;
  }
}

/**
 * Returns the README content mirrored in `src/content/`.
 *
 * @returns The default structured {@link FestivalContent}.
 */
export function loadContent(): FestivalContent {
  return DEFAULT_CONTENT;
}

/**
 * Parses a JSON string and validates it as structured festival content.
 *
 * @param text - Candidate JSON text.
 * @param fieldPath - Root path used for error reporting.
 * @returns The validated, normalised content.
 * @throws {InvalidTypeError} If `text` is not a string or is not valid JSON.
 * @throws {EmptyValueError} If `text` is blank.
 * @throws {InvalidTypeError} / {OutOfRangeError} / {EmptyValueError} / {DuplicateArtistError} / {DuplicateDayError} From content validation.
 */
export function parseContent(
  text: unknown,
  fieldPath = 'content',
): NormalizedFestivalContent {
  if (typeof text !== 'string') {
    throw new InvalidTypeError(
      fieldPath,
      `must be a JSON string, received ${describeValue(text)}`,
    );
  }
  if (text.trim().length === 0) {
    throw new EmptyValueError(fieldPath, 'JSON content must not be blank');
  }

  const withoutBom = text.replace(/^\uFEFF/, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(withoutBom);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new InvalidTypeError(fieldPath, `must be valid JSON (${reason})`);
  }
  return validateContent(parsed, fieldPath);
}

/**
 * Reads a UTF-8 JSON file and validates it as structured festival content.
 *
 * @param filePath - Path to a JSON file containing `profile` and `lineup`.
 * @returns The validated, normalised content.
 * @throws {InvalidTypeError} If `filePath` is not a string.
 * @throws {EmptyValueError} If `filePath` is blank.
 * @throws {ContentLoadError} If the file cannot be read.
 * @throws {InvalidTypeError} / {OutOfRangeError} / {EmptyValueError} / {DuplicateArtistError} / {DuplicateDayError} From JSON parsing and content validation.
 */
export function loadContentFromFile(filePath: unknown): NormalizedFestivalContent {
  if (typeof filePath !== 'string') {
    throw new InvalidTypeError(
      'path',
      `must be a string, received ${describeValue(filePath)}`,
    );
  }
  const path = filePath.trim();
  if (path.length === 0) {
    throw new EmptyValueError('path', 'content file path must not be blank');
  }

  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ContentLoadError(path, `could not be read: ${reason}`);
  }
  return parseContent(text, 'content');
}

/**
 * Validates and normalises structured content against every domain rule.
 *
 * @param content - Content to validate; defaults to {@link DEFAULT_CONTENT}.
 * @returns A normalised copy with trimmed fields and canonical names.
 * @throws {InvalidTypeError} / {OutOfRangeError} / {EmptyValueError} / {DuplicateArtistError} / {DuplicateDayError} If any field is invalid.
 */
export function normalizeContent(
  content: FestivalContent = DEFAULT_CONTENT,
): NormalizedFestivalContent {
  return validateContent(content);
}

/**
 * Normalises partially specified content, filling omitted top-level fields from
 * {@link DEFAULT_CONTENT}.
 *
 * Missing or `undefined` `profile` / `lineup` fall back to the default README
 * content, and an omitted lineup row `favorite` already normalises to `null`.
 * Values that are present but malformed are still rejected, so this only adds
 * defaults for genuinely absent optional fields and never masks invalid input.
 *
 * @param content - Partial content, or `null`/`undefined` for the full default.
 * @returns The validated, normalised content.
 * @throws {InvalidTypeError} If `content` is present but not an object, or any provided field has the wrong type.
 * @throws {OutOfRangeError} / {EmptyValueError} / {FieldTooLongError} / {DuplicateArtistError} / {DuplicateDayError} From content validation.
 */
export function normalizeContentWithFallback(
  content: PartialFestivalContent | null | undefined = DEFAULT_CONTENT,
): NormalizedFestivalContent {
  if (content === null || content === undefined) {
    return validateContent(DEFAULT_CONTENT);
  }
  const candidate: unknown = content;
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    throw new InvalidTypeError(
      'content',
      `must be an object, received ${describeValue(candidate)}`,
    );
  }
  const record = candidate as { readonly profile?: unknown; readonly lineup?: unknown };
  return validateContent(
    {
      profile: record.profile === undefined ? DEFAULT_CONTENT.profile : record.profile,
      lineup: record.lineup === undefined ? DEFAULT_CONTENT.lineup : record.lineup,
    },
    'content',
  );
}

/** Renders the greeting and introduction lines of already-normalised content. */
function renderIntroFrom(normalized: NormalizedFestivalContent): string {
  return profileLines(normalized.profile).join('\n');
}

/** Renders the Korean lineup sentences of already-normalised content. */
function renderLineupFrom(normalized: NormalizedFestivalContent): string {
  const lines: string[] = [];
  for (const entry of normalized.lineup) {
    const favoriteKey = entry.favorite === null ? null : entry.favorite.toLowerCase();
    const favorite =
      favoriteKey === null
        ? undefined
        : entry.artists.find((name) => name.toLowerCase() === favoriteKey);
    lines.push(
      lineupStatement({
        day: entry.day,
        artists: entry.artists,
        favorite: favorite ?? null,
      }),
    );
    if (favorite !== undefined) {
      lines.push(favoriteStatement(favorite));
    }
  }
  return lines.join('\n');
}

/**
 * Renders only the self-introduction block of the structured content.
 *
 * @param content - Content to render; defaults to {@link DEFAULT_CONTENT}.
 * @returns The greeting line followed by the introduction line.
 * @throws {InvalidTypeError} / {OutOfRangeError} / {EmptyValueError} / {DuplicateArtistError} / {DuplicateDayError} If the content is invalid.
 */
export function renderIntro(content: FestivalContent = DEFAULT_CONTENT): string {
  return renderIntroFrom(normalizeContent(content));
}

/**
 * Renders only the Korean lineup sentences of the structured content.
 *
 * @param content - Content to render; defaults to {@link DEFAULT_CONTENT}.
 * @returns One lineup sentence per day, followed by the favourite sentence when the favourite matches an artist; an empty string when there are no lineup rows.
 * @throws {InvalidTypeError} / {OutOfRangeError} / {EmptyValueError} / {DuplicateArtistError} / {DuplicateDayError} If the content is invalid.
 */
export function renderLineup(content: FestivalContent = DEFAULT_CONTENT): string {
  return renderLineupFrom(normalizeContent(content));
}

/**
 * Renders the complete README introduction and lineup block.
 *
 * @param content - Content to render; defaults to {@link DEFAULT_CONTENT}.
 * @returns The introduction block, a blank line and the lineup block; only the introduction when there are no lineup rows.
 * @throws {InvalidTypeError} / {OutOfRangeError} / {EmptyValueError} / {DuplicateArtistError} / {DuplicateDayError} If the content is invalid.
 */
export function renderContent(content: FestivalContent = DEFAULT_CONTENT): string {
  const normalized = normalizeContent(content);
  const intro = renderIntroFrom(normalized);
  const lineup = renderLineupFrom(normalized);
  return lineup.length === 0 ? intro : `${intro}\n\n${lineup}`;
}

/**
 * Formats any error as a single, stack-free line suitable for CLI output.
 *
 * @param error - Caught value of any type.
 * @returns A concise description that includes the field path and error code for validation errors.
 */
export function formatContentError(error: unknown): string {
  if (isAggregateValidationError(error)) {
    return error.message;
  }
  if (isValidationError(error)) {
    const prefix = error.fieldPath.length === 0 ? '' : `${error.fieldPath}: `;
    return `${prefix}${error.detail} (${error.code})`;
  }
  if (error instanceof ContentLoadError) {
    return error.message;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return `unexpected error: ${describeValue(error)}`;
}
