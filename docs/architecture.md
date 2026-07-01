# 아키텍처 문서 (Architecture)

이 문서는 `kookmin-lineup-notes` 의 모듈 경계, 의존 방향, 데이터 흐름과 오류 모델을 정리합니다.
사용법과 검증 규칙의 기준 문서는 [`README.md`](../README.md) 이며, 이 문서는 그 내부 구조를 설명합니다.

## 설계 원칙

- **README.md 가 문구의 단일 진실 공급원**입니다. `src/content/` 의 타입 지정 모듈은 같은 문구를
  검증·렌더링할 수 있도록 구조화한 사본이며, `tests/content.test.ts` 가 두 내용이 일치하는지 검사합니다.
- **런타임 의존성 없음.** Node.js 22.18+ 의 네이티브 타입 스트리핑(`erasableSyntaxOnly`)과 내장
  `node:test` 만 사용합니다. `typescript` 는 `npm run typecheck` 용 개발 의존성입니다.
- **순수 함수 우선.** I/O 는 `loadContentFromFile` 의 파일 읽기와 `src/cli.ts` 의 최상위 실행 경계에만
  존재합니다. 검증·정규화·렌더링은 입력을 변경하지 않고 새 값을 반환합니다.
- **오류는 타입과 필드 경로로 식별.** 모든 검증 실패는 `code`, `fieldPath`, `detail` 을 가지며,
  기존 `TypeError` / `RangeError` 프로토타입을 유지해 호환성을 지킵니다.
- **ESM + 명시적 `.ts` 확장자.** 모든 상대 import 는 `.ts` 확장자를 포함하고, 타입은 `import type` 으로
  가져옵니다. enum·namespace·매개변수 프로퍼티 같은 비-erasable 문법은 사용하지 않습니다.

## 레이어와 모듈 경계

| 레이어 | 모듈 | 책임 | 의존 대상 |
| --- | --- | --- | --- |
| 모델 | `src/content/types.ts` | `Profile`, `LineupEntry`, `LineupEntryInput`, `FestivalContent`, `PartialFestivalContent` 타입 정의 (런타임 코드 없음) | 없음 |
| 콘텐츠 | `src/content/profile.ts` | README 자기소개 문구(`PROFILE`)와 `profileLines` 렌더러 | `core/validateContent`, `content/types` |
| 콘텐츠 | `src/content/lineup.ts` | README 라인업 문구(`LINEUP_ENTRIES`), `findLineupEntry`, `lineupStatement`, `favoriteStatement`, `DAY_SUFFIX`, `LINEUP_PREFIX` | `core/errors`, `core/validateContent`, `content/types` |
| 코어 | `src/core/errors.ts` | 검증 오류 계층, `ValidationErrorCode`, `ValidationIssue`, `formatValidationIssue`, `describeValue`, `joinPath`, 타입 가드 | 없음 (Node 내장 외 무의존) |
| 코어 | `src/core/validateContent.ts` | 경계값 상수(`MIN_DAY`, `MAX_DAY`, `MAX_TEXT_LENGTH`, `MAX_NAME_LENGTH`, `MAX_ARTISTS_PER_DAY`), `normalizeName`, 필드별 검증기, `validateContent`, `collectContentIssues`, `assertValidContent` | `core/errors`, `content/types` |
| 서비스 | `src/services/contentService.ts` | 기본 콘텐츠(`DEFAULT_CONTENT`), 로드(`loadContent`, `parseContent`, `loadContentFromFile`), 폴백 정규화, 렌더링(`renderIntro`, `renderLineup`, `renderContent`), `formatContentError`, `ContentLoadError` | `content/*`, `core/*`, `node:fs` |
| 진입점 | `src/index.ts` | 공개 파사드. 콘텐츠·코어·서비스 API 재수출 + 도메인 헬퍼(`createLineup`, `findFavorite`, `formatLineup`, `lineupFromEntry`, `createLineups`, `formatContent`, `CONTENT`) | `content/*`, `core/*`, `services/contentService` |
| 진입점 | `src/cli.ts` | 인자 파싱(`parseCliArgs`), 실행(`runCli`), 도움말(`USAGE_TEXT`), 종료 코드(`CLI_EXIT_CODES`), 최상위 오류 경계 | `services/contentService`, `core/errors`(`describeValue`), `content/types`, `node:path`, `node:url` |

