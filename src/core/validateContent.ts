/**
 * Validation and normalisation for the structured festival content.
 *
 * Every validator accepts `unknown` input, checks types and boundaries, and
 * either returns a normalised copy or throws a typed error from
 * {@link ./errors.ts} carrying the dotted path of the offending field.
 */

import type { Profile } from '../content/types.ts';
import {
  AggregateValidationError,
  DuplicateArtistError,
  DuplicateDayError,
  EmptyValueError,
  FieldTooLongError,
  InvalidTypeError,
  OutOfRangeError,
  describeValue,
  isValidationError,
  joinPath,
} from './errors.ts';
import type { ValidationIssue } from './errors.ts';

/** Lowest festival day that can be described by a lineup. */
export const MIN_DAY = 1;

/** Highest festival day that can be described by a lineup. */
export const MAX_DAY = 5;

/** Longest accepted prose field (`greeting`, `introduction`) after trimming. */
export const MAX_TEXT_LENGTH = 200;

/** Longest accepted name-like field (profile name, artist, favourite) after normalisation. */
export const MAX_NAME_LENGTH = 80;

/** Highest number of artists accepted for a single festival day. */
export const MAX_ARTISTS_PER_DAY = 20;

/** Validated, whitespace-normalised lineup row. */
export interface NormalizedLineupEntry {
  readonly day: number;
  readonly artists: readonly string[];
  readonly favorite: string | null;
}

/** Validated, whitespace-normalised festival content. */
export interface NormalizedFestivalContent {
  readonly profile: Profile;
  readonly lineup: readonly NormalizedLineupEntry[];
}

/** Type guard for non-null, non-array objects. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Collapses internal whitespace and trims the edges of an artist name.
 *
 * @param raw - Artist name as typed by a human.
 * @returns The canonical, single-spaced form of the name.
 * @throws {InvalidTypeError} If `raw` is not a string.
 */
