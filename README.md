# blog-editor-bot

경제/쇼핑 블로그 편집회의 자동화 웹서비스. 매일 오전 뉴스·이슈를 수집하고, AI가 블로그 포스팅 후보를 생성하며, 초안까지 자동 작성합니다.

## 기능

- **데이터 수집**: 경제·쇼핑 RSS/API Provider 기반 수집 (Mock 내장, 실 API 연결 가능)
- **후보 생성**: OpenAI GPT-4o-mini로 네이버·티스토리 블로그 포스팅 후보 10개 생성
- **초안 작성**: 선택한 후보에 대한 블로그 글 자동 생성 (투자/가격 면책 문구 자동 포함)
- **텔레그램 알림**: 후보 목록·초안 내용 봇 발송 및 명령어 지원
- **Cron 스케줄**: 평일 7회 자동 실행 (수집 6회 + 후보 생성 1회)
- **웹 대시보드**: 수집 현황, 후보 관리, 초안 편집·발송

## 기술 스택

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS
- Prisma ORM + PostgreSQL
- OpenAI API (gpt-4o-mini)
- Telegram Bot API

## 실행 방법

```bash
# 패키지 설치
npm install

# 개발 서버
npm run dev

# 프로덕션 빌드
npm run build && npm start
```

## 환경변수 설정

`.env.example`을 복사해 `.env`를 만들고 각 값을 채우세요.

```bash
cp .env.example .env
```

| 변수 | 설명 | 필수 |
|------|------|------|
| `DATABASE_URL` | PostgreSQL 연결 문자열 | ✅ |
| `OPENAI_API_KEY` | OpenAI API 키 | - (없으면 Mock) |
| `TELEGRAM_BOT_TOKEN` | Telegram Bot 토큰 | - (없으면 콘솔 출력) |
| `TELEGRAM_CHAT_ID` | 알림 받을 Chat ID (webhook은 이 chat_id에서 온 메시지만 처리) | - |
| `TELEGRAM_WEBHOOK_SECRET` | 웹훅 인증용 시크릿. 설정 후 아래 setWebhook을 secret_token과 함께 다시 등록해야 함 | ✅ (webhook 사용 시) |
| `NAVER_CLIENT_ID` | 네이버 검색 API ID | - |
| `NAVER_CLIENT_SECRET` | 네이버 검색 API Secret | - |
| `APP_BASE_URL` | 서버 외부 URL (webhook용) | - |
| `CRON_SECRET` | Cron·스크립트·봇 명령의 내부 호출 인증 | ✅ |
| `TELEGRAM_LLM_COMMANDS` | `true` 일 때만 봇의 `/generate`·`/write` 가 LLM 을 호출(과금) | - (기본 꺼짐) |
| `ADMIN_TOKEN` | 웹 화면 로그인 토큰 | ✅ |

> 운영 모드(`next start`)에서는 두 값이 없으면 모든 요청이 거부됩니다. 인증 코드(`proxy.ts`, `lib/auth.ts`)가
> 없는 옛 커밋은 실행하지 마세요.

> OpenAI API 키 없이도 Mock 데이터로 전체 흐름을 테스트할 수 있습니다.

## DB 마이그레이션

PostgreSQL 인스턴스를 준비한 뒤 `.env`에 `DATABASE_URL`을 설정하고 실행합니다.

```bash
# 마이그레이션 생성 및 적용
npx prisma migrate dev --name init

# Prisma Client 재생성 (스키마 변경 후)
npx prisma generate

# DB 내용 확인 (Prisma Studio)
npx prisma studio
```

## 로컬 테스트 방법

API 키 없이 Mock 데이터로 전체 흐름을 테스트할 수 있습니다.

```bash
# 1. DB 마이그레이션
npx prisma migrate dev --name init

# 2. 개발 서버 시작
npm run dev

# 3. 브라우저에서 http://localhost:3000 접속

# 4. 대시보드에서 순서대로 실행
#    "데이터 수집" → "후보 생성" → CandidateCard에서 "초안 작성"
```

API 직접 호출:

