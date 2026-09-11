import { Provider, RawItem } from "./types";

const CLIENT_ID = process.env.NAVER_CLIENT_ID!;
const CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET!;

// 시장 시간대별로 관련성 높은 쿼리를 동적으로 생성
function buildQueries(now: Date): string[] {
  const hour = now.getHours();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  const base = ["코스피 오늘", "코스닥 오늘", "환율 오늘", "주식 급등", "경제 뉴스"];

  const byHour: string[] = [];
  if (hour < 10) byHour.push("장전 시황", "프리마켓", "미국증시 마감");
  else if (hour < 12) byHour.push("오전 시황", "반도체 주가", "외국인 순매수");
  else if (hour < 14) byHour.push("공모주 청약", "IPO 일정", `${month}월 공시`);
  else byHour.push("장마감 시황", "오늘 급등주", "코스피 마감");

  // 월별 시즌 키워드
  const seasonal: Record<number, string> = {
    1: "1월 경제전망", 2: "설날 소비", 3: "1분기 실적",
    4: "배당주", 5: "5월 증시", 6: "상반기 결산",
    7: "2분기 실적", 8: "여름 소비", 9: "하반기 전망",
    10: "3분기 실적", 11: "연말 배당", 12: "연말 증시",
  };

  // 날짜 기반 랜덤성 (같은 날에도 수집 회차마다 다르게)
  const seed = hour * 100 + day;
  const extras = ["금리", "채권", "원자재", "AI반도체", "2차전지", "바이오", "부동산"];
  const extra = extras[seed % extras.length];

  return [...base, ...byHour, seasonal[month] ?? "경제동향", extra];
}

async function searchNews(query: string): Promise<RawItem[]> {
  const url = `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(query)}&display=5&sort=date`;
  const res = await fetch(url, {
    headers: {
      "X-Naver-Client-Id": CLIENT_ID,
      "X-Naver-Client-Secret": CLIENT_SECRET,
    },
  });
  if (!res.ok) {
    console.error(`[naver-economy] searchNews HTTP ${res.status}:`, await res.text());
    return [];
  }

  const json = await res.json() as {
    items: Array<{
      title: string;
      link: string;
      description: string;
      pubDate: string;
      originallink?: string;
    }>;
  };

  return json.items.map((item) => ({
    category: "ECONOMY" as const,
    sourceType: "NEWS" as const,
    title: clean(item.title),
    url: item.originallink || item.link,
    publisher: extractPublisher(item.link),
    publishedAt: new Date(item.pubDate),
    summary: clean(item.description).slice(0, 200),
    keywords: query.split(" ").filter((k) => k.length > 1),
    relatedTickers: [],
    relatedProducts: [],
    rawMeta: { query, source: "naver-news" },
  }));
}

function clean(str: string) {
  return str.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function extractPublisher(url: string): string {
  try {
    const host = new URL(url).hostname.replace("www.", "");
    const known: Record<string, string> = {
      "hankyung.com": "한국경제", "mk.co.kr": "매일경제",
      "edaily.co.kr": "이데일리", "yna.co.kr": "연합뉴스",
      "etnews.com": "전자신문", "mt.co.kr": "머니투데이",
      "sedaily.com": "서울경제", "chosun.com": "조선일보",
      "joongang.co.kr": "중앙일보", "donga.com": "동아일보",
    };
    return known[host] ?? host;
  } catch {
    return "언론사";
  }
}

export const naverEconomyProvider: Provider = {
  name: "naver-economy",
  async fetch(): Promise<RawItem[]> {
    const now = new Date();
    const queries = buildQueries(now);
    // 현재 시간 기준 3개 쿼리 선택
    const hour = now.getHours();
    const selected = [
      queries[hour % queries.length],
      queries[(hour + 2) % queries.length],
      queries[(hour + 5) % queries.length],
    ];
    const results = await Promise.allSettled(selected.map(searchNews));
    results.forEach((r) => {
      if (r.status === "rejected") console.error("[naver-economy] searchNews rejected:", r.reason?.message ?? r.reason);
    });
    return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  },
};
