"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

// 같은 사이트 내부 경로만 허용 — 외부 URL로 튕기는 오픈 리다이렉트 방지
function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

function LoginForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (res.ok) {
        window.location.href = safeNext(searchParams.get("next"));
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "로그인 실패");
    } catch {
      setError("네트워크 오류");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-sm mx-auto mt-16 bg-white border border-gray-200 rounded-xl p-6 space-y-4">
      <h1 className="text-lg font-bold">로그인</h1>
      <p className="text-sm text-gray-500">서버에 설정된 ADMIN_TOKEN 을 입력하세요.</p>
      {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}
      <input
        type="password"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        autoFocus
        autoComplete="current-password"
        placeholder="ADMIN_TOKEN"
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={loading || !token}
        className="w-full bg-gray-900 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50"
      >
        {loading ? "확인 중..." : "로그인"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
