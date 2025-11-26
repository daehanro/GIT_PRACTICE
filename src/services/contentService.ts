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
import type { FestivalContent } from '../content/types.ts';
import {
  EmptyValueError,
  InvalidTypeError,
  describeValue,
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
