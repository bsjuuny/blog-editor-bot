import { SourceItem } from "@prisma/client";

const HIGH_FIT_KEYWORDS = [
  "추천", "비교", "정리", "총정리", "방법", "후기", "리뷰", "순위", "TOP",
  "가이드", "체크리스트", "꿀팁", "필수", "완벽", "베스트",
];

const HIGH_VALUE_FINANCE = [
  "공모주", "상한가", "급등", "IPO", "청약", "배당", "실적",
  "금리", "환율", "코스피", "반도체", "AI",
];

const HIGH_VALUE_SHOPPING = [
  "가성비", "할인", "특가", "추천", "비교", "리뷰", "랭킹",
  "인기", "베스트", "신상", "트렌드",
];

export function scoreBlogFit(item: SourceItem): number {
  let score = 0;
  const text = `${item.title} ${item.summary ?? ""}`.toLowerCase();

  // 제목 길이 (15~45자 최적)
  const titleLen = item.title.length;
  if (titleLen >= 15 && titleLen <= 45) score += 20;
  else if (titleLen >= 10 && titleLen < 15) score += 10;
  else if (titleLen > 45) score += 8;

  // 요약 길이
  const summaryLen = item.summary?.length ?? 0;
  if (summaryLen > 100) score += 15;
  else if (summaryLen > 50) score += 8;

  // 블로그 친화적 키워드 (제목+요약에 포함 여부)
  const fitCount = HIGH_FIT_KEYWORDS.filter((k) => text.includes(k.toLowerCase())).length;
  score += Math.min(fitCount * 8, 20);

  // 카테고리별 고가치 키워드
  const valueWords = item.category === "SHOPPING" ? HIGH_VALUE_SHOPPING : HIGH_VALUE_FINANCE;
  const valueCount = valueWords.filter((k) => text.includes(k.toLowerCase())).length;
  score += Math.min(valueCount * 6, 18);

  // sourceType 가산점
  if (item.sourceType === "TREND") score += 12;
  else if (item.sourceType === "IPO") score += 15;
  else if (item.sourceType === "PRODUCT") score += 10;

  // 쇼핑은 상시 수요 가산
  if (item.category === "SHOPPING") score += 5;

  // 최신성 — publishedAt 기준 (없으면 collectedAt)
  const base = item.publishedAt ? new Date(item.publishedAt) : new Date(item.collectedAt);
  const ageHours = (Date.now() - base.getTime()) / 3_600_000;
  if (ageHours < 1) score += 15;
  else if (ageHours < 3) score += 10;
  else if (ageHours < 6) score += 5;

  return Math.min(Math.round(score), 100);
}

export function scoreImportance(item: SourceItem): number {
  let score = 0;
  const text = `${item.title} ${item.summary ?? ""}`;

  if (item.relatedTickers.length > 0) score += 15;
  if (item.relatedProducts.length > 0) score += 10;
  if (item.sourceType === "IPO") score += 25;
  else if (item.sourceType === "FX") score += 15;
  else if (item.sourceType === "NEWS") score += 10;
  else if (item.sourceType === "TREND") score += 12;

  const urgentWords = ["공모주", "상한가", "급등", "급락", "청약", "마감", "한정"];
  const urgentCount = urgentWords.filter((k) => text.includes(k)).length;
  score += Math.min(urgentCount * 10, 30);

  return Math.min(Math.round(score), 100);
}
