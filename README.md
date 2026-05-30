안녕하세요 반갑습니다.  
저는 대한입니다.  

국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나  
저는 최예나 좋아합니다.

---

## 프로젝트 소개 (About)

국민대 축제 라인업을 기록하고 다루기 위한 TypeScript 노트 프로젝트입니다.
README.md 가 이 프로젝트의 **단일 진실 공급원(source of truth)** 이며, 구조·스크립트·사용법은
항상 이 문서를 기준으로 갱신합니다.

- 언어: TypeScript (Node.js 22.18+ 네이티브 타입 스트리핑으로 실행)
- 테스트: `node:test` + `node:assert/strict` (외부 의존성 없음)
- 모듈 형식: ESM (`"type": "module"`)

## 디렉터리 구조 (Layout)

```text
.
├── README.md          # 프로젝트 소개 및 사용법 (source of truth)
├── CHANGELOG.md       # 변경 이력 (Keep a Changelog 형식)
├── package.json       # 메타데이터와 npm 스크립트
├── tsconfig.json      # strict TypeScript 설정 (noEmit)
├── src/
│   ├── index.ts       # 핵심 도메인 로직 + 콘텐츠/검증/서비스 공개 진입점
│   ├── cli.ts         # CLI 진입점 (intro/lineup 렌더링과 종료 코드)
│   ├── services/
│   │   └── contentService.ts  # 콘텐츠 로드·검증·렌더링 서비스 계층
│   ├── core/
│   │   ├── errors.ts          # 타입이 지정된 검증 오류 계층 (필드 경로 포함)
│   │   └── validateContent.ts # 콘텐츠 검증·정규화 규칙과 경계값 상수
│   └── content/
│       ├── types.ts   # Profile / LineupEntry / FestivalContent 인터페이스
│       ├── profile.ts # README 자기소개 문구 (PROFILE, profileLines)
│       └── lineup.ts  # README 라인업 문구 (LINEUP_ENTRIES, 문장 렌더러)
└── tests/
    ├── index.test.ts            # 도메인 로직 단위 테스트
    ├── content.test.ts          # 콘텐츠 모듈 및 README 문구 보존 테스트
    ├── contentService.test.ts   # 서비스 계층 로드·검증·렌더링 테스트
    ├── cli.test.ts              # CLI 인자 파싱·출력·종료 코드 테스트
    ├── errors.test.ts           # 검증 오류 계층과 필드 경로 테스트
    ├── validateContent.test.ts  # 콘텐츠 검증·정규화 및 경계값 테스트
    ├── aggregateValidation.test.ts # 다중 오류 집계·폴백·BOM 처리 테스트
    └── fixtures/                # CLI·서비스·검증 테스트용 픽스처 모음
        ├── content.fixtures.ts  # 타입 지정 픽스처: 정상·경계 콘텐츠와 오류 케이스별 기대 메시지
        ├── content.json         # 정상 콘텐츠 (공백·대소문자 정규화 확인용)
        ├── boundary-content.json # 경계값 콘텐츠 (1일차·5일차, 하루 최대 20명, 즐겨찾기 정규화)
        ├── invalid-content.json # 지원 범위를 벗어난 day (out-of-range)
        ├── duplicate-day-content.json # 중복 축제 일자 (duplicate-day)
        ├── empty-artists-content.json # 빈 아티스트 목록 (empty-value)
        └── broken-content.json  # 잘못된 JSON 구문
```

## 시작하기 (Getting started)

```bash
npm test          # 전체 단위 테스트 실행
npm run test:watch  # 파일 변경을 감시하며 테스트 실행
npm run test:coverage  # 커버리지 보고서 출력 (라인 95% / 브랜치 90% / 함수 95% 하한)
npm run typecheck   # 타입 검사만 수행 (tsc --noEmit)
npm run cli         # 기본 콘텐츠(README 사본) 렌더링
npm run cli -- intro    # 자기소개 블록만 출력
npm run cli -- lineup   # 라인업 문장만 출력
npm run cli -- --file tests/fixtures/content.json  # JSON 파일에서 콘텐츠 로드
npm run cli -- --help   # 사용법과 종료 코드 안내
```

