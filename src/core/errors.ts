/**
 * Typed validation errors for the structured festival content.
 *
 * Concrete errors keep the matching native JavaScript prototypes so existing
 * `instanceof TypeError` / `instanceof RangeError` checks keep working, while
 * `ContentValidationError` acts as a shared `instanceof` target and
 * `isValidationError` as a structural guard. Every error carries the dotted
 * path of the offending field (e.g. `content.lineup[0].artists[1]`) together
 * with a machine-readable {@link ValidationErrorCode}.
 */

/** Machine-readable reason for a validation failure. */
export type ValidationErrorCode =
  | 'invalid-type'
  | 'out-of-range'
  | 'too-long'
  | 'empty-value'
  | 'duplicate-artist'
  | 'duplicate-day';

/** Fields exposed by every error thrown from this module. */
export interface ValidationError extends Error {
  /** Machine-readable reason for the failure. */
  readonly code: ValidationErrorCode;
  /** Dotted path of the offending field, including `[index]` segments. */
  readonly fieldPath: string;
  /** Explanation of the failure without the `fieldPath: ` prefix. */
  readonly detail: string;
}

/** Plain, serialisable description of one validation problem. */
export interface ValidationIssue {
  /** Dotted path of the offending field, including `[index]` segments. */
  readonly fieldPath: string;
  /** Machine-readable reason for the failure. */
  readonly code: ValidationErrorCode;
  /** Explanation of the failure without the `fieldPath: ` prefix. */
  readonly detail: string;
}

/**
 * Formats one validation issue or error as a single, stack-free line.
 *
 * @param issue - Validation error or collected issue.
 * @returns `fieldPath: detail (code)`, or `detail (code)` when the path is empty.
 */
export function formatValidationIssue(issue: ValidationIssue): string {
  const prefix = issue.fieldPath.length === 0 ? '' : `${issue.fieldPath}: `;
  return `${prefix}${issue.detail} (${issue.code})`;
}

const brandedErrors = new WeakSet<object>();

/** Marks an error instance as a validation error and returns it unchanged. */
function brand<T extends Error>(error: T): T {
  brandedErrors.add(error);
  return error;
}

/** Returns `true` for errors created by this module. */
export function isValidationError(value: unknown): value is ValidationError {
  return typeof value === 'object' && value !== null && brandedErrors.has(value);
}

/** Joins a parent field path and a child key, e.g. `content.lineup[0]` + `day`. */
export function joinPath(basePath: string, key: string): string {
  return basePath.length === 0 ? key : `${basePath}.${key}`;
}

/** Prefixes `detail` with `fieldPath` when a path is available. */
function formatMessage(fieldPath: string, detail: string): string {
  return fieldPath.length === 0 ? detail : `${fieldPath}: ${detail}`;
}

/** Produces a short, safe description of an unexpected value for error messages. */
export function describeValue(value: unknown): string {
  if (value === undefined) {
    return 'undefined';
  }
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'an array';
  }
  if (typeof value === 'string') {
    return `string (${JSON.stringify(value)})`;
  }
  if (typeof value === 'object') {
    return 'an object';
  }
  if (typeof value === 'function') {
    return 'a function';
  }
  return `${typeof value} (${String(value)})`;
}

/**
 * Shared `instanceof` target for every validation error.
 *
 * Instances are never constructed from this class directly. Concrete errors
 * extend the matching native error (`TypeError`, `RangeError` or `Error`), so
 * a single thrown error satisfies `error instanceof InvalidTypeError`,
 * `error instanceof TypeError` and `error instanceof ContentValidationError`
 * at the same time.
 */
export class ContentValidationError extends Error {
  readonly code!: ValidationErrorCode;
  readonly fieldPath!: string;
  readonly detail!: string;

  static [Symbol.hasInstance](candidate: unknown): boolean {
    return isValidationError(candidate);
  }
}

/** Thrown when a value has the wrong JavaScript type. */
export class InvalidTypeError extends TypeError implements ValidationError {
  readonly code = 'invalid-type' as const;
  readonly fieldPath: string;
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(formatMessage(fieldPath, detail));
    this.name = 'InvalidTypeError';
    this.fieldPath = fieldPath;
    this.detail = detail;
    brand(this);
  }
}

/** Thrown when a numeric value falls outside its allowed range. */
export class OutOfRangeError extends RangeError implements ValidationError {
  readonly code = 'out-of-range' as const;
  readonly fieldPath: string;
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(formatMessage(fieldPath, detail));
    this.name = 'OutOfRangeError';
    this.fieldPath = fieldPath;
    this.detail = detail;
    brand(this);
  }
}

/** Thrown when a string is longer than the field's documented limit. */
export class FieldTooLongError extends RangeError implements ValidationError {
  readonly code = 'too-long' as const;
  readonly fieldPath: string;
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(formatMessage(fieldPath, detail));
    this.name = 'FieldTooLongError';
    this.fieldPath = fieldPath;
    this.detail = detail;
    brand(this);
  }
}

/** Thrown when a required text field or collection is blank or empty. */
export class EmptyValueError extends RangeError implements ValidationError {
  readonly code = 'empty-value' as const;
  readonly fieldPath: string;
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(formatMessage(fieldPath, detail));
    this.name = 'EmptyValueError';
    this.fieldPath = fieldPath;
    this.detail = detail;
    brand(this);
  }
}

/** Thrown when the same artist appears more than once in a single lineup. */
export class DuplicateArtistError extends Error implements ValidationError {
  readonly code = 'duplicate-artist' as const;
  readonly fieldPath: string;
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(formatMessage(fieldPath, detail));
    this.name = 'DuplicateArtistError';
    this.fieldPath = fieldPath;
    this.detail = detail;
    brand(this);
  }
}

/** Thrown when the same festival day appears more than once in the content. */
export class DuplicateDayError extends Error implements ValidationError {
  readonly code = 'duplicate-day' as const;
  readonly fieldPath: string;
  readonly detail: string;

  constructor(fieldPath: string, detail: string) {
    super(formatMessage(fieldPath, detail));
    this.name = 'DuplicateDayError';
    this.fieldPath = fieldPath;
    this.detail = detail;
    brand(this);
  }
}

/**
 * Thrown when content has more than one validation problem.
 *
 * Deliberately *not* branded as a single {@link ValidationError}: the
 * aggregate carries a list of {@link ValidationIssue} values instead of one
 * field path, so `isValidationError` stays `false` for it and callers must
 * branch on `instanceof AggregateValidationError` (or use
 * {@link isAggregateValidationError}). Its `message` joins every issue into a
 * single readable line.
 */
export class AggregateValidationError extends Error {
  /** Root path the issues were collected under. */
  readonly fieldPath: string;
  /** Every issue that was found, in traversal order. */
  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[], fieldPath = 'content') {
    const collected = Object.freeze(issues.map((issue) => ({ ...issue })));
    const count = collected.length;
    const summary = collected.map((issue) => formatValidationIssue(issue)).join('; ');
    const label = count === 1 ? '1 validation issue' : `${count} validation issues`;
    super(formatMessage(fieldPath, count === 0 ? 'no validation issues' : `${label}: ${summary}`));
    this.name = 'AggregateValidationError';
    this.fieldPath = fieldPath;
    this.issues = collected;
  }
}

/** Returns `true` for aggregate validation errors created by this module. */
export function isAggregateValidationError(value: unknown): value is AggregateValidationError {
  return value instanceof AggregateValidationError;
}
