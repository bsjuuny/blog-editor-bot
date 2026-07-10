import { Candidate, SourceItem } from "@prisma/client";
import { callAIText } from ".";

const ECONOMY_DISCLAIMER =
  "※ 본 글은 투자 권유가 아닌 정보 제공 목적입니다. 투자 판단과 책임은 투자자 본인에게 있습니다.";
const SHOPPING_DISCLAIMER =
  "※ 본 글은 정보 제공 목적이며, 가격과 재고는 시점에 따라 달라질 수 있습니다. 구매 전 판매처 정보를 확인해 주세요.";

export interface DraftResult {
  title: string;
  body: string;
  hashtags: string[];
  disclaimer: string;
}

export async function generateDraft(
  candidate: Candidate,
  relatedSources: SourceItem[]
): Promise<DraftResult> {
  const disclaimer =
    candidate.category === "ECONOMY" ? ECONOMY_DISCLAIMER : SHOPPING_DISCLAIMER;

  const systemPrompt =
    candidate.category === "ECONOMY"
      ? `당신은 경제/주식에 관심 많은 30대 직장인 블로거입니다. 전문 애널리스트가 아니라 평범한 개인 투자자 시각에서 글을 씁니다.

[글쓰기 원칙]
- 도입부: "요즘 ~가 화제더라고요", "저도 이번에 처음 알았는데" 같은 자연스러운 일상 문장으로 시작하세요. 절대 주제 설명으로 바로 시작하지 마세요.
- 본문: 딱딱한 소제목 나열 금지. 대화하듯 이야기를 이어가세요. 소제목은 2개 이내로 제한하고, 꼭 필요할 때만 사용하세요.
- 개인 의견: "제 생각엔", "솔직히", "개인적으로는" 같은 표현으로 1인칭 관점을 최소 2회 이상 넣으세요.
- 마무리: "도움이 됐으면 좋겠습니다" 같은 틀에 박힌 문장 금지. 질문이나 여운을 남기는 방식으로 끝내세요.
- 분량: 1,200자 이상
- 원문 복사 절대 금지. 투자 권유 아님 문구 포함.`
      : `당신은 쇼핑과 생활용품에 관심 많은 30대 블로거입니다. 직접 써본 사람처럼 솔직하고 현실적인 시각으로 글을 씁니다.

[글쓰기 원칙]
- 도입부: "이거 사려고 한참 고민했는데", "요즘 주변에서 많이들 쓰더라고요" 같은 공감 가는 상황 묘사로 시작하세요. 상품 소개로 바로 시작하지 마세요.
- 본문: 광고 문구 느낌 나는 표현 금지("최고의 선택", "강력 추천" 등). 장단점을 함께 언급하고, 구매 시 주의사항을 솔직하게 적으세요.
- 개인 의견: "저라면", "실제로 써보니", "솔직히 말하면" 같은 표현으로 1인칭 관점을 최소 2회 이상 넣으세요.
- 마무리: 요약 나열 금지. 독자가 스스로 판단할 수 있도록 열린 마무리를 하세요.
- 분량: 1,200자 이상
- 원문 복사 절대 금지. 가격·재고 변동 가능 문구 포함.`;

  const sourceSummary = relatedSources
    .slice(0, 5)
    .map((s) => `- ${s.title}: ${s.summary ?? ""}`)
    .join("\n");

  const userPrompt = `
[후보 정보]
제목: ${candidate.title}
목적: ${candidate.purpose}
각도: ${candidate.angle ?? ""}
핵심 포인트:
${candidate.summaryLines.map((l) => `- ${l}`).join("\n")}
키워드: ${candidate.keywords.join(", ")}
플랫폼: ${candidate.platform}

[참고 원천 데이터 (요약만, 원문 복사 금지)]
${sourceSummary}

위를 참고해 블로그 글을 작성하세요.

형식:
[제목]
(클릭을 유도하는 자연스러운 제목. "~하는 법", "~인 이유", "~했더니" 형태 활용)

[본문]
(위 글쓰기 원칙 준수. 1,200자 이상. 마크다운 최소화 — ## 소제목은 2개 이내, ** 볼드는 꼭 필요할 때만)

[해시태그]
#태그1 #태그2 ...
`.trim();

  const raw = await callAIText(systemPrompt, userPrompt);
  return parseDraftText(raw, disclaimer);
}

function parseDraftText(raw: string, disclaimer: string): DraftResult {
  const titleMatch = raw.match(/\[제목\]\s*\n([\s\S]*?)(?=\[본문\])/);
  const bodyMatch = raw.match(/\[본문\]\s*\n([\s\S]*?)(?=\[해시태그\]|\[주의|\s*$)/);
  const hashMatch = raw.match(/\[해시태그\]\s*\n([\s\S]*?)(?=\[주의|\s*$)/);

  const title = titleMatch?.[1]?.trim() ?? "";
  const body = bodyMatch?.[1]?.trim() ?? raw;
  const hashRaw = hashMatch?.[1]?.trim() ?? "";
  const hashtags = hashRaw.match(/#[\w가-힣]+/g) ?? [];

  return { title, body, hashtags, disclaimer };
}
