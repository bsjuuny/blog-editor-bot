"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SourceCard } from "@/components/SourceCard";
import { Suspense } from "react";

interface SourceItem {
  id: string;
  title: string;
  publisher?: string | null;
  summary?: string | null;
  keywords: string[];
  category: string;
  sourceType: string;
  blogFitScore: number;
  collectedAt: string;
}

function SourcesContent() {
  const searchParams = useSearchParams();
  const category = searchParams.get("category");
  const [items, setItems] = useState<SourceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string | null>(category);

  const load = async (cat: string | null, p: number) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p) });
    if (cat) params.set("category", cat);
    const res = await fetch(`/api/sources?${params}`);
    if (res.ok) {
      const json = await res.json() as { items: SourceItem[]; total: number };
      setItems(json.items);
      setTotal(json.total);
    }
    setLoading(false);
  };

  useEffect(() => { load(activeCategory, page); }, [activeCategory, page]);

  const tabs = [
    { label: "전체", value: null },
    { label: "경제", value: "ECONOMY" },
    { label: "쇼핑", value: "SHOPPING" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">수집 데이터</h1>
        <span className="text-sm text-gray-500">총 {total}건</span>
      </div>

      <div className="flex gap-2">
        {tabs.map((t) => (
          <button
            key={String(t.value)}
            onClick={() => { setActiveCategory(t.value); setPage(1); }}
            className={`text-sm px-4 py-1.5 rounded-full transition-colors ${
              activeCategory === t.value
                ? "bg-gray-900 text-white"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">불러오는 중...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-gray-400">수집된 데이터가 없습니다.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((item) => (
            <SourceCard key={item.id} {...item} collectedAt={item.collectedAt} />
          ))}
        </div>
      )}

      {total > 20 && (
        <div className="flex justify-center gap-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">이전</button>
          <span className="px-3 py-1.5 text-sm">{page} / {Math.ceil(total / 20)}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(total / 20)} className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">다음</button>
        </div>
      )}
    </div>
  );
}

export default function SourcesPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">불러오는 중...</div>}>
      <SourcesContent />
    </Suspense>
  );
}
