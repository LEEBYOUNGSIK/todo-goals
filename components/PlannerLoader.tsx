"use client";

import dynamic from "next/dynamic";

// 첫 화면의 날짜는 사용자의 현지 시간으로 정해지므로 브라우저에서만 그린다.
export const PlannerLoader = dynamic(() => import("@/components/Planner"), {
  ssr: false,
  loading: () => <p className="p-8 text-sm text-muted">불러오는 중…</p>,
});
