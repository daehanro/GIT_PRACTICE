# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- TypeScript project skeleton: `package.json` (ESM, Node >= 22.18, `test` / `test:watch` / `typecheck` scripts) and `tsconfig.json` (strict, `NodeNext`, `noEmit`, erasable syntax friendly).
- Core domain module `src/index.ts` exposing `createLineup`, `normalizeName`, `findFavorite`, `formatLineup`, plus the `Artist` / `Lineup` types and `MIN_DAY` / `MAX_DAY` bounds.
- Unit tests in `tests/index.test.ts` built on `node:test` and `node:assert/strict`, covering name normalisation, lineup construction, favourite matching and argument validation.
- Repository housekeeping: `.gitignore` for build output, dependencies and coverage artefacts.

### Documentation
- `README.md` keeps describing the project and now documents the layout and the available npm scripts.
- Initial changelog baseline created.

## [0.1.0] - 2025-07-26

### Added
- Initial repository state with the project introduction in `README.md`.