별도의 설치 과정은 필요하지 않습니다. `npm test` 는 Node.js 내장 테스트 러너를 사용합니다.

### CLI 사용법과 종료 코드

`src/cli.ts` 는 구조화된 콘텐츠를 검증한 뒤 한국어 소개/라인업 블록을 stdout 으로 출력하고,
모든 오류는 최상위 `try/catch` 경계에서 한 줄 메시지로 stderr 에 보고합니다(스택 트레이스 없음).

```bash
node src/cli.ts                # 소개 + 빈 줄 + 라인업 (기본 명령: all)
node src/cli.ts intro          # 소개 블록만 출력
node src/cli.ts lineup         # 라인업 문장만 출력
node src/cli.ts all --file data.json   # JSON 파일 내용으로 렌더링
node src/cli.ts --help         # 사용법 출력
```

| 종료 코드 | 의미 | 예시 |
| --- | --- | --- |
| `0` | 성공 | `node src/cli.ts intro` |
| `1` | 콘텐츠 로드·검증·렌더링 실패 | `node src/cli.ts --file invalid-content.json` |
| `2` | 잘못된 CLI 사용법 | `node src/cli.ts nope`, `node src/cli.ts --file` |

검증 실패 시 stderr 에는 `Error: content.lineup[0].day: must be between 1 and 5, received 9 (out-of-range)` 처럼
필드 경로와 오류 코드가 포함된 한 줄만 출력됩니다.

### 콘텐츠 서비스 계층

`src/services/contentService.ts` 는 콘텐츠를 불러오고(README 기본값, JSON 문자열, JSON 파일),
`validateContent` 로 검증·정규화한 뒤 소개/라인업 블록을 렌더링합니다.

```ts
import {
  loadContent,
  loadContentFromFile,
  normalizeContentWithFallback,
  parseContent,
  renderIntro,
  renderLineup,
  renderContent,
  formatContentError,
} from './src/services/contentService.ts';

loadContent();                                   // README 사본 (DEFAULT_CONTENT)
parseContent('{"profile":{...},"lineup":[...]}'); // JSON 문자열 검증·정규화 (UTF-8 BOM 허용)
loadContentFromFile('data.json');                 // 파일 읽기 + 검증 (실패 시 ContentLoadError)
normalizeContentWithFallback({ lineup: [] });     // 누락된 필드는 기본값으로 채워 정규화
renderIntro();                                    // '안녕하세요 반갑습니다.\n저는 대한입니다.'
renderLineup();                                   // '국민대 라인업 1일차 ...\n저는 최예나 좋아합니다.'
renderContent();                                  // 소개 + 빈 줄 + 라인업
formatContentError(error);                        // 스택 없는 한 줄 오류 메시지
```

## 사용 예시 (Usage)

```ts
import { createLineup, findFavorite, formatLineup } from './src/index.ts';

const lineup = createLineup(1, ['빈지노', '키스오브라이프', '최예나'], '최예나');

findFavorite(lineup); // { name: '최예나', favorite: true }
formatLineup(lineup);
// 'Day 1: 빈지노, 키스오브라이프, 최예나* (favourite: 최예나)'
```

### 구조화된 README 콘텐츠

README 상단의 한국어 문구는 `src/content/` 아래 타입이 지정된 모듈로도 제공됩니다.
`README.md` 는 여전히 문구의 단일 진실 공급원이며, 콘텐츠 모듈은 같은 문구를
검증·렌더링할 수 있도록 구조화한 사본입니다.

```ts
import { CONTENT, createLineups, formatContent } from './src/index.ts';

CONTENT.profile.greeting; // '안녕하세요 반갑습니다.'
CONTENT.lineup[0].artists; // ['빈지노', '키스오브라이프', '최예나']

createLineups(); // 검증된 Lineup 배열 (day 1, favourite: 최예나)
formatContent();
// '안녕하세요 반갑습니다.\n저는 대한입니다.\n\n
//  국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나\n저는 최예나 좋아합니다.'
```

### 콘텐츠 검증과 오류 처리

`validateContent` 는 프로필과 라인업 전체를 검증한 뒤 공백이 정리된 정규화 사본을 반환합니다.
문제가 있으면 `fieldPath` 와 `code` 를 가진 타입 지정 오류를 던집니다.

