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
 * @throws {InvalidTypeError} If `profile` is not an object or a field is not a string.
 * @throws {EmptyValueError} If a required profile field is blank.
 */
export function profileLines(profile: Profile = PROFILE): string[] {
  const normalized = validateProfile(profile, 'profile');
  return [normalized.greeting, normalized.introduction];
}
