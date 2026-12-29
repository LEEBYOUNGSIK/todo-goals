import { AsyncResource } from "node:async_hooks";
import { Types } from "mongoose";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { DELETE, PATCH } from "@/app/api/items/[id]/route";
import { GET, POST } from "@/app/api/items/route";
import { runAsUser } from "@/lib/current-user";
import { connectDb } from "@/lib/mongodb";
import { ItemModel } from "@/models/Item";
import { SessionModel } from "@/models/Session";
import { signIn } from "../user";

const request = (cookie: string, path = "", method = "GET", body?: unknown) =>
  new NextRequest(`http://test/api/items${path}`, {
    method,
    headers: { cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const list = async (cookie: string) => (await GET(request(cookie))).json();
const create = async (cookie: string, body: object) =>
  (await POST(request(cookie, "", "POST", { title: "항목", period: "daily", date: "2026-12-29", ...body }))).json();
const patch = (cookie: string, id: string, body: unknown) =>
  PATCH(request(cookie, `/${id}`, "PATCH", body), context(id));
const remove = (cookie: string, id: string, query = "") =>
  DELETE(request(cookie, `/${id}${query}`, "DELETE"), context(id));

const aId = new Types.ObjectId();
let a: string;
let b: string;

beforeEach(async () => {
  await connectDb();
  await ItemModel.collection.deleteMany({});
  [a, b] = await Promise.all([signIn(aId), signIn()]);
});

describe("로그인하지 않은 요청", () => {
  it.each(["", "session=wrong"])("쿠키 '%s'는 모든 API에서 401이고 데이터를 바꾸지 않는다", async (cookie) => {
    const item = await create(a, { title: "A" });
    const body = { title: "x", period: "daily", date: "2026-12-29" };
    for (const response of [
      await GET(request(cookie)),
      await POST(request(cookie, "", "POST", body)),
      await patch(cookie, item.id, { title: "x" }),
      await remove(cookie, item.id),
    ]) {
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("UNAUTHORIZED");
    }
    expect(await list(a)).toMatchObject([{ title: "A" }]);
  });

  it("만료된 세션은 401", async () => {
    await SessionModel.updateMany({}, { expires_at: new Date(Date.now() - 1000) });
    expect((await GET(request(a))).status).toBe(401);
  });
});

describe("다른 사용자의 항목", () => {
  it("저장할 때 로그인한 사용자를 주인으로 기록하고, 요청 본문의 user_id는 무시한다", async () => {
    const { id } = await create(a, { user_id: String(new Types.ObjectId()) });
    const stored = await ItemModel.collection.findOne({ _id: new Types.ObjectId(id) });
    expect(stored?.user_id).toEqual(aId);
  });

  it("조회되지 않고 수정·삭제는 404이며 그대로 남는다", async () => {
    const item = await create(a, { title: "A의 일" });
    await create(b, { title: "B의 일" });
    expect((await list(b)).map((other: { title: string }) => other.title)).toEqual(["B의 일"]);
    expect((await patch(b, item.id, { title: "가로챔", user_id: "x" })).status).toBe(404);
    expect((await remove(b, item.id, "?children=delete")).status).toBe(404);
    expect(await list(a)).toEqual([item]);
  });

  it("상위로 연결할 수 없다", async () => {
    const week = await create(a, { period: "weekly" });
    const day = await create(b, {});
    expect((await patch(b, day.id, { parentId: week.id })).status).toBe(400);
    expect((await create(b, { parentId: week.id })).error.code).toBe("VALIDATION");
    expect((await list(a))[0].progress.total).toBe(0);
  });

  it("같은 컬럼의 순서를 바꿔도 다른 사용자의 순서는 그대로다", async () => {
    const [a1, a2] = [await create(a, { title: "a1" }), await create(a, { title: "a2" })];
    const orders = () => ItemModel.collection.find({ user_id: aId }).sort({ _id: 1 }).toArray();
    const before = (await orders()).map((doc) => doc.order);
    const [b1, b2] = [await create(b, { title: "b1" }), await create(b, { title: "b2" })];
    expect((await patch(b, b2.id, { beforeId: b1.id })).status).toBe(200);
    expect((await patch(b, b2.id, { beforeId: a1.id })).status).toBe(200);
    expect((await orders()).map((doc) => doc.order)).toEqual(before);
    expect((await list(a)).map((item: { id: string }) => item.id)).toEqual([a1.id, a2.id]);
  });
});

describe("모델의 사용자 제한", () => {
  it("bulkWrite와 집계도 다른 사용자의 항목을 건드리지 않는다", async () => {
    const { id } = await create(a, { title: "원래" });
    await runAsUser(new Types.ObjectId(), async () => {
      const filter = { _id: new Types.ObjectId(id) };
      await ItemModel.bulkWrite([{ updateOne: { filter, update: { title: "가로챔" } } }]);
      await expect(ItemModel.bulkWrite([{ deleteOne: { filter } }])).rejects.toThrow("updateOne");
      expect(await ItemModel.aggregate([{ $match: {} }])).toEqual([]);
      expect(await ItemModel.countDocuments()).toBe(0);
    });
    expect((await list(a))[0].title).toBe("원래");
  });

  it("사용자 없이 쓰면 실패한다", async () => {
    // 모듈을 불러올 때 만들어 테스트의 사용자 정보가 이어지지 않는 실행 흐름
    const run = <T>(fn: () => T) => outside.runInAsyncScope(fn);
    const message = "로그인한 사용자 없이";
    await expect(run(() => ItemModel.find().exec())).rejects.toThrow(message);
    await expect(run(() => ItemModel.deleteMany({}).exec())).rejects.toThrow(message);
    await expect(run(() => ItemModel.aggregate([{ $match: {} }]).exec())).rejects.toThrow(message);
    await expect(
      run(() => ItemModel.create({ title: "x", period: "daily", date: "2026-12-29" })),
    ).rejects.toThrow(message);
  });
});

const outside = new AsyncResource("no-user");
