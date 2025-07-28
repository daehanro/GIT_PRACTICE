/**
 * Shared content types for the structured README copy.
 *
 * The modules under `src/content/` hold the human-facing Korean copy that used
 * to live only in `README.md`. Keeping the copy in typed modules lets tests and
 * renderers consume it without scraping Markdown, while `README.md` remains the
 * single source of truth for the prose.
 */

/** Self-introduction shown at the top of the README. */
export interface Profile {
  /** One-line greeting, e.g. `안녕하세요 반갑습니다.`. */
  readonly greeting: string;
  /** Short self-introduction sentence, e.g. `저는 대한입니다.`. */
  readonly introduction: string;
  /** Name the author introduces themselves with, e.g. `대한`. */
  readonly name: string;
}

/**
 * One README lineup row: a festival day, its acts in README order and an
 * optional favourite act.
 */
export interface LineupEntry {
  /** Festival day number; validated against `MIN_DAY`..`MAX_DAY` on use. */
  readonly day: number;
  /** Artist names announced for that day, in README order. */
  readonly artists: readonly string[];
  /** Favourite act for that day, or `null` when none is highlighted. */
  readonly favorite: string | null;
}

/** Everything that makes up the structured README copy. */
export interface FestivalContent {
  /** Self-introduction block rendered above the lineup rows. */
  readonly profile: Profile;
  /** Lineup rows rendered in README order. */
  readonly lineup: readonly LineupEntry[];
}
