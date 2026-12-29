import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PATCH } from "@/app/api/items/[id]/route";
import { GET, POST } from "@/app/api/items/route";
import { connectDb } from "@/lib/mongodb";
import { ItemModel } from "@/models/Item";
import { signIn, TEST_USER_ID } from "../user";

const URL_BASE = "http://test/api/items";
let cookie: string;
const request = (path: string, method = "GET", body?: unknown) =>
  new NextRequest(URL_BASE + path, {
    method,
    headers: { cookie },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const context = (id: string) => ({ params: Promise.resolve({ id }) });

const list = async (query = "") => (await GET(request(query))).json();
const post = (body: unknown) => POST(request("", "POST", body));
const patch = (id: string, body: unknown) => PATCH(request(`/${id}`, "PATCH", body), context(id));
const remove = (id: string, query = "") => DELETE(request(`/${id}${query}`, "DELETE"), context(id));
const create = async (body: object) =>
  (await post({ title: "항목", period: "daily", date: "2026-12-29", ...body })).json();

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error: { code, message: expect.any(String) } });
}

beforeEach(async () => {
  await connectDb();
  await ItemModel.deleteMany({});
  cookie = await signIn(TEST_USER_ID);
});
afterEach(() => vi.restoreAllMocks());

describe("POST", () => {
  it("201과 기본 상태 todo, 공백이 제거된 제목을 돌려준다", async () => {
    const response = await post({ title: "  책 읽기 ", period: "daily", date: "2026-12-29" });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ title: "책 읽기", status: "todo", parentId: null });
  });

  it.each([
    ["빈 제목", { title: "  " }],
    ["101자 제목", { title: "가".repeat(101) }],
    ["없는 기간", { period: "monthly" }],
    ["없는 날짜", { date: "2026-02-30" }],
    ["없는 상태", { status: "later" }],
    ["객체 parentId", { parentId: { $ne: null } }],
    ["제목 누락", { title: undefined }],
  ])("%s은 400", async (_, extra) => {
    await expectError(
      await post({ title: "a", period: "daily", date: "2026-12-29", ...extra }),
      400,
      "VALIDATION",
    );
  });

  it.each(["{", "[]", "null", "{}"])("본문 %s은 400", async (body) => {
    await expectError(await post(body), 400, "VALIDATION");
  });

  it("일일을 연간에 직접 연결하면 400", async () => {
    const year = await create({ period: "yearly" });
    await expectError(
      await post({ title: "a", period: "daily", date: "2026-12-29", parentId: year.id }),
      400,
      "VALIDATION",
    );
  });
});

describe("GET", () => {
  it("기간, 날짜, 상태를 조합해 조회한다", async () => {
    await create({ title: "A", status: "done" });
    await create({ title: "B" });
    await create({ title: "C", date: "2026-12-30" });
    await create({ title: "W", period: "weekly" });
    const titles = async (query: string) => (await list(query)).map((item: { title: string }) => item.title);
    expect(await titles("")).toHaveLength(4);
    expect(await titles("?period=daily")).toEqual(["A", "B", "C"]);
    expect(await titles("?period=daily&date=2026-12-29")).toEqual(["A", "B"]);
    expect(await titles("?period=daily&date=2026-12-29&status=done")).toEqual(["A"]);
    expect(await titles("?period=weekly&date=2027-01-02")).toEqual(["W"]);
  });

  it("주간 항목에만 progress를 포함한다", async () => {
    const week = await create({ period: "weekly" });
    await create({ parentId: week.id, status: "done" });
    await create({ parentId: week.id });
    expect((await list("?period=weekly"))[0].progress).toEqual({ done: 1, total: 2, percent: 50 });
    expect((await list("?period=daily"))[0]).not.toHaveProperty("progress");
  });

  it.each(["?period=x", "?status=x", "?period=daily&date=x", "?date=2026-12-29"])(
    "%s은 400",
    async (query) => {
      await expectError(await GET(request(query)), 400, "VALIDATION");
    },
  );

  it("DB 오류는 내부 내용을 숨긴 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(ItemModel, "find").mockImplementation(() => {
      throw new Error("secret-host");
    });
    const response = await GET(request(""));
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toContain("INTERNAL");
    expect(text).not.toContain("secret-host");
  });
});

describe("PATCH / DELETE", () => {
  it("응답에 unlinkedCount와 affectedWeeklyIds를 포함한다", async () => {
    const week = await create({ period: "weekly" });
    const day = await create({ parentId: week.id });
    const updated = await patch(day.id, { status: "done" });
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({
      item: { status: "done" },
      unlinkedCount: 0,
      affectedWeeklyIds: [week.id],
    });
    expect(await (await remove(week.id)).json()).toEqual({
      deletedCount: 1,
      unlinkedCount: 1,
      affectedWeeklyIds: [],
    });
    expect((await list())[0].parentId).toBeNull();
  });

  it("children=delete는 하위까지 지운다", async () => {
    const week = await create({ period: "weekly" });
    await create({ parentId: week.id });
    expect((await (await remove(week.id, "?children=delete")).json()).deletedCount).toBe(2);
    expect(await list()).toEqual([]);
  });

  it("대문자 ID로도 자기 자신에게 연결할 수 없다", async () => {
    const week = await create({ period: "weekly" });
    const response = await patch(week.id, { period: "daily", parentId: week.id.toUpperCase() });
    await expectError(response, 400, "VALIDATION");
  });

  it("잘못된 요청은 400, 없는 항목은 404", async () => {
    const missing = "a".repeat(24);
    await expectError(await patch("abc", { title: "x" }), 400, "VALIDATION");
    await expectError(await patch(missing, {}), 400, "VALIDATION");
    await expectError(await remove(missing, "?children=x"), 400, "VALIDATION");
    await expectError(await patch(missing, { title: "x" }), 404, "NOT_FOUND");
    await expectError(await remove(missing), 404, "NOT_FOUND");
  });
});