### 의존 방향

의존성은 항상 아래 방향(진입점 → 서비스 → 콘텐츠/코어)으로만 흐르며, 역방향 import 나 순환 의존은 없습니다.

```text
[진입점]  src/cli.ts  ·  src/index.ts (공개 파사드 / 재수출)
                 │
                 ▼
[서비스]  src/services/contentService.ts
                 │
        ┌────────┴─────────┐
        ▼                  ▼
[콘텐츠] src/content/   [코어] src/core/validateContent.ts
         profile.ts              │
         lineup.ts               ▼
              │          src/core/errors.ts
              └──────▶ src/content/types.ts (타입 전용)
```

실제 import 기준으로 `content/profile.ts` 는 `core/validateContent` 와 `content/types`(타입)를,
`content/lineup.ts` 는 `core/validateContent`·`core/errors`·`content/types`(타입)를,
`core/validateContent.ts` 는 `core/errors` 와 `content/types`(타입)를 참조합니다.
`src/services/contentService.ts` 는 콘텐츠·코어 모듈과 `node:fs` 를 사용하고, `src/cli.ts` 는 서비스와
`core/errors`(`describeValue`), `node:path` / `node:url` 만 사용합니다.

- `core/errors.ts` 와 `content/types.ts` 는 최하위 모듈로, 다른 프로젝트 모듈을 import 하지 않습니다.
- `core/validateContent.ts` 는 `content/types.ts` 만 타입으로 참조하며 `services/` 나 `content/profile.ts`,
  `content/lineup.ts` 를 알지 못합니다.
- `content/profile.ts` 와 `content/lineup.ts` 는 서로를 참조하지 않으며, 검증 규칙을 중복 구현하지 않고
  `core/validateContent.ts` 의 헬퍼를 재사용합니다.
- `services/contentService.ts` 가 콘텐츠와 코어를 조합하는 유일한 계층입니다.
- `src/index.ts` 는 로직을 새로 만들지 않고 재수출과 도메인 파사드만 담당합니다.
- `src/cli.ts` 는 서비스만 호출하며 검증 규칙을 직접 구현하지 않습니다.

## 모듈별 책임 상세

### `src/core/errors.ts` — 오류 모델

- 오류 클래스: `InvalidTypeError`(`TypeError`), `OutOfRangeError` / `FieldTooLongError` / `EmptyValueError`
  (`RangeError`), `DuplicateArtistError`, `DuplicateDayError`, 집계용 `AggregateValidationError`.
- 모든 단일 필드 오류는 `code`, `fieldPath`, `detail` 을 노출하고 메시지는 `fieldPath: detail` 형식입니다.
- `ContentValidationError` 는 공용 `instanceof` 대상이고, 내부 `WeakSet` 브랜딩으로 `isValidationError`
  타입 가드를 제공합니다. `AggregateValidationError` 는 의도적으로 브랜딩하지 않으므로
  `isValidationError` 는 `false`, `isAggregateValidationError` 는 `true` 입니다.
- `describeValue` 와 `joinPath` 는 오류 메시지와 필드 경로 생성을 위한 공용 헬퍼입니다.

### `src/core/validateContent.ts` — 검증 파이프라인

- `normalizeName` 은 앞뒤 공백 제거와 내부 연속 공백(스페이스, 탭, 줄바꿈, `\u00a0`, `\u3000` 포함) 축약을 수행합니다.
- 단일 필드 검증기: `validateText`, `validateArtistName`, `validateProfile`, `validateDay`, `validateFavorite`.
- 구조 검증기: `validateLineupEntry`, `validateLineupEntries`, `validateContent`.
- 집계 검증기: `collectContentIssues` 는 첫 오류에서 멈추지 않고 `ValidationIssue[]` 를 모으며,
  `assertValidContent` 는 같은 수집 결과를 `AggregateValidationError` 하나로 던집니다.
- `validateContent` 는 엄격 모드(첫 오류 즉시 throw)로 동작하며 정규화된 새 객체
  (`NormalizedFestivalContent`)를 반환합니다.

