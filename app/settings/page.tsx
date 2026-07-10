"use client";

import { useState } from "react";

const CRON_SCHEDULE = [
  { time: "08:30", job: "collect", label: "장전/오전 트렌드 수집" },
  { time: "09:30", job: "collect", label: "장초반 경제/종목 이슈 수집" },
  { time: "10:40", job: "collect", label: "중간 업데이트" },
  { time: "11:20", job: "collect", label: "최종 수집" },
  { time: "11:30", job: "generate-candidates", label: "후보 생성 및 텔레그램 발송" },
  { time: "13:30", job: "collect", label: "공모주/쇼핑 특가 업데이트" },
  { time: "15:40", job: "collect", label: "장마감 데이터 수집" },
];

export default function SettingsPage() {
  const [copied, setCopied] = useState<string | null>(null);

  const copyEcosystem = () => {
    const code = `// ecosystem.config.js 추가분
// PM2 cron 예시 (서버에서 실행 시)
{
  name: "blog-collect-0830",
  script: "node",
  args: "-e \\"fetch('http://localhost:3000/api/collect', { method:'POST', headers:{'x-cron-secret':process.env.CRON_SECRET} }).then(r=>r.json()).then(console.log);\\"",
  cron_restart: "30 8 * * 1-5",
  autorestart: false,
}`;
    navigator.clipboard.writeText(code);
    setCopied("ecosystem");
    setTimeout(() => setCopied(null), 2000);
  };

  const copyVercelCron = () => {
    const code = `// vercel.json
{
  "crons": [
    { "path": "/api/collect", "schedule": "30 8 * * 1-5" },
    { "path": "/api/collect", "schedule": "30 9 * * 1-5" },
    { "path": "/api/collect", "schedule": "40 10 * * 1-5" },
    { "path": "/api/collect", "schedule": "20 11 * * 1-5" },
    { "path": "/api/generate-candidates", "schedule": "30 11 * * 1-5" },
    { "path": "/api/collect", "schedule": "30 13 * * 1-5" },
    { "path": "/api/collect", "schedule": "40 15 * * 1-5" }
  ]
}`;
    navigator.clipboard.writeText(code);
    setCopied("vercel");
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-xl font-bold">설정</h1>

      {/* 환경변수 */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-gray-800">환경변수</h2>
        <div className="space-y-2 text-sm">
          {[
            { key: "DATABASE_URL", desc: "PostgreSQL 연결 문자열" },
            { key: "OPENAI_API_KEY", desc: "OpenAI API 키 (없으면 Mock 데이터 사용)" },
            { key: "TELEGRAM_BOT_TOKEN", desc: "Telegram Bot 토큰" },
            { key: "TELEGRAM_CHAT_ID", desc: "알림 받을 Telegram Chat ID" },
            { key: "NAVER_CLIENT_ID", desc: "네이버 검색 API Client ID (선택)" },
            { key: "NAVER_CLIENT_SECRET", desc: "네이버 검색 API Secret (선택)" },
            { key: "APP_BASE_URL", desc: "서버 URL (webhook 내부 API 호출용)" },
            { key: "CRON_SECRET", desc: "Cron API 보안 토큰" },
          ].map((e) => (
            <div key={e.key} className="flex gap-3 items-start">
              <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono text-gray-700 w-48 shrink-0">{e.key}</code>
              <span className="text-gray-500 text-xs">{e.desc}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Cron 스케줄 */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-gray-800">Cron 스케줄 (평일 기준)</h2>
        <div className="space-y-2">
          {CRON_SCHEDULE.map((s) => (
            <div key={s.time + s.job} className="flex items-center gap-3 text-sm">
              <span className="font-mono text-gray-600 w-12">{s.time}</span>
              <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-500">{s.job}</span>
              <span className="text-gray-600">{s.label}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-2">
          <button
            onClick={copyEcosystem}
            className="text-xs px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            {copied === "ecosystem" ? "✅ 복사됨" : "PM2 설정 복사"}
          </button>
          <button
            onClick={copyVercelCron}
            className="text-xs px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            {copied === "vercel" ? "✅ 복사됨" : "Vercel Cron 복사"}
          </button>
        </div>
      </section>

      {/* Telegram 봇 설정 */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-gray-800">Telegram 봇 연결</h2>
        <div className="space-y-2 text-sm text-gray-600">
          <p>1. <a href="https://t.me/BotFather" className="text-blue-600 underline" target="_blank" rel="noopener noreferrer">@BotFather</a>에서 봇 생성 → TOKEN 발급</p>
          <p>2. <code className="bg-gray-100 px-1 rounded text-xs">TELEGRAM_BOT_TOKEN</code> 환경변수 설정</p>
          <p>3. 봇에게 메시지 전송 → Chat ID 확인 → <code className="bg-gray-100 px-1 rounded text-xs">TELEGRAM_CHAT_ID</code> 설정</p>
          <p>4. Webhook 등록 (APP_BASE_URL 필요):</p>
          <code className="block bg-gray-100 p-2 rounded text-xs">
            https://api.telegram.org/bot{"{TOKEN}"}/setWebhook?url={"{APP_BASE_URL}"}/api/telegram/webhook
          </code>
          <p className="text-xs text-gray-400">※ 로컬에서는 ngrok 또는 localtunnel을 사용해 외부 URL 확보 필요</p>
        </div>
      </section>

      {/* 지원 Provider */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-gray-800">데이터 Provider</h2>
        <div className="space-y-2 text-sm">
          {[
            { name: "mock-economy", status: "✅ 활성", desc: "경제 Mock 데이터 (기본 내장)" },
            { name: "mock-shopping", status: "✅ 활성", desc: "쇼핑 Mock 데이터 (기본 내장)" },
            { name: "Naver Search API", status: "⬜ 미연결", desc: "NAVER_CLIENT_ID/SECRET 설정 시 활성화" },
            { name: "RSS Feed", status: "⬜ 미연결", desc: "lib/providers/rss.ts 구현 후 연결" },
            { name: "KRX/KIND API", status: "⬜ 미연결", desc: "IPO, 공시 데이터 (추후 연결)" },
          ].map((p) => (
            <div key={p.name} className="flex items-center gap-3">
              <span className="w-4">{p.status.split(" ")[0]}</span>
              <span className="font-medium text-gray-700 w-40">{p.name}</span>
              <span className="text-gray-400 text-xs">{p.desc}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
