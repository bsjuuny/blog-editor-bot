"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { CandidateCard } from "@/components/CandidateCard";
import { useRouter } from "next/navigation";

interface Candidate {
  id: string;
  label: string;
  platform: string;
  category: string;
  purpose: string;
  title: string;
  summaryLines: string[];
  clickReason?: string | null;
  keywords: string[];
  recommended: boolean;
  drafts?: { id: string; status: string }[];
}

export default function CandidatesPage() {
  const router = useRouter();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const inFlight = useRef(new Set<string>());

  const load = useCallback(async () => {
    const res = await fetch("/api/candidates");
    if (res.ok) {
      const json = await res.json() as { date: string; candidates: Candidate[] };
      setDate(json.date);
      setCandidates(json.candidates);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const writeDraft = async (candidateId: string) => {
    if (inFlight.current.has(candidateId)) return;
    inFlight.current.add(candidateId);
    setRunning(candidateId);
    try {
      await fetch("/api/write-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId }),
      });
    } finally {
      inFlight.current.delete(candidateId);
      setRunning(null);
      await load();
      router.push("/drafts");
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    const ids = candidates.filter((c) => !(c.drafts?.length)).map((c) => c.id);
    setSelected(new Set(ids));
  };

  const writeBatch = async () => {
    const ids = [...selected];
    if (ids.length === 0) return;
    setRunning("batch");
    setBatchProgress({ done: 0, total: ids.length });
    let done = 0;
    for (const id of ids) {
      await fetch("/api/write-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId: id }),
      });
      done++;
      setBatchProgress({ done, total: ids.length });
    }
    setRunning(null);
    setBatchProgress(null);
    setSelected(new Set());
    await load();
    router.push("/drafts");
  };

  const naverCands = candidates.filter((c) => c.platform === "NAVER");
  const tistoryCands = candidates.filter((c) => c.platform === "TISTORY");
  const hasSelection = selected.size > 0;

  if (loading) return <div className="text-center py-20 text-gray-400">불러오는 중...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">오늘의 후보</h1>
          <p className="text-sm text-gray-500">{date}</p>
        </div>
        <span className="text-sm text-gray-500">총 {candidates.length}개</span>
      </div>

      {candidates.length === 0 && (
        <div className="text-center py-12 bg-white border border-dashed border-gray-200 rounded-xl">
          <p className="text-gray-400">후보가 없습니다. 대시보드에서 후보를 생성해주세요.</p>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
          <span className="text-sm text-blue-700 font-medium">
            {hasSelection ? `${selected.size}개 선택됨` : "후보를 선택하세요"}
          </span>
          <div className="flex gap-2 ml-auto">
            <button
              onClick={selectAll}
              className="text-xs px-3 py-1.5 rounded-lg border border-blue-300 text-blue-700 hover:bg-blue-100"
            >
              전체 선택
            </button>
            {hasSelection && (
              <>
                <button
                  onClick={() => setSelected(new Set())}
                  className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100"
                >
                  선택 해제
                </button>
                <button
                  onClick={writeBatch}
                  disabled={!!running}
                  className="text-xs px-4 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 font-medium"
                >
                  {running === "batch"
                    ? `생성 중... (${batchProgress?.done ?? 0}/${batchProgress?.total ?? 0})`
                    : `선택 ${selected.size}개 상세글 생성`}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {naverCands.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">📝 네이버 블로그</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {naverCands.map((c) => (
              <CandidateCard
                key={c.id}
                {...c}
                hasDraft={(c.drafts?.length ?? 0) > 0}
                selected={selected.has(c.id)}
                onSelect={toggleSelect}
                onWrite={running === c.id ? undefined : () => writeDraft(c.id)}
              />
            ))}
          </div>
        </section>
      )}

      {tistoryCands.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">📝 티스토리</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tistoryCands.map((c) => (
              <CandidateCard
                key={c.id}
                {...c}
                hasDraft={(c.drafts?.length ?? 0) > 0}
                selected={selected.has(c.id)}
                onSelect={toggleSelect}
                onWrite={running === c.id ? undefined : () => writeDraft(c.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
