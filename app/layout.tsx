import type { Metadata } from "next";
import { APP_NAME, APP_TAGLINE } from "@/lib/labels";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_NAME} · ${APP_TAGLINE}`,
  description: "일일 할 일을 주간계획과 1년 목표에 연결해 관리합니다.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
