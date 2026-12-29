import type { Period } from "@/types/item";

// 날짜는 시간대 영향을 받지 않도록 YYYY-MM-DD 문자열로 다루고 계산만 UTC로 한다.
const PATTERN = /^(19|2\d)\d{2}-\d{2}-\d{2}$/;

const parse = (date: string) => new Date(`${date}T00:00:00Z`);
const format = (date: Date) => date.toISOString().slice(0, 10);

/** 1900~2999년의 실제로 있는 날짜인지 확인한다. */
export function isValidDate(value: string): boolean {
  if (!PATTERN.test(value)) return false;
  const date = parse(value);
  return !Number.isNaN(date.getTime()) && format(date) === value;
}

function addDays(date: string, days: number): string {
  const next = parse(date);
  next.setUTCDate(next.getUTCDate() + days);
  return format(next);
}

/** 기간의 대표 날짜로 맞춘다. 주간은 그 주 월요일, 연간은 1월 1일. */
export function normalizeDate(period: Period, date: string): string {
  if (period === "yearly") return `${date.slice(0, 4)}-01-01`;
  if (period === "weekly") return addDays(date, -((parse(date).getUTCDay() + 6) % 7));
  return date;
}

/** 화면의 이전/다음 이동 */
export function shiftDate(period: Period, date: string, step: number): string {
  if (period === "yearly") return `${Number(date.slice(0, 4)) + step}-01-01`;
  return addDays(date, period === "weekly" ? step * 7 : step);
}

/** 사용자의 현지 시간 기준 오늘 */
export function today(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const label = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", ...options }).format(parse(date));

export function formatPeriod(period: Period, date: string): string {
  if (period === "yearly") return `${date.slice(0, 4)}년`;
  if (period === "daily") {
    return label(date, { year: "numeric", month: "long", day: "numeric", weekday: "short" });
  }
  const start = normalizeDate("weekly", date);
  const end = addDays(start, 6);
  const endYear = start.slice(0, 4) === end.slice(0, 4) ? undefined : "numeric";
  return `${label(start, { year: "numeric", month: "long", day: "numeric" })} ~ ${label(end, {
    year: endYear,
    month: "long",
    day: "numeric",
  })}`;
}
