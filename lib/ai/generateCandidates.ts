import { SourceItem } from "@prisma/client";
import { callAI } from ".";
import { today } from "../utils";

export interface CandidateJSON {
  label: string;
  platform: "NAVER" | "TISTORY";
  category: "ECONOMY" | "SHOPPING";
  purpose: string;
  title: string;
  angle: string;
  summaryLines: string[];
  clickReason: string;
  keywords: string[];
  recommended: boolean;
  recommendationType?: "VIEW_COUNT" | "MARKET_CORE" | "EVERGREEN" | "IPO" | "SHOPPING";
}

export interface CandidatesResult {
  date: string;
  coreIssues: string[];
  candidates: CandidateJSON[];
  recommendedCombos: { type: string; naver: string; tistory: string }[];
}

const SYSTEM_PROMPT = `
당신은 한국 경제/쇼핑 분야 블로그 편집장입니다.
수집된 원천 데이터를 분석해 네이버 블로그용 5개, 티스토리용 5개, 총 10개의 후보를 JSON으로 생성합니다.
반드시 JSON만 출력하세요.
`.trim();

function buildUserPrompt(items: SourceItem[]): string {
  const economy = items.filter((i) => i.category === "ECONOMY").slice(0, 8);
  const shopping = items.filter((i) => i.category === "SHOPPING").slice(0, 8);

  const fmt = (arr: SourceItem[]) =>
    arr
      .map(
        (i) =>
          `- [${i.sourceType}] ${i.title}\n  요약: ${i.summary ?? "없음"}\n  키워드: ${i.keywords.join(", ")}`
      )
      .join("\n");

  return `
오늘 날짜: ${today()}

[경제 데이터]
${fmt(economy)}

[쇼핑 데이터]
${fmt(shopping)}

위 데이터를 참고해 아래 JSON 형식으로 편집회의 결과를 생성하세요.
네이버 후보는 N1~N5, 티스토리 후보는 T1~T5로 label을 붙이세요.
제목은 독자가 클릭하고 싶은 형태로 만드세요.
원문 복사 금지. 새로운 관점으로 재구성하세요.

[필수 제약 — 반드시 준수]
- "category" 필드는 반드시 "ECONOMY" 또는 "SHOPPING" 중 하나여야 합니다. 다른 값은 절대 사용 금지.
- 경제·주식·금융·부동산 관련 후보 → "ECONOMY"
- 쇼핑·상품·뷰티·패션·식품·생활용품·가전 관련 후보 → "SHOPPING"
- 네이버와 티스토리 각각 ECONOMY 2개 이상, SHOPPING 2개 이상 포함해야 합니다.
- 예시: 네이버(N1=ECONOMY, N2=ECONOMY, N3=SHOPPING, N4=SHOPPING, N5=ECONOMY), 티스토리(T1=ECONOMY, T2=SHOPPING, T3=ECONOMY, T4=SHOPPING, T5=SHOPPING)

[다양성 규칙 — 반드시 준수]
- SHOPPING 후보(양 플랫폼 합산 4~6개)는 서로 다른 주제(가전, 뷰티, 식품/건강, 패션, 생활/육아/스포츠)에서 각 1개씩 구성하세요.
- ECONOMY 후보(양 플랫폼 합산 4~6개)는 주식시황, 섹터분석, 금융상품, 거시경제, 투자전략 등으로 분산하세요.
- purpose 필드가 10개 후보 모두 달라야 합니다.

{
  "date": "YYYY-MM-DD",
  "coreIssues": ["핵심이슈1", "핵심이슈2", "핵심이슈3", "핵심이슈4", "핵심이슈5"],
  "candidates": [
    { "label": "N1", "platform": "NAVER", "category": "ECONOMY", "purpose": "오늘 시장 핵심형", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": true, "recommendationType": "MARKET_CORE" },
    { "label": "N2", "platform": "NAVER", "category": "ECONOMY", "purpose": "거시경제 분석", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "N3", "platform": "NAVER", "category": "SHOPPING", "purpose": "가전 추천", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "N4", "platform": "NAVER", "category": "SHOPPING", "purpose": "뷰티 추천", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "N5", "platform": "NAVER", "category": "ECONOMY", "purpose": "투자 전략", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "T1", "platform": "TISTORY", "category": "ECONOMY", "purpose": "섹터 분석", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "T2", "platform": "TISTORY", "category": "SHOPPING", "purpose": "식품/건강 추천", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "T3", "platform": "TISTORY", "category": "ECONOMY", "purpose": "금융상품 소개", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "T4", "platform": "TISTORY", "category": "SHOPPING", "purpose": "패션 추천", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false },
    { "label": "T5", "platform": "TISTORY", "category": "SHOPPING", "purpose": "생활용품 추천", "title": "...", "angle": "...", "summaryLines": ["...", "...", "..."], "clickReason": "...", "keywords": ["...", "..."], "recommended": false }
  ],
  "recommendedCombos": [
    { "type": "조회수 노림", "naver": "N5", "tistory": "T4" },
    { "type": "오늘 시장 핵심형", "naver": "N1", "tistory": "T1" }
  ]
}
`.trim();
}

export async function generateCandidates(items: SourceItem[]): Promise<CandidatesResult> {
  const raw = await callAI(SYSTEM_PROMPT, buildUserPrompt(items));
  const parsed = JSON.parse(raw) as CandidatesResult;
  return parsed;
}
