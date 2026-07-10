"use client";

interface CandidateCardProps {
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
  hasDraft?: boolean;
  selected?: boolean;
  onSelect?: (id: string) => void;
  onWrite?: () => void;
}

export function CandidateCard({
  id,
  label,
  platform,
  category,
  purpose,
  title,
  summaryLines,
  clickReason,
  keywords,
  recommended,
  hasDraft,
  selected,
  onSelect,
  onWrite,
}: CandidateCardProps) {
  const isEconomy = category === "ECONOMY";
  const borderColor = selected
    ? "border-blue-400 ring-2 ring-blue-200"
    : isEconomy
    ? "border-blue-200"
    : "border-orange-200";
  const badgeBg = isEconomy ? "bg-blue-50 text-blue-700" : "bg-orange-50 text-orange-700";
  const platformBg = platform === "NAVER" ? "bg-green-100 text-green-700" : "bg-purple-100 text-purple-700";

  return (
    <div
      className={`border ${borderColor} rounded-xl p-4 bg-white shadow-sm hover:shadow-md transition-all relative`}
    >
      {onSelect && (
        <input
          type="checkbox"
          checked={selected ?? false}
          onChange={() => onSelect(id)}
          className="absolute top-3 right-3 w-4 h-4 accent-blue-600 cursor-pointer"
        />
      )}

      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-gray-800 text-sm">[{label}]</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${platformBg}`}>{platform}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${badgeBg}`}>{isEconomy ? "경제" : "쇼핑"}</span>
          {recommended && <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700">⭐ 추천</span>}
          {hasDraft && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">초안있음</span>}
        </div>
      </div>

      <p className="text-xs text-gray-400 mb-1">{purpose}</p>
      <h3 className="font-semibold text-gray-900 text-sm leading-snug mb-3 pr-6">{title}</h3>

      <ul className="space-y-1 mb-3">
        {summaryLines.map((line, i) => (
          <li key={i} className="text-xs text-gray-600 flex gap-1.5">
            <span className="text-gray-400 mt-0.5">·</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>

      {clickReason && (
        <p className="text-xs text-gray-500 mb-3">
          <span className="font-medium text-gray-700">클릭 포인트:</span> {clickReason}
        </p>
      )}

      <div className="flex flex-wrap gap-1 mb-3">
        {keywords.map((k) => (
          <span key={k} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{k}</span>
        ))}
      </div>

      {onWrite && (
        <button
          onClick={onWrite}
          disabled={hasDraft}
          className={`w-full text-xs py-2 rounded-lg font-medium transition-colors ${
            hasDraft
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-gray-900 text-white hover:bg-gray-700"
          }`}
        >
          {hasDraft ? "초안 생성됨" : "상세글 생성"}
        </button>
      )}
    </div>
  );
}
