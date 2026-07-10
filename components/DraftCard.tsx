"use client";

import { useState } from "react";

interface DraftCardProps {
  id: string;
  title: string;
  body: string;
  hashtags: string[];
  disclaimer?: string | null;
  platform: string;
  status: string;
  label: string;
  category: string;
  createdAt: string;
  onStatusChange?: (id: string, status: string) => void;
  onSend?: (id: string) => void;
}

export function DraftCard({ id, title, body, hashtags, disclaimer, platform, status, label, category, createdAt, onStatusChange, onSend }: DraftCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const statusColor: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-600",
    SENT: "bg-green-100 text-green-700",
    ARCHIVED: "bg-red-100 text-red-400",
  };

  const fullText = `[제목]\n${title}\n\n[본문]\n${body}\n\n[해시태그]\n${hashtags.join(" ")}\n\n[주의 문구]\n${disclaimer ?? ""}`;

  const copyAll = async () => {
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden">
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs font-bold text-gray-500">[{label}]</span>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{platform}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${statusColor[status] ?? "bg-gray-100"}`}>{status}</span>
          </div>
          <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
          <p className="text-xs text-gray-400 mt-1">{new Date(createdAt).toLocaleString("ko-KR")}</p>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-xs text-blue-600 hover:text-blue-800 whitespace-nowrap"
        >
          {expanded ? "접기" : "펼치기"}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 p-4 space-y-3">
          <div>
            <p className="text-xs font-semibold text-gray-500 mb-1">본문</p>
            <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed bg-gray-50 rounded-lg p-3 text-xs">
              {body}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500 mb-1">해시태그</p>
            <p className="text-xs text-blue-600">{hashtags.join(" ")}</p>
          </div>
          {disclaimer && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-1">주의 문구</p>
              <p className="text-xs text-gray-500 italic">{disclaimer}</p>
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <button
              onClick={copyAll}
              className="flex-1 text-xs py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors"
            >
              {copied ? "✅ 복사됨" : "전체 복사"}
            </button>
            {onSend && status !== "SENT" && (
              <button
                onClick={() => onSend(id)}
                className="flex-1 text-xs py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                텔레그램 전송
              </button>
            )}
            {onStatusChange && status !== "ARCHIVED" && (
              <button
                onClick={() => onStatusChange(id, "ARCHIVED")}
                className="text-xs py-2 px-3 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
              >
                보관
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