export function normalizeName(raw: string): string {
  if (typeof raw !== 'string') {
    throw new InvalidTypeError('name', `must be a string, received ${describeValue(raw)}`);
  }
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Validates a human-readable text field.
 *
 * @param value - Candidate value.
 * @param fieldPath - Path used for error reporting.
 * @param maxLength - Longest accepted trimmed length; defaults to {@link MAX_TEXT_LENGTH}.
 * @returns The trimmed text.
 * @throws {InvalidTypeError} If `value` is not a string.
 * @throws {EmptyValueError} If `value` is empty or whitespace only.
 * @throws {FieldTooLongError} If the trimmed text exceeds `maxLength` characters.
 */
export function validateText(
  value: unknown,
  fieldPath = 'text',
  maxLength = MAX_TEXT_LENGTH,
): string {
  if (typeof value !== 'string') {
    throw new InvalidTypeError(fieldPath, `must be a string, received ${describeValue(value)}`);
  }
  const text = value.trim();
  if (text.length === 0) {
    throw new EmptyValueError(fieldPath, 'must not be blank');
  }
  if (text.length > maxLength) {
    throw new FieldTooLongError(
      fieldPath,
      `must be at most ${maxLength} characters, received ${text.length}`,
    );
  }
  return text;
}

/**
 * Validates a required name-like field and returns its whitespace-normalised form.
 *
 * @throws {InvalidTypeError} If `value` is not a string.
 * @throws {EmptyValueError} If `value` normalises to an empty string.
 * @throws {FieldTooLongError} If the normalised name exceeds `maxLength` characters.
 */
function validateNameField(
  value: unknown,
  fieldPath: string,
  label: string,
  maxLength = MAX_NAME_LENGTH,
): string {
  if (typeof value !== 'string') {
    throw new InvalidTypeError(fieldPath, `must be a string, received ${describeValue(value)}`);
  }
  const name = normalizeName(value);
  if (name.length === 0) {
    throw new EmptyValueError(fieldPath, `${label} must not be blank`);
  }
  if (name.length > maxLength) {
    throw new FieldTooLongError(
      fieldPath,
      `${label} must be at most ${maxLength} characters, received ${name.length}`,
    );
  }
  return name;
}

/**
 * Validates one artist name.
 *
 * @param value - Candidate artist name.
 * @param fieldPath - Path used for error reporting.
 * @returns The trimmed, single-spaced artist name.
 * @throws {InvalidTypeError} If `value` is not a string.
 * @throws {EmptyValueError} If `value` is blank.
 */
export function validateArtistName(value: unknown, fieldPath = 'artist'): string {
  return validateNameField(value, fieldPath, 'artist name');
}

/**
 * Validates the self-introduction profile.
 *
 * @param value - Candidate profile object.
 * @param fieldPath - Path used for error reporting.
 * @returns A normalised copy with trimmed, non-blank fields.
 * @throws {InvalidTypeError} If the profile or any field has the wrong type.
 * @throws {EmptyValueError} If any required field is blank.
 */
export function validateProfile(value: unknown, fieldPath = 'profile'): Profile {
  if (!isRecord(value)) {
    throw new InvalidTypeError(fieldPath, `must be an object, received ${describeValue(value)}`);
  }
  return {
    greeting: validateText(value.greeting, joinPath(fieldPath, 'greeting')),
    introduction: validateText(value.introduction, joinPath(fieldPath, 'introduction')),
    name: validateNameField(value.name, joinPath(fieldPath, 'name'), 'profile name'),
  };
}

/**
 * Validates a festival day number.
 *
 * @param value - Candidate day number.
 * @param fieldPath - Path used for error reporting.
 * @returns The validated day number.
 * @throws {InvalidTypeError} If `value` is not an integer number.
 * @throws {OutOfRangeError} If `value` is outside {@link MIN_DAY}..{@link MAX_DAY}.
 */
export function validateDay(value: unknown, fieldPath = 'day'): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new InvalidTypeError(fieldPath, `must be an integer, received ${describeValue(value)}`);
  }
  if (value < MIN_DAY || value > MAX_DAY) {
    throw new OutOfRangeError(
      fieldPath,
      `must be between ${MIN_DAY} and ${MAX_DAY}, received ${value}`,
    );
  }
  return value;
}

/**
 * Validates the optional favourite artist of a lineup row.
 *
 * @param value - Candidate favourite, `null`/`undefined` when none is marked.
 * @param fieldPath - Path used for error reporting.
 * @returns The normalised favourite name, or `null` when none is marked.
 * @throws {InvalidTypeError} If `value` is neither a string nor `null`/`undefined`.
 * @throws {EmptyValueError} If `value` is a blank string.
 * @throws {FieldTooLongError} If the normalised favourite exceeds {@link MAX_NAME_LENGTH}.
 */
export function validateFavorite(value: unknown, fieldPath = 'favorite'): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new InvalidTypeError(
      fieldPath,
      `must be a string or null, received ${describeValue(value)}`,
    );
  }
  const name = normalizeName(value);
  if (name.length === 0) {
    throw new EmptyValueError(fieldPath, 'favourite artist must not be blank');
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw new FieldTooLongError(
      fieldPath,
      `favourite artist must be at most ${MAX_NAME_LENGTH} characters, received ${name.length}`,
    );
  }
  return name;
}

/**
 * Validates one lineup row and returns its normalised copy.
 *
 * Artist names are trimmed and single-spaced, blank names are rejected and
 * duplicates are detected case-insensitively. When the favourite matches an
 * artist name (ignoring case) the artist's canonical spelling is kept.
 *
 * @param value - Candidate lineup row.
 * @param fieldPath - Path used for error reporting.
 * @returns The normalised lineup row.
 * @throws {InvalidTypeError} If the row or any field has the wrong type.
 * @throws {OutOfRangeError} If the day is outside {@link MIN_DAY}..{@link MAX_DAY}
 *   or the row lists more than {@link MAX_ARTISTS_PER_DAY} artists.
 * @throws {EmptyValueError} If `artists` or `favorite` is empty/blank.
 * @throws {DuplicateArtistError} If two artists normalise to the same name.
 * @throws {FieldTooLongError} If an artist or favourite name exceeds {@link MAX_NAME_LENGTH}.
 */
