"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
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
  drafts?: { id: string }[];
}

interface RunLog {
  id: string;
  jobName: string;
  status: string;
  message?: string | null;
  startedAt: string;
}

interface TodayData {
  date: string;
  sourceCount: number;
  economyCount: number;
  shoppingCount: number;
  candidateCount: number;
  draftCount: number;
  candidates: Candidate[];
  recentLogs: RunLog[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<TodayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const inFlight = useRef(new Set<string>());

  const load = useCallback(async () => {
    const res = await fetch("/api/today");
    if (res.ok) setData(await res.json() as TodayData);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const runJob = async (job: string, url: string, body?: object) => {
    setRunning(job);
    setMsg("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json() as Record<string, unknown>;
      if (json.error) setMsg(`❌ ${String(json.error)}`);
      else if (job === "collect") setMsg(`✅ 수집 ${json.collected}건 완료`);
      else if (job === "generate") { setMsg(`✅ 후보 ${json.count}개 생성 완료`); setSelected(new Set()); }
      else if (job === "send") setMsg("✅ 텔레그램 전송 완료");
    } catch {
      setMsg("❌ 요청 실패");
    } finally {
      setRunning(null);
      await load();
    }
  };

  const writeDraft = async (candidateId: string) => {
    if (inFlight.current.has(candidateId)) return;
    inFlight.current.add(candidateId);
    setRunning("write-" + candidateId);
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
    const allIds = data?.candidates.filter((c) => !(c.drafts?.length)).map((c) => c.id) ?? [];
    setSelected(new Set(allIds));
  };

  const clearSelect = () => setSelected(new Set());

  const writeBatch = async () => {
    const ids = [...selected];
    if (ids.length === 0) return;
    setRunning("batch");
    setMsg("");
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
    setMsg(`✅ 상세글 ${ids.length}개 생성 완료`);
    await load();
    router.push("/drafts");
  };

  if (loading) return <div className="text-center py-20 text-gray-400">불러오는 중...</div>;

  const naverCands = data?.candidates.filter((c) => c.platform === "NAVER") ?? [];
  const tistoryCands = data?.candidates.filter((c) => c.platform === "TISTORY") ?? [];
  const hasSelection = selected.size > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">오늘의 편집회의</h1>
          <p className="text-sm text-gray-500">{data?.date}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => runJob("collect", "/api/collect")}
            disabled={!!running}
            className="text-sm px-3 py-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
          >
            {running === "collect" ? "수집 중..." : "데이터 수집"}
          </button>
          <button
            onClick={() => runJob("generate", "/api/generate-candidates")}
            disabled={!!running}
            className="text-sm px-3 py-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
          >
            {running === "generate" ? "생성 중..." : "후보 생성"}
          </button>
          <button
            onClick={() => runJob("send", "/api/telegram/send", { type: "candidates" })}
            disabled={!!running || !data?.candidateCount}
            className="text-sm px-3 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-40"
          >
            {running === "send" ? "전송 중..." : "텔레그램 발송"}
          </button>
        </div>
      </div>

      {msg && <div className="text-sm p-3 bg-gray-100 rounded-lg">{msg}</div>}

      {/* 통계 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "전체 수집", value: data?.sourceCount ?? 0, href: "/sources" },
          { label: "경제", value: data?.economyCount ?? 0, href: "/sources?category=ECONOMY" },
          { label: "쇼핑", value: data?.shoppingCount ?? 0, href: "/sources?category=SHOPPING" },
          { label: "후보", value: data?.candidateCount ?? 0, href: "/candidates" },
        ].map((s) => (
          <Link key={s.label} href={s.href} className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
            <p className="text-xs text-gray-500 mb-1">{s.label}</p>
            <p className="text-2xl font-bold">{s.value}<span className="text-sm font-normal text-gray-400 ml-1">건</span></p>
          </Link>
        ))}
      </div>

      {data?.candidateCount === 0 && (
        <div className="text-center py-12 bg-white border border-dashed border-gray-200 rounded-xl">
          <p className="text-gray-400 mb-2">오늘 후보가 없습니다.</p>
          <p className="text-sm text-gray-500">① 데이터 수집 → ② 후보 생성 순으로 실행하세요.</p>
        </div>
      )}

      {/* 선택 일괄 처리 툴바 */}
      {(data?.candidateCount ?? 0) > 0 && (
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
                  onClick={clearSelect}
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
          <h2 className="text-sm font-semibold text-gray-700 mb-3">📝 네이버 후보</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {naverCands.map((c) => (
              <CandidateCard
                key={c.id}
                {...c}
                hasDraft={(c.drafts?.length ?? 0) > 0}
                selected={selected.has(c.id)}
                onSelect={toggleSelect}
                onWrite={running === "write-" + c.id ? undefined : () => writeDraft(c.id)}
              />
            ))}
          </div>
        </section>
      )}

      {tistoryCands.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-3">📝 티스토리 후보</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tistoryCands.map((c) => (
              <CandidateCard
                key={c.id}
                {...c}
                hasDraft={(c.drafts?.length ?? 0) > 0}
                selected={selected.has(c.id)}
                onSelect={toggleSelect}
                onWrite={running === "write-" + c.id ? undefined : () => writeDraft(c.id)}
              />
            ))}
          </div>
        </section>
      )}

      {(data?.recentLogs?.length ?? 0) > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-2">최근 실행 로그</h2>
          <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
            {data!.recentLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex items-center gap-4 px-4 py-2 text-xs">
                <span className="font-medium text-gray-700 w-36">{log.jobName}</span>
                <span className={log.status === "SUCCESS" ? "text-green-600" : log.status === "FAILURE" ? "text-red-500" : "text-yellow-500"}>
                  {log.status}
                </span>
                <span className="text-gray-400 flex-1 truncate">{log.message}</span>
                <span className="text-gray-300 whitespace-nowrap">{new Date(log.startedAt).toLocaleTimeString("ko-KR")}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
