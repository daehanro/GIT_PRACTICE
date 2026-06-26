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