export function validateLineupEntry(
  value: unknown,
  fieldPath = 'entry',
): NormalizedLineupEntry {
  if (!isRecord(value)) {
    throw new InvalidTypeError(fieldPath, `must be an object, received ${describeValue(value)}`);
  }

  const day = validateDay(value.day, joinPath(fieldPath, 'day'));

  const rawArtists = value.artists;
  const artistsPath = joinPath(fieldPath, 'artists');
  if (!Array.isArray(rawArtists)) {
    throw new InvalidTypeError(
      artistsPath,
      `must be an array, received ${describeValue(rawArtists)}`,
    );
  }
  if (rawArtists.length === 0) {
    throw new EmptyValueError(artistsPath, 'must contain at least one artist');
  }
  if (rawArtists.length > MAX_ARTISTS_PER_DAY) {
    throw new OutOfRangeError(
      artistsPath,
      `must contain at most ${MAX_ARTISTS_PER_DAY} artists, received ${rawArtists.length}`,
    );
  }

  const artists: string[] = [];
  const seenNames = new Map<string, number>();
  const artistList: readonly unknown[] = rawArtists;
  artistList.forEach((rawArtist, index) => {
    const artistPath = `${artistsPath}[${index}]`;
    const name = validateArtistName(rawArtist, artistPath);
    const key = name.toLowerCase();
    const firstIndex = seenNames.get(key);
    if (firstIndex !== undefined) {
      throw new DuplicateArtistError(
        artistPath,
        `duplicate artist in lineup: ${name} (first seen at ${artistsPath}[${firstIndex}])`,
      );
    }
    seenNames.set(key, index);
    artists.push(name);
  });

  const rawFavorite = validateFavorite(value.favorite, joinPath(fieldPath, 'favorite'));
  const favorite =
    rawFavorite === null
      ? null
      : (artists.find((name) => name.toLowerCase() === rawFavorite.toLowerCase()) ?? rawFavorite);

  return { day, artists, favorite };
}

/**
 * Validates a list of lineup rows, rejecting duplicate festival days.
 *
 * @param value - Candidate array of lineup rows.
 * @param fieldPath - Path used for error reporting.
 * @returns Normalised lineup rows in input order.
 * @throws {InvalidTypeError} If `value` is not an array or a row is malformed.
 * @throws {OutOfRangeError} If a row describes an unsupported day.
 * @throws {EmptyValueError} If a row has no artists or a blank field.
 * @throws {DuplicateArtistError} If a row repeats an artist.
 * @throws {DuplicateDayError} If two rows share a festival day.
 */
export function validateLineupEntries(
  value: unknown,
  fieldPath = 'lineup',
): NormalizedLineupEntry[] {
  if (!Array.isArray(value)) {
    throw new InvalidTypeError(fieldPath, `must be an array, received ${describeValue(value)}`);
  }

  const entries: NormalizedLineupEntry[] = [];
  const seenDays = new Map<number, number>();
  const rawEntries: readonly unknown[] = value;
  rawEntries.forEach((rawEntry, index) => {
    const entryPath = `${fieldPath}[${index}]`;
    const normalized = validateLineupEntry(rawEntry, entryPath);
    const firstIndex = seenDays.get(normalized.day);
    if (firstIndex !== undefined) {
      throw new DuplicateDayError(
        joinPath(entryPath, 'day'),
        `duplicate festival day in content: ${normalized.day} (first listed at ${fieldPath}[${firstIndex}].day)`,
      );
    }
    seenDays.set(normalized.day, index);
    entries.push(normalized);
  });
  return entries;
}

