import type { Profile } from './types.ts';
import { validateProfile } from '../core/validateContent.ts';

/**
 * Author profile mirrored from the top of `README.md`:
 *
 * ```text
 * 안녕하세요 반갑습니다.
 * 저는 대한입니다.
 * ```
 */
export const PROFILE: Profile = {
  greeting: '안녕하세요 반갑습니다.',
  introduction: '저는 대한입니다.',
  name: '대한',
};

/**
 * Returns the profile lines in README order.
 *
 * @param profile - Profile to render; defaults to {@link PROFILE}.
 * @returns The greeting line followed by the introduction line.
 * @throws {TypeError} If `profile` is not an object or a field is not a non-blank string.
 */
export function profileLines(profile: Profile = PROFILE): string[] {
  if (profile === null || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new TypeError(`profile must be an object, received ${describeValue(profile)}`);
  }
  return [
    requireText(profile.greeting, 'profile.greeting'),
    requireText(profile.introduction, 'profile.introduction'),
  ];
}

/** Validates that `value` is a non-blank string and returns its trimmed form. */
function requireText(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${label} must be a string, received ${describeValue(value)}`);
  }
  const text = value.trim();
  if (text.length === 0) {
    throw new RangeError(`${label} must not be blank`);
  }
  return text;
}

/** Produces a short, safe description of an unexpected value for error messages. */
function describeValue(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'an array';
  }
  return `${typeof value} (${String(value)})`;
}