```bash
# 데이터 수집
curl -X POST http://localhost:3000/api/collect

# 후보 생성
curl -X POST http://localhost:3000/api/generate-candidates

# 특정 후보 초안 작성
curl -X POST http://localhost:3000/api/write-draft \
  -H "Content-Type: application/json" \
  -d '{"label": "N1"}'

# 오늘 현황 조회
curl http://localhost:3000/api/today
```

## 텔레그램 봇 연결

1. [@BotFather](https://t.me/BotFather)에서 `/newbot` 명령으로 봇 생성 → TOKEN 발급
2. `.env`에 `TELEGRAM_BOT_TOKEN` 설정
3. 봇에게 아무 메시지 전송 후 아래 URL로 Chat ID 확인:
   ```
   https://api.telegram.org/bot{TOKEN}/getUpdates
   ```
4. `.env`에 `TELEGRAM_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`(랜덤 문자열) 설정
5. Webhook 등록 (프로덕션 서버에서) — `secret_token`을 반드시 함께 등록해야 텔레그램이
   보내는 요청에 인증 헤더가 실린다. 빠뜨리면 웹훅이 전부 401로 거부된다:
   ```bash
   curl "https://api.telegram.org/bot{TOKEN}/setWebhook?url={APP_BASE_URL}/api/telegram/webhook&secret_token={TELEGRAM_WEBHOOK_SECRET}"
   ```
6. 로컬 테스트 시 [ngrok](https://ngrok.com/) 사용:
   ```bash
   ngrok http 3000
   # 출력된 HTTPS URL을 APP_BASE_URL로 설정 후 webhook 재등록
   ```

### 봇 명령어

| 명령어 | 설명 |
|--------|------|
| `/today` | 오늘 수집·후보 현황 |
| `/send_today` | 오늘 후보 목록 전송 |
| `/collect` | 수집 즉시 실행 |
| `/generate` | 후보 생성 즉시 실행 |
| `/write N1` | 해당 라벨 초안 작성 |

## Cron 스케줄 설정

### PM2 (자체 서버)

```bash
npm install -g pm2
```

`ecosystem.config.js`에 아래 내용 추가 (설정 페이지에서 복사 가능):

```js
{
  name: "blog-collect-0830",
  script: "node",
  args: `-e "fetch('http://localhost:3000/api/collect', { method:'POST', headers:{'x-cron-secret':'YOUR_CRON_SECRET'} }).then(r=>r.json()).then(console.log);"`,
  cron_restart: "30 8 * * 1-5",
  autorestart: false,
}
```

전체 7개 job은 앱의 **설정 페이지**에서 "PM2 설정 복사" 버튼으로 얻을 수 있습니다.

### Vercel Cron

`vercel.json` 설정 (설정 페이지에서 복사 가능):

```json
{
  "crons": [
    { "path": "/api/collect", "schedule": "30 8 * * 1-5" },
    { "path": "/api/collect", "schedule": "30 9 * * 1-5" },
    { "path": "/api/collect", "schedule": "40 10 * * 1-5" },
    { "path": "/api/collect", "schedule": "20 11 * * 1-5" },
    { "path": "/api/generate-candidates", "schedule": "30 11 * * 1-5" },
    { "path": "/api/collect", "schedule": "30 13 * * 1-5" },
    { "path": "/api/collect", "schedule": "40 15 * * 1-5" }
  ]
}
```

> Vercel Cron은 UTC 기준입니다. 한국 시간(KST = UTC+9) 변환 후 입력하세요.  
> 예: KST 08:30 → UTC 23:30 (전날)

## 프로젝트 구조

```
blog-editor-bot/
├── app/
│   ├── api/
│   │   ├── collect/             # 데이터 수집
│   │   ├── generate-candidates/ # 후보 생성
│   │   ├── write-draft/         # 초안 작성
│   │   ├── today/               # 대시보드 데이터
│   │   ├── sources/             # 수집 데이터 조회
│   │   ├── candidates/          # 후보 조회
│   │   ├── drafts/              # 초안 조회/수정
│   │   └── telegram/            # 봇 send / webhook
│   ├── candidates/              # 후보 페이지
│   ├── drafts/                  # 초안 페이지
│   ├── sources/                 # 수집 데이터 페이지
│   ├── settings/                # 설정 페이지
│   ├── layout.tsx
│   └── page.tsx                 # 대시보드
├── components/
│   ├── CandidateCard.tsx
│   ├── DraftCard.tsx
│   └── SourceCard.tsx
├── lib/
│   ├── ai/
│   │   ├── index.ts             # OpenAI 클라이언트
│   │   ├── generateCandidates.ts
│   │   ├── generateDraft.ts
│   │   └── scoreBlogFit.ts
│   ├── providers/
│   │   ├── types.ts             # Provider 인터페이스
│   │   ├── index.ts             # Provider 목록
│   │   └── mock/                # Mock 데이터
│   ├── telegram/
│   │   └── index.ts             # 봇 메시지 전송
│   ├── db.ts                    # Prisma 싱글톤
│   └── utils.ts                 # 유틸리티
└── prisma/
    └── schema.prisma
```

## 변경된 파일 목록

| 파일 | 설명 |
|------|------|
| `prisma/schema.prisma` | DB 스키마 전체 |
| `.env` / `.env.example` | 환경변수 |
| `lib/db.ts` | Prisma 싱글톤 |
| `lib/utils.ts` | 유틸리티 함수 |
| `lib/providers/types.ts` | Provider 인터페이스 |
| `lib/providers/mock/economy.ts` | 경제 Mock 데이터 |
| `lib/providers/mock/shopping.ts` | 쇼핑 Mock 데이터 |
| `lib/providers/index.ts` | Provider 목록 |
| `lib/ai/index.ts` | AI 클라이언트 |
| `lib/ai/generateCandidates.ts` | 후보 생성 AI |
| `lib/ai/generateDraft.ts` | 초안 작성 AI |
| `lib/ai/scoreBlogFit.ts` | 블로그 적합도 점수 |
| `lib/telegram/index.ts` | 텔레그램 전송 |
| `app/api/collect/route.ts` | 수집 API |
| `app/api/generate-candidates/route.ts` | 후보 생성 API |
| `app/api/write-draft/route.ts` | 초안 작성 API |
| `app/api/today/route.ts` | 대시보드 API |
| `app/api/sources/route.ts` | 수집 데이터 API |
| `app/api/candidates/route.ts` | 후보 API |
| `app/api/drafts/route.ts` | 초안 API |
| `app/api/telegram/send/route.ts` | 텔레그램 발송 API |
| `app/api/telegram/webhook/route.ts` | 텔레그램 Webhook |
| `components/CandidateCard.tsx` | 후보 카드 컴포넌트 |
| `components/SourceCard.tsx` | 수집 데이터 카드 |
| `components/DraftCard.tsx` | 초안 카드 컴포넌트 |
| `app/layout.tsx` | 앱 레이아웃 + 내비게이션 |
| `app/page.tsx` | 대시보드 페이지 |
| `app/sources/page.tsx` | 수집 데이터 페이지 |
| `app/candidates/page.tsx` | 후보 페이지 |
| `app/drafts/page.tsx` | 초안 페이지 |
| `app/settings/page.tsx` | 설정 페이지 |

## 다음 개선 과제

- [ ] **네이버 검색 API 연결** — `lib/providers/naver.ts` 구현 (NAVER_CLIENT_ID/SECRET 설정 시 자동 활성화)
- [ ] **RSS 피드 연결** — `lib/providers/rss.ts` 구현 (주요 경제지 RSS)
- [ ] **KRX/KIND/DART API** — 공시·IPO 데이터 실시간 연결
- [ ] **초안 수동 편집 UI** — 웹에서 직접 본문 수정 후 저장
- [ ] **티스토리/네이버 자동 발행** — 각 플랫폼 API로 직접 포스팅
- [ ] **이슈 클러스터링 고도화** — 임베딩 기반 유사도 적용
- [ ] **멀티 채널 알림** — Slack, Discord 지원 추가
- [ ] **분석 대시보드** — 발행 이력, 카테고리별 통계
- [ ] **Vercel Cron UTC 자동 변환** — 설정 UI에서 KST→UTC 자동 표시