/**
 * Validates the complete structured festival content and returns a normalised copy.
 *
 * @param value - Candidate content object with `profile` and `lineup` fields.
 * @param fieldPath - Root path used for error reporting.
 * @returns Normalised profile and lineup rows.
 * @throws {InvalidTypeError} If the content or any nested field has the wrong type.
 * @throws {OutOfRangeError} If a lineup row uses an unsupported day.
 * @throws {EmptyValueError} If a required field is blank or a lineup row has no artists.
 * @throws {DuplicateArtistError} If a row repeats an artist.
 * @throws {DuplicateDayError} If a festival day appears twice.
 */
export function validateContent(
  value: unknown,
  fieldPath = 'content',
): NormalizedFestivalContent {
  if (!isRecord(value)) {
    throw new InvalidTypeError(fieldPath, `must be an object, received ${describeValue(value)}`);
  }
  return {
    profile: validateProfile(value.profile, joinPath(fieldPath, 'profile')),
    lineup: validateLineupEntries(value.lineup, joinPath(fieldPath, 'lineup')),
  };
}

/**
 * Checks whether a value is an integer festival day inside {@link MIN_DAY}..{@link MAX_DAY}.
 *
 * @param value - Candidate value of any type.
 * @returns `true` when the value is a usable festival day.
 */
export function isValidDay(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_DAY &&
    value <= MAX_DAY
  );
}

/** Converts a caught validation error into a plain issue, or `null` for unexpected errors. */
function issueFromError(error: unknown): ValidationIssue | null {
  if (isValidationError(error)) {
    return { fieldPath: error.fieldPath, code: error.code, detail: error.detail };
  }
  return null;
}

/** Runs `validate` and records the thrown validation issue instead of aborting the traversal. */
function captureIssue(issues: ValidationIssue[], validate: () => unknown): void {
  try {
    validate();
  } catch (error) {
    const issue = issueFromError(error);
    if (issue === null) {
      throw error;
    }
    issues.push(issue);
  }
}

/** Collects every profile field issue instead of stopping at the first blank or long field. */
function collectProfileIssues(
  record: Record<string, unknown>,
  profilePath: string,
  issues: ValidationIssue[],
): void {
  captureIssue(issues, () =>
    validateText(record.greeting, joinPath(profilePath, 'greeting')),
  );
  captureIssue(issues, () =>
    validateText(record.introduction, joinPath(profilePath, 'introduction')),
  );
  captureIssue(issues, () =>
    validateNameField(record.name, joinPath(profilePath, 'name'), 'profile name'),
  );
}

/** Collects blank, non-string, too-long and duplicate artist issues for one row. */
function collectArtistIssues(
  rawArtists: readonly unknown[],
  artistsPath: string,
  issues: ValidationIssue[],
): void {
  const seenNames = new Map<string, number>();
  rawArtists.forEach((rawArtist, index) => {
    const artistPath = `${artistsPath}[${index}]`;
    let name: string;
    try {
      name = validateArtistName(rawArtist, artistPath);
    } catch (error) {
      const issue = issueFromError(error);
      if (issue === null) {
        throw error;
      }
      issues.push(issue);
      return;
    }
    const key = name.toLowerCase();
    const firstIndex = seenNames.get(key);
    if (firstIndex !== undefined) {
      issues.push({
        fieldPath: artistPath,
        code: 'duplicate-artist',
        detail: `duplicate artist in lineup: ${name} (first seen at ${artistsPath}[${firstIndex}])`,
      });
      return;
    }
    seenNames.set(key, index);
  });
}

