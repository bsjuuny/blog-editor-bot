import { Provider, RawItem } from "./types";

const CLIENT_ID = process.env.NAVER_CLIENT_ID!;
const CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET!;

// 카테고리별 풀 — 수집할 때마다 서로 다른 도메인에서 1개씩 선택
const CATEGORY_POOLS: Record<string, string[]> = {
  가전:   ["인기 가전 추천", "가성비 노트북", "무선청소기 추천", "공기청정기 추천", "로봇청소기"],
  뷰티:   ["요즘 뜨는 스킨케어", "여름 자외선차단제", "인기 향수 추천", "탈모샴푸 추천", "비타민C 세럼"],
  식품:   ["건강식품 추천", "프로틴 보충제", "다이어트 식품", "인기 간식", "비타민 추천"],
  패션:   ["여름 의류 추천", "가성비 운동화", "등산복 추천", "남성 반팔 추천", "여성 여름 원피스"],
  생활:   ["주방용품 추천", "홈오피스 용품", "수납 아이디어", "인테리어 소품", "반려동물용품"],
  유아:   ["유아 장난감 추천", "육아용품 필수템", "어린이 도서", "유모차 추천", "아기 이유식"],
  스포츠: ["운동기구 추천", "홈트레이닝 용품", "요가매트 추천", "러닝화 추천", "캠핑용품"],
};

const SEASONAL_OVERRIDE: Record<number, string[]> = {
  1:  ["겨울 패딩", "신년 가전"],
  2:  ["발렌타인 선물", "봄맞이 인테리어"],
  3:  ["신학기 노트북", "봄 의류"],
  4:  ["봄 캠핑용품", "미세먼지 마스크"],
  5:  ["어버이날 선물", "스승의날 선물"],
  6:  ["에어컨 추천", "선풍기 추천"],
  7:  ["여름 캠핑", "여행가방 추천"],
  8:  ["개학 준비 용품", "헬스용품"],
  9:  ["추석 선물세트", "에어프라이어"],
  10: ["가을 캠핑", "보일러 추천"],
  11: ["블프 할인템", "크리스마스 선물"],
  12: ["연말 선물", "겨울 가전"],
};

function buildQueries(now: Date): { query: string; domain: string }[] {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const hour = now.getHours();

  const seed = day * 31 + hour;
  const domains = Object.keys(CATEGORY_POOLS);

  // 카테고리마다 1개씩 로테이션
  const picks = domains.map((domain, i) => {
    const pool = CATEGORY_POOLS[domain]!;
    return { query: pool[(seed + i * 7) % pool.length]!, domain };
  });

  // 시즌 키워드 2개 추가
  const seasonal = SEASONAL_OVERRIDE[month] ?? [];
  const seasonalPicks = seasonal.map((q) => ({ query: q, domain: "시즌" }));

  return [...picks, ...seasonalPicks];
}

async function searchShopping(query: string, domain?: string): Promise<RawItem[]> {
  const url = `https://openapi.naver.com/v1/search/shop.json?query=${encodeURIComponent(query)}&display=5&sort=sim`;
  const res = await fetch(url, {
    headers: {
      "X-Naver-Client-Id": CLIENT_ID,
      "X-Naver-Client-Secret": CLIENT_SECRET,
    },
  });
  if (!res.ok) return [];

  const json = await res.json() as {
    items: Array<{
      title: string;
      link: string;
      image: string;
      lprice: string;
      hprice: string;
      mallName: string;
      brand?: string;
      category1?: string;
      category2?: string;
    }>;
  };

  // 개별 상품 대신 카테고리 트렌드 요약 1건으로 반환
  if (json.items.length === 0) return [];

  const cleanTitle = (t: string) => t.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const titles = json.items.map((i) => cleanTitle(i.title));
  const prices = json.items.map((i) => Number(i.lprice)).filter(Boolean);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const keywords = query.split(" ").filter((k) => k.length > 1);

  return [
    {
      category: "SHOPPING" as const,
      sourceType: "TREND" as const,
      title: `${query} 트렌드 — ${titles[0]} 외 인기 상품`,
      url: `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(query)}`,
      publisher: "네이버쇼핑",
      publishedAt: new Date(),
      summary: `"${query}" 검색 기준 인기 상품: ${titles.slice(0, 3).join(", ")}. 가격대 ${minPrice.toLocaleString()}~${maxPrice.toLocaleString()}원.`,
      keywords,
      relatedTickers: [],
      relatedProducts: titles.slice(0, 5),
      rawMeta: { query, domain: domain ?? "기타", source: "naver-shopping", priceMin: minPrice, priceMax: maxPrice },
    },
  ];
}

export const naverShoppingProvider: Provider = {
  name: "naver-shopping",
  async fetch(): Promise<RawItem[]> {
    const now = new Date();
    const all = buildQueries(now);

    // 도메인이 겹치지 않게 최대 5개 선택
    const seen = new Set<string>();
    const selected: { query: string; domain: string }[] = [];
    for (const item of all) {
      if (selected.length >= 5) break;
      if (!seen.has(item.domain)) {
        seen.add(item.domain);
        selected.push(item);
      }
    }

    const results = await Promise.allSettled(selected.map(({ query, domain }) => searchShopping(query, domain)));
    return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  },
};