```ts
import {
  DuplicateArtistError,
  validateContent,
} from './src/index.ts';

try {
  validateContent({
    profile: { greeting: '안녕하세요', introduction: '저는 대한입니다.', name: '대한' },
    lineup: [{ day: 1, artists: ['빈지노', ' 빈지노 '], favorite: null }],
  });
} catch (error) {
  if (error instanceof DuplicateArtistError) {
    error.code; // 'duplicate-artist'
    error.fieldPath; // 'content.lineup[0].artists[1]'
    error.detail; // 'duplicate artist in lineup: 빈지노 (first seen at content.lineup[0].artists[0])'
  }
}
```

모든 검증 오류는 `ContentValidationError` 의 `instanceof` 대상이면서,
동시에 기존의 `TypeError` / `RangeError` 프로토타입도 그대로 유지합니다.

문제를 한 번에 모두 모으고 싶다면 `collectContentIssues` 로 수집하거나 `assertValidContent` 로 집계 오류를 받을 수 있습니다.

```ts
import {
  AggregateValidationError,
  assertValidContent,
  collectContentIssues,
  formatContentError,
} from './src/index.ts';

collectContentIssues({ profile: { greeting: '  ' }, lineup: [] });
// [{ fieldPath: 'content.profile.greeting', code: 'empty-value', detail: 'must not be blank' }, ...]

try {
  assertValidContent({
    profile: { greeting: '   ', introduction: '저는 대한입니다.', name: '  ' },
    lineup: [{ day: 9, artists: [], favorite: null }],
  });
} catch (error) {
  if (error instanceof AggregateValidationError) {
    error.issues.length; // 4 — 프로필 2건 + 일차 1건 + 빈 아티스트 목록 1건
    formatContentError(error);
    // 'content: 4 validation issues: content.profile.greeting: must not be blank (empty-value); ...'
  }
}
```

`normalizeContentWithFallback` 은 누락된 `profile` / `lineup` 만 기본 README 콘텐츠로 채우고,
값이 존재하지만 잘못된 경우에는 그대로 검증 오류를 던집니다.

## 공개 API

