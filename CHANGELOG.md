# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- TypeScript project skeleton: `package.json` (ESM, Node >= 22.18, `test` / `test:watch` / `typecheck` scripts) and `tsconfig.json` (strict, `NodeNext`, `noEmit`, erasable syntax friendly).
- Core domain module `src/index.ts` exposing `createLineup`, `normalizeName`, `findFavorite`, `formatLineup`, plus the `Artist` / `Lineup` types and `MIN_DAY` / `MAX_DAY` bounds.
- Unit tests in `tests/index.test.ts` built on `node:test` and `node:assert/strict`, covering name normalisation, lineup construction, favourite matching and argument validation.
- Structured README content modules under `src/content/`: `types.ts` (`Profile`, `LineupEntry`, `FestivalContent` interfaces), `profile.ts` (`PROFILE`, `profileLines`) and `lineup.ts` (`LINEUP_ENTRIES`, `findLineupEntry`, `lineupStatement`, `favoriteStatement`, `DAY_SUFFIX`, `LINEUP_PREFIX`).
- `src/index.ts` re-exports the content modules and adds `CONTENT`, `lineupFromEntry`, `createLineups` and `formatContent`, validating every content row (types, day range, duplicate artists and duplicate days) before rendering the Korean README block.
- Content tests in `tests/content.test.ts` verifying the profile/lineup data, boundary validation of the content helpers and that rendered copy still appears verbatim in `README.md`; `tests/index.test.ts` covers the new content-backed domain helpers.
- Repository housekeeping: `.gitignore` for build output, dependencies and coverage artefacts.
- Typed validation error hierarchy in `src/core/errors.ts`: `InvalidTypeError` (extends `TypeError`), `OutOfRangeError` and `EmptyValueError` (extend `RangeError`), `DuplicateArtistError`, `DuplicateDayError`, the shared `ContentValidationError` `instanceof` target, the `isValidationError` guard, `ValidationError` / `ValidationErrorCode` types, and the shared `describeValue` / `joinPath` helpers. Every error exposes `code`, `fieldPath` and `detail`, and its message is prefixed with the field path.
- Content validation and normalisation module `src/core/validateContent.ts` with `MIN_DAY` / `MAX_DAY`, `normalizeName`, `validateText`, `validateArtistName`, `validateProfile`, `validateDay`, `validateFavorite`, `validateLineupEntry`, `validateLineupEntries` and `validateContent`. Validators enforce non-empty profile fields (`greeting`, `introduction`, `name`), integer festival days within bounds, non-empty artist names, case-insensitive duplicate artist detection and duplicate festival day detection, throwing typed errors with dotted field paths (`content.lineup[0].artists[1]`) and returning normalised copies (`NormalizedFestivalContent`, `NormalizedLineupEntry`).
- Validation tests: `tests/errors.test.ts` covers the error hierarchy, prototypes, codes, field-path messages and helpers; `tests/validateContent.test.ts` covers boundary validation, normalisation, duplicate detection, nested field paths and integration through the `src/index.ts` re-exports.
- `src/index.ts` re-exports all error classes, error types and validation helpers, and now throws typed errors with field paths from `createLineup` (`day`, `artists[i]`, `favoriteName`), `lineupFromEntry` (`entry.*`), `createLineups` (`entries[i].*`) and `formatContent` (`content.*`).
- Content service layer `src/services/contentService.ts`: `DEFAULT_CONTENT`, `loadContent`, `parseContent` (JSON text parsing), `loadContentFromFile` (UTF-8 file loading with `ContentLoadError` for read failures), `normalizeContent`, `renderIntro`, `renderLineup`, `renderContent` and `formatContentError` (stack-free single-line error formatting). JSON parsing and file content errors are surface typed validation errors with `content.*` field paths.
- CLI entry point `src/cli.ts` with `runCli`, `parseCliArgs`, `CLI_EXIT_CODES` (`0` success, `1` content failure, `2` usage error), `CliUsageError`, `USAGE_TEXT` and the `all` / `intro` / `lineup` / `help` commands plus `-f/--file` JSON loading. A top-level `try/catch` boundary catches everything, prints concise `Error: ...` lines to stderr without stack traces and sets `process.exitCode`.
- `package.json` now exposes `bin.lineup-notes`, the `./cli` and `./services/contentService` export subpaths, and `cli` / `start` scripts.
- Tests: `tests/contentService.test.ts` covers loading, JSON parsing, file loading, normalisation, intro/lineup rendering and error formatting; `tests/cli.test.ts` covers argument parsing, command output, exit codes, stack-free stderr and direct `node src/cli.ts` execution. Fixtures live under `tests/fixtures/` (`content.json`, `invalid-content.json`, `broken-content.json`).

### Changed
- `formatContent` now runs the full `validateContent` pass before rendering, so blank artist names and blank profile fields (including `profile.name`) are rejected and every rendered value is normalised.
- `src/content/profile.ts` (`profileLines`) and `src/content/lineup.ts` (`findLineupEntry`, `lineupStatement`, `favoriteStatement`) reuse the shared validation helpers and typed errors instead of duplicating local checks, `describeValue` implementations and whitespace normalisation; `lineupStatement` now rejects festival days outside `MIN_DAY`..`MAX_DAY`.
- `MIN_DAY`, `MAX_DAY` and `normalizeName` now live in `src/core/validateContent.ts` and are re-exported from `src/index.ts` (the public entry point is unchanged).
- `src/index.ts` now builds `CONTENT` from `DEFAULT_CONTENT` and delegates `formatContent` to the content service's `renderContent`, removing the duplicated rendering loop; the service API is re-exported from the public entry point with identical rendering output.

### Documentation
- `README.md` keeps describing the project and now documents the layout and the available npm scripts.
- `README.md` documents the `src/content/` layout, the structured README content example, the expanded API table (including `CONTENT`, `createLineups`, `formatContent`, `lineupFromEntry` and the content helpers) and the content validation rules, while the Korean introduction copy stays unchanged.
- `README.md` documents the new `src/core/` modules (`errors.ts`, `validateContent.ts`), the typed error and validation APIs, a content-validation error-handling example and the updated validation rules (field paths, error codes, strict blank-profile/blank-artist checks and normalisation behaviour).
- `README.md` documents the service layer and CLI: updated directory layout (`src/services/contentService.ts`, `src/cli.ts`, test fixtures), npm scripts (`cli`, `start`), CLI commands/exit-code table, the content service example and the expanded public API table.
- Initial changelog baseline created.

## [0.1.0] - 2025-07-26

### Added
- Initial repository state with the project introduction in `README.md`.