/** Collects every issue of one lineup row without throwing on validation problems. */
function collectLineupEntryIssues(
  value: unknown,
  entryPath: string,
  issues: ValidationIssue[],
): void {
  if (!isRecord(value)) {
    issues.push({
      fieldPath: entryPath,
      code: 'invalid-type',
      detail: `must be an object, received ${describeValue(value)}`,
    });
    return;
  }

  captureIssue(issues, () => validateDay(value.day, joinPath(entryPath, 'day')));

  const artistsPath = joinPath(entryPath, 'artists');
  const rawArtists = value.artists;
  if (!Array.isArray(rawArtists)) {
    issues.push({
      fieldPath: artistsPath,
      code: 'invalid-type',
      detail: `must be an array, received ${describeValue(rawArtists)}`,
    });
  } else {
    if (rawArtists.length === 0) {
      issues.push({
        fieldPath: artistsPath,
        code: 'empty-value',
        detail: 'must contain at least one artist',
      });
    }
    if (rawArtists.length > MAX_ARTISTS_PER_DAY) {
      issues.push({
        fieldPath: artistsPath,
        code: 'out-of-range',
        detail: `must contain at most ${MAX_ARTISTS_PER_DAY} artists, received ${rawArtists.length}`,
      });
    }
    if (rawArtists.length > 0) {
      collectArtistIssues(rawArtists, artistsPath, issues);
    }
  }

  captureIssue(issues, () =>
    validateFavorite(value.favorite, joinPath(entryPath, 'favorite')),
  );
}

/**
 * Collects every validation issue in `value` without stopping at the first one.
 *
 * The traversal mirrors {@link validateContent} but records each problem as a
 * plain {@link ValidationIssue} so callers can report all blank fields, bad
 * days, malformed rows and duplicates in a single pass.
 *
 * @param value - Candidate content object.
 * @param fieldPath - Root path used for issue paths; defaults to `content`.
 * @returns Every issue found in traversal order; empty when `value` is valid.
 */
export function collectContentIssues(value: unknown, fieldPath = 'content'): ValidationIssue[] {
  if (!isRecord(value)) {
    return [
      {
        fieldPath,
        code: 'invalid-type',
        detail: `must be an object, received ${describeValue(value)}`,
      },
    ];
  }

  const issues: ValidationIssue[] = [];

  const profilePath = joinPath(fieldPath, 'profile');
  if (!isRecord(value.profile)) {
    issues.push({
      fieldPath: profilePath,
      code: 'invalid-type',
      detail: `must be an object, received ${describeValue(value.profile)}`,
    });
  } else {
    collectProfileIssues(value.profile, profilePath, issues);
  }

  const lineupPath = joinPath(fieldPath, 'lineup');
  const rawLineup = value.lineup;
  if (!Array.isArray(rawLineup)) {
    issues.push({
      fieldPath: lineupPath,
      code: 'invalid-type',
      detail: `must be an array, received ${describeValue(rawLineup)}`,
    });
    return issues;
  }

  const seenDays = new Map<number, number>();
  const rows: readonly unknown[] = rawLineup;
  rows.forEach((rawEntry, index) => {
    const entryPath = `${lineupPath}[${index}]`;
    collectLineupEntryIssues(rawEntry, entryPath, issues);

    const day = isRecord(rawEntry) && isValidDay(rawEntry.day) ? rawEntry.day : null;
    if (day === null) {
      return;
    }
    const firstIndex = seenDays.get(day);
    if (firstIndex !== undefined) {
      issues.push({
        fieldPath: joinPath(entryPath, 'day'),
        code: 'duplicate-day',
        detail: `duplicate festival day in content: ${day} (first listed at ${lineupPath}[${firstIndex}].day)`,
      });
      return;
    }
    seenDays.set(day, index);
  });

  return issues;
}

/**
 * Validates content and throws a single {@link AggregateValidationError} listing
 * every problem instead of stopping at the first one.
 *
 * @param value - Candidate content object.
 * @param fieldPath - Root path used for error reporting; defaults to `content`.
 * @returns The validated, normalised content when there are no issues.
 * @throws {AggregateValidationError} If one or more validation issues exist.
 */
export function assertValidContent(
  value: unknown,
  fieldPath = 'content',
): NormalizedFestivalContent {
  const issues = collectContentIssues(value, fieldPath);
  if (issues.length > 0) {
    throw new AggregateValidationError(issues, fieldPath);
  }
  try {
    return validateContent(value, fieldPath);
  } catch (error) {
    const issue = issueFromError(error);
    if (issue === null) {
      throw error;
    }
    throw new AggregateValidationError([issue], fieldPath);
  }
}
