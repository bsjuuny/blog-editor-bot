interface SourceCardProps {
  title: string;
  publisher?: string | null;
  summary?: string | null;
  keywords: string[];
  category: string;
  sourceType: string;
  blogFitScore: number;
  collectedAt: string;
}

export function SourceCard({ title, publisher, summary, keywords, category, sourceType, blogFitScore, collectedAt }: SourceCardProps) {
  const isEconomy = category === "ECONOMY";
  const bg = isEconomy ? "bg-blue-50 border-blue-100" : "bg-orange-50 border-orange-100";
  const scoreColor = blogFitScore >= 60 ? "text-green-600" : blogFitScore >= 40 ? "text-yellow-600" : "text-gray-400";

  return (
    <div className={`border ${bg} rounded-lg p-3`}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex gap-1.5">
          <span className="text-xs bg-white border border-gray-200 text-gray-600 px-1.5 py-0.5 rounded">{sourceType}</span>
          <span className="text-xs bg-white border border-gray-200 text-gray-600 px-1.5 py-0.5 rounded">{isEconomy ? "경제" : "쇼핑"}</span>
        </div>
        <span className={`text-xs font-bold ${scoreColor}`}>블로그적합 {blogFitScore.toFixed(0)}점</span>
      </div>
      <p className="text-sm font-medium text-gray-800 leading-snug mb-1">{title}</p>
      {publisher && <p className="text-xs text-gray-400 mb-1">{publisher}</p>}
      {summary && <p className="text-xs text-gray-600 mb-2 line-clamp-2">{summary}</p>}
      <div className="flex flex-wrap gap-1">
        {keywords.slice(0, 5).map((k) => (
          <span key={k} className="text-xs bg-white text-gray-500 px-1.5 py-0.5 rounded border border-gray-200">{k}</span>
        ))}
      </div>
      <p className="text-xs text-gray-300 mt-2">{new Date(collectedAt).toLocaleString("ko-KR")}</p>
    </div>
  );
}
