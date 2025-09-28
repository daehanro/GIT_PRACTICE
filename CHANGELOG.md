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

### Documentation
- `README.md` keeps describing the project and now documents the layout and the available npm scripts.
- `README.md` documents the `src/content/` layout, the structured README content example, the expanded API table (including `CONTENT`, `createLineups`, `formatContent`, `lineupFromEntry` and the content helpers) and the content validation rules, while the Korean introduction copy stays unchanged.
- Initial changelog baseline created.

## [0.1.0] - 2025-07-26

### Added
- Initial repository state with the project introduction in `README.md`.
