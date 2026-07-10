import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Blog Editor Bot",
  description: "경제/쇼핑 블로그 편집회의 자동화",
};

const navItems = [
  { href: "/", label: "대시보드" },
  { href: "/sources", label: "수집 데이터" },
  { href: "/candidates", label: "후보" },
  { href: "/drafts", label: "초안" },
  { href: "/settings", label: "설정" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${geist.variable} h-full`}>
      <body className="min-h-full bg-gray-50 text-gray-900 antialiased">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4">
          <nav className="max-w-5xl mx-auto flex items-center gap-6 h-12">
            <span className="font-bold text-sm text-gray-800">📝 Blog Editor Bot</span>
            <div className="flex items-center gap-1 ml-auto">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-sm px-3 py-1.5 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
