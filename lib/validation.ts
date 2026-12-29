import { isValidDate } from "@/lib/dates";
import { invalid } from "@/lib/errors";
import {
  type ChildPolicy,
  type ItemInput,
  type ItemPatch,
  PERIODS,
  type Period,
  STATUSES,
  type Status,
  TITLE_MAX,
} from "@/types/item";

const OBJECT_ID = /^[0-9a-f]{24}$/i;

function oneOf<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  if (!allowed.includes(value as T)) {
    throw invalid(`${name} 값은 ${allowed.join(", ")} 중 하나여야 합니다.`);
  }
  return value as T;
}

export function parseId(value: unknown): string {
  if (typeof value !== "string" || !OBJECT_ID.test(value)) throw invalid("ID 형식이 잘못되었습니다.");
  return value.toLowerCase();
}

function parseTitle(value: unknown): string {
  const title = typeof value === "string" ? value.trim() : "";
  if (title.length < 1 || title.length > TITLE_MAX) {
    throw invalid(`제목은 1~${TITLE_MAX}자로 입력하세요.`);
  }
  return title;
}

function parseDate(value: unknown): string {
  if (typeof value !== "string" || !isValidDate(value)) {
    throw invalid("날짜는 YYYY-MM-DD 형식의 올바른 날짜여야 합니다.");
  }
  return value;
}

const parsePeriod = (value: unknown): Period => oneOf(value, PERIODS, "period");
const parseStatus = (value: unknown): Status => oneOf(value, STATUSES, "status");

/** 요청 본문에서 보낸 필드만 검증해 돌려준다. */
export function parsePatch(body: unknown): ItemPatch {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw invalid("요청 본문은 JSON 객체여야 합니다.");
  }
  const raw = body as Record<string, unknown>;
  const patch: ItemPatch = {};
  if (raw.title !== undefined) patch.title = parseTitle(raw.title);
  if (raw.period !== undefined) patch.period = parsePeriod(raw.period);
  if (raw.date !== undefined) patch.date = parseDate(raw.date);
  if (raw.status !== undefined) patch.status = parseStatus(raw.status);
  if (raw.parentId !== undefined) patch.parentId = raw.parentId === null ? null : parseId(raw.parentId);
  if (raw.beforeId !== undefined) patch.beforeId = raw.beforeId === null ? null : parseId(raw.beforeId);
  if (Object.keys(patch).length === 0) throw invalid("변경할 내용이 없습니다.");
  return patch;
}

export function parseCreate(body: unknown): ItemInput {
  const { title, period, date, status = "todo", parentId = null } = parsePatch(body);
  if (title === undefined || period === undefined || date === undefined) {
    throw invalid("title, period, date는 필수입니다.");
  }
  return { title, period, date, status, parentId };
}

export interface ListFilter {
  period?: Period;
  date?: string;
  status?: Status;
}

export function parseFilter(params: URLSearchParams): ListFilter {
  const period = params.get("period");
  const date = params.get("date");
  const status = params.get("status");
  if (date !== null && period === null) throw invalid("date로 조회하려면 period가 필요합니다.");
  return {
    ...(period !== null && { period: parsePeriod(period) }),
    ...(date !== null && { date: parseDate(date) }),
    ...(status !== null && { status: parseStatus(status) }),
  };
}

export function parseChildPolicy(value: string | null): ChildPolicy {
  return value === null ? "unlink" : oneOf(value, ["unlink", "delete"] as const, "children");
}