| 이름 | 설명 |
| --- | --- |
| `createLineup(day, artists, favoriteName?)` | 하루치 라인업을 검증하고 생성합니다. |
| `normalizeName(raw)` | 아티스트 이름의 공백을 정리합니다. |
| `findFavorite(lineup)` | 즐겨찾기로 표시된 아티스트를 반환합니다. |
| `formatLineup(lineup)` | 라인업을 한 줄 문자열로 렌더링합니다. |
| `MIN_DAY` / `MAX_DAY` | 허용되는 축제 일차 범위 (1 ~ 5) |
| `MAX_TEXT_LENGTH` / `MAX_NAME_LENGTH` / `MAX_ARTISTS_PER_DAY` | 문자열 최대 길이(200 / 80)와 하루 최대 아티스트 수(20) 상수 |
| `isValidDay(value)` | 값이 허용 범위의 정수 일차인지 확인하는 타입 가드입니다. |
| `CONTENT` | README 문구를 구조화한 기본 `FestivalContent` 객체 |
| `lineupFromEntry(entry)` | `LineupEntry` 한 건을 검증해 `Lineup` 으로 변환합니다. |
| `createLineups(entries?)` | 여러 라인업 항목을 검증하고 중복 일차를 거부합니다. |
| `formatContent(content?)` | 구조화 콘텐츠를 검증·정규화한 뒤 README 상단 한국어 블록으로 렌더링합니다. |
| `validateContent(content?, fieldPath?)` | 프로필과 라인업 전체를 검증하고 정규화된 사본(`NormalizedFestivalContent`)을 반환합니다. |
| `validateProfile` / `validateText` / `validateArtistName` / `validateFavorite` | 문자열·프로필·아티스트 이름·즐겨찾기 필드를 검증하고 정규화합니다. |
| `validateDay` / `validateLineupEntry` / `validateLineupEntries` | 일차, 라인업 항목, 라인업 목록을 검증하고 정규화합니다. |
| `collectContentIssues(content?, fieldPath?)` | 첫 오류에서 멈추지 않고 모든 검증 문제를 `ValidationIssue[]` 로 수집합니다. |
| `assertValidContent(content?, fieldPath?)` | 모든 문제를 모아 `AggregateValidationError` 하나로 던지고, 문제가 없으면 정규화 사본을 반환합니다. |
| `InvalidTypeError` / `OutOfRangeError` / `FieldTooLongError` / `EmptyValueError` | 잘못된 타입, 범위 초과, 길이 초과, 빈 값에 대한 타입 지정 오류입니다. |
| `DuplicateArtistError` / `DuplicateDayError` | 중복 아티스트, 중복 축제 일차에 대한 타입 지정 오류입니다. |
| `AggregateValidationError` / `isAggregateValidationError(error)` | 여러 검증 문제를 `issues` 배열로 묶는 집계 오류와 타입 가드입니다. |
| `formatValidationIssue(issue)` | 검증 오류/문제 하나를 `fieldPath: detail (code)` 한 줄로 포맷합니다. |
| `ContentValidationError` / `isValidationError(error)` | 모든 검증 오류를 아우르는 공용 `instanceof` 대상과 타입 가드입니다. |
| `ValidationError` / `ValidationErrorCode` / `ValidationIssue` | 검증 오류 공통 인터페이스, 오류 코드 유니온(`too-long` 포함), 직렬화 가능한 문제 기술입니다. |
| `NormalizedFestivalContent` / `NormalizedLineupEntry` | 검증·정규화 결과 모델 타입입니다. |
| `PROFILE` / `profileLines(profile?)` | 자기소개 문구 데이터와 렌더링 함수 |
| `LINEUP_ENTRIES` / `findLineupEntry(day, entries?)` | 라인업 문구 데이터와 일차 조회 함수 |
| `lineupStatement(entry)` / `favoriteStatement(favorite)` | 한국어 라인업·즐겨찾기 문장 렌더러 |
| `DAY_SUFFIX` / `LINEUP_PREFIX` | `일차`, `국민대 라인업` 문구 상수 |
| `Profile` / `LineupEntry` / `LineupEntryInput` / `FestivalContent` / `PartialFestivalContent` | 콘텐츠 모델 타입 (`src/content/types.ts`); 입력·부분 콘텐츠 변형 포함 |
| `DEFAULT_CONTENT` / `loadContent()` | README 사본과 이를 반환하는 서비스 로더 |
| `parseContent(text, fieldPath?)` | JSON 문자열을 파싱·검증해 정규화된 콘텐츠로 반환합니다. |
| `loadContentFromFile(path)` | JSON 파일을 읽어 검증합니다. 읽기 실패는 `ContentLoadError` 입니다. |
| `normalizeContent(content?)` | 콘텐츠를 검증·정규화한 사본을 반환합니다. |
| `normalizeContentWithFallback(content?)` | 누락된 `profile` / `lineup` 만 기본 README 콘텐츠로 채워 정규화합니다. |
| `renderIntro(content?)` / `renderLineup(content?)` / `renderContent(content?)` | 소개 블록, 라인업 블록, 전체 블록을 렌더링합니다. |
| `formatContentError(error)` | 오류를 필드 경로·코드가 포함된 스택 없는 한 줄로 포맷합니다. |
| `ContentLoadError` | 콘텐츠 소스(파일)를 읽지 못했을 때의 오류입니다. |
| CLI (`src/cli.ts`) | `runCli` / `parseCliArgs` / `CLI_EXIT_CODES` / `CliUsageError` / `USAGE_TEXT` 를 제공합니다. |

## 입력 검증 규칙

모든 검증 오류는 `code` (`invalid-type`, `out-of-range`, `too-long`, `empty-value`, `duplicate-artist`, `duplicate-day`), `fieldPath` (예: `content.lineup[0].artists[1]`), `detail` 을 제공합니다. 메시지는 `fieldPath: detail` 형식이며, 오류 클래스는 `TypeError` / `RangeError` 프로토타입을 유지합니다.

