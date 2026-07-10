"use client";

import { useEffect, useState } from "react";
import { DraftCard } from "@/components/DraftCard";

interface Draft {
  id: string;
  title: string;
  body: string;
  hashtags: string[];
  disclaimer?: string | null;
  platform: string;
  status: string;
  createdAt: string;
  candidate: { label: string; platform: string; category: string };
}

export default function DraftsPage() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = async (p: number) => {
    setLoading(true);
    const res = await fetch(`/api/drafts?page=${p}`);
    if (res.ok) {
      const json = await res.json() as { drafts: Draft[]; total: number };
      setDrafts(json.drafts);
      setTotal(json.total);
    }
    setLoading(false);
  };

  useEffect(() => { load(page); }, [page]);

  const changeStatus = async (id: string, status: string) => {
    await fetch("/api/drafts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await load(page);
  };

  const sendDraft = async (id: string) => {
    await fetch("/api/telegram/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "draft", draftId: id }),
    });
    await load(page);
  };

  if (loading) return <div className="text-center py-20 text-gray-400">불러오는 중...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">초안 목록</h1>
        <span className="text-sm text-gray-500">총 {total}개</span>
      </div>

      {drafts.length === 0 && (
        <div className="text-center py-12 bg-white border border-dashed border-gray-200 rounded-xl">
          <p className="text-gray-400">생성된 초안이 없습니다.</p>
        </div>
      )}

      <div className="space-y-3">
        {drafts.map((d) => (
          <DraftCard
            key={d.id}
            id={d.id}
            title={d.title}
            body={d.body}
            hashtags={d.hashtags}
            disclaimer={d.disclaimer}
            platform={d.platform}
            status={d.status}
            label={d.candidate.label}
            category={d.candidate.category}
            createdAt={d.createdAt}
            onStatusChange={changeStatus}
            onSend={sendDraft}
          />
        ))}
      </div>

      {total > 10 && (
        <div className="flex justify-center gap-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">이전</button>
          <span className="px-3 py-1.5 text-sm">{page} / {Math.ceil(total / 10)}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(total / 10)} className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">다음</button>
        </div>
      )}
    </div>
  );
}