- `day` 는 `1` 이상 `5` 이하의 정수여야 합니다. 정수가 아니면 `InvalidTypeError`(`TypeError`), 범위를 벗어나면 `OutOfRangeError`(`RangeError`)입니다.
- `createLineup` 의 `artists` 는 문자열 배열이어야 하며, 공백만 있는 항목은 무시됩니다. 유효한 이름이 하나도 없으면 `EmptyValueError`(`RangeError`)입니다.
- 같은 이름(대소문자 구분 없음)이 두 번 이상 등장하면 `DuplicateArtistError` 가 발생하며, `fieldPath` 는 중복이 발견된 인덱스(예: `artists[1]`)를 가리킵니다.
- `favoriteName` 은 이름 정규화 후 대소문자를 구분하지 않고 매칭됩니다.
- 콘텐츠 항목(`LineupEntry`)은 객체여야 하며, `favorite` 는 문자열 또는 `null` 이어야 합니다. 잘못된 타입은 `InvalidTypeError` 입니다.
- `createLineups` 는 같은 축제 일차가 두 번 등장하면 `DuplicateDayError` 를 발생시킵니다.
- `validateContent` 와 `formatContent` 는 `profile.greeting` / `profile.introduction` / `profile.name` 을 모두 필수 비공백 문자열로 검증하며, 라인업의 아티스트 이름도 비공백이어야 합니다(공백 이름은 `EmptyValueError`). 값은 앞뒤 공백이 제거되고 아티스트 이름·프로필 이름의 내부 공백은 하나로 합쳐집니다.
- 공백만 있는 문자열은 종류를 가리지 않고 빈 값으로 취급합니다(스페이스, 탭, 줄바꿈, `\u00a0`, 전각 공백 등). 정규화 후 빈 문자열이면 `EmptyValueError` 입니다.
- 길이 제한: `greeting` / `introduction` 은 200자(`MAX_TEXT_LENGTH`), 프로필 이름·아티스트 이름·즐겨찾기는 80자(`MAX_NAME_LENGTH`)이며 초과 시 `FieldTooLongError`(`RangeError`, code `too-long`)가 발생합니다. 길이는 앞뒤 공백을 제거하고 내부 공백을 합친 뒤 측정합니다.
- 하루 라인업에는 최대 20명(`MAX_ARTISTS_PER_DAY`)까지 아티스트를 넣을 수 있으며, 초과 시 `OutOfRangeError` 가 발생합니다.
- `collectContentIssues` 는 프로필·라인업의 모든 문제를 순서대로 모아 `{ fieldPath, code, detail }` 배열로 반환하고, `assertValidContent` 는 같은 문제를 `AggregateValidationError` 하나(`issues` 배열, `content: 2 validation issues: ...` 메시지)로 묶어 던집니다. 집계 오류는 단일 필드 오류이 아니므로 `isValidationError` 는 `false` 이고 `isAggregateValidationError` 로 구분합니다.
- `normalizeContentWithFallback` 은 `profile` / `lineup` 이 아예 없거나 `undefined` 일 때만 기본 콘텐츠로 대체하며, 즐겨찾기를 생략한 항목(`favorite` 생략)은 `null` 로 정규화합니다. 값이 존재하지만 잘못된 경우에는 대체하지 않고 그대로 오류를 던집니다.
- `parseContent` 는 JSON 문서 앞의 UTF-8 BOM(`\uFEFF`)을 허용하고, BOM 만 있는 입력은 빈 값(`EmptyValueError`)으로 거부합니다.
- `validateContent` 는 즐겨찾기 이름이 라인업에 있으면 아티스트의 표기를 따르도록 정규화하고, 없으면 정규화된 이름을 그대로 유지합니다.
- `profileLines` 는 `greeting` / `introduction` / `name` 이 공백뿐이면 `EmptyValueError`(`RangeError`), 문자열이 아니면 `InvalidTypeError`(`TypeError`)를 발생시킵니다.
- `lineupStatement` 는 지원 범위를 벗어난 일차에 대해 `OutOfRangeError`, 사용 가능한 아티스트가 없는 항목에 대해 `EmptyValueError` 를 발생시킵니다.

## 변경 이력

자세한 내용은 [CHANGELOG.md](./CHANGELOG.md) 를 참고하세요.
