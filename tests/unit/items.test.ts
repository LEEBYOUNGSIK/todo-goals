import { beforeEach, describe, expect, it } from "vitest";
import { createItem, deleteItem, listItems, updateItem } from "@/lib/items";
import { connectDb } from "@/lib/mongodb";
import { ItemModel } from "@/models/Item";
import type { Item, ItemInput, Period } from "@/types/item";

const DATE = "2026-12-29";

const add = (period: Period, parent?: Item, extra: Partial<ItemInput> = {}) =>
  createItem({ title: period, period, date: DATE, status: "todo", parentId: parent?.id ?? null, ...extra });

const find = async (id: string) => (await listItems({})).find((item) => item.id === id);

async function expectNoDangling() {
  const items = await listItems({});
  const ids = new Set(items.map((item) => item.id));
  expect(items.filter((item) => item.parentId && !ids.has(item.parentId))).toEqual([]);
}

beforeEach(async () => {
  await connectDb();
  await ItemModel.deleteMany({});
});

describe("연결 규칙", () => {
  it("일일->주간->연간 연결을 허용하고 날짜를 맞춘다", async () => {
    const year = await add("yearly");
    const week = await add("weekly", year);
    const day = await add("daily", week);
    expect([year.date, week.date, day.date]).toEqual(["2026-01-01", "2026-12-28", DATE]);
    expect(day.parentTitle).toBe("weekly");
    expect(await find(year.id)).toMatchObject({ childCount: 1, descendantCount: 2 });
  });

  it("맞지 않는 연결을 거부하고 아무것도 저장하지 않는다", async () => {
    const year = await add("yearly");
    const day = await add("daily");
    const bad = { status: 400, code: "VALIDATION" };
    await expect(add("daily", year)).rejects.toMatchObject(bad);
    await expect(add("daily", day)).rejects.toMatchObject(bad);
    await expect(add("weekly", day)).rejects.toMatchObject(bad);
    await expect(add("yearly", year)).rejects.toMatchObject(bad);
    await expect(updateItem(day.id, { parentId: year.id })).rejects.toMatchObject(bad);
    await expect(add("daily", undefined, { parentId: "f".repeat(24) })).rejects.toMatchObject(bad);
    expect(await listItems({})).toHaveLength(2);
  });
});

describe("진행률", () => {
  it("생성, 상태 변경, 계획 변경, 삭제에 따라 다시 계산된다", async () => {
    const a = await add("weekly");
    const b = await add("weekly");
    expect(a.progress).toEqual({ done: 0, total: 0, percent: 0 });

    const [one, two] = [await add("daily", a), await add("daily", a), await add("daily", a)];
    expect((await updateItem(one.id, { status: "done" })).affectedWeeklyIds).toEqual([a.id]);
    expect((await find(a.id))?.progress).toEqual({ done: 1, total: 3, percent: 33 });

    const moved = await updateItem(one.id, { parentId: b.id });
    expect(moved.affectedWeeklyIds.sort()).toEqual([a.id, b.id].sort());
    expect(moved.unlinkedCount).toBe(0);
    expect((await find(a.id))?.progress?.percent).toBe(0);
    expect((await find(b.id))?.progress?.percent).toBe(100);

    expect((await deleteItem(two.id, "unlink")).affectedWeeklyIds).toEqual([a.id]);
    expect((await find(a.id))?.progress?.total).toBe(1);
  });

  it("제목만 바꾸면 영향받는 주간계획이 없다", async () => {
    const day = await add("daily", await add("weekly"));
    expect(await updateItem(day.id, { title: "새 제목" })).toMatchObject({
      unlinkedCount: 0,
      affectedWeeklyIds: [],
      item: { title: "새 제목", parentId: day.parentId },
    });
  });
});

describe("기간 변경", () => {
  it("주간을 일일로 바꾸면 상위와 하위 연결을 모두 해제한다", async () => {
    const week = await add("weekly", await add("yearly"));
    const days = [await add("daily", week), await add("daily", week)];
    const result = await updateItem(week.id, { period: "daily" });
    expect(result).toMatchObject({ unlinkedCount: 3, affectedWeeklyIds: [], item: { parentId: null } });
    for (const day of days) expect((await find(day.id))?.parentId).toBeNull();
  });

  it("일일을 주간으로 바꾸면 날짜를 맞추고 이전 계획을 알린다", async () => {
    const week = await add("weekly");
    const day = await add("daily", week);
    expect(await updateItem(day.id, { period: "weekly" })).toMatchObject({
      unlinkedCount: 1,
      affectedWeeklyIds: [week.id],
      item: { date: "2026-12-28", parentId: null },
    });
  });

  it("새 상위가 잘못되면 하위 연결 해제까지 되돌린다", async () => {
    const year = await add("yearly");
    const week = await add("weekly", year);
    const day = await add("daily", week);
    await expect(updateItem(week.id, { period: "daily", parentId: year.id })).rejects.toMatchObject({
      status: 400,
    });
    expect((await find(day.id))?.parentId).toBe(week.id);
    expect((await find(week.id))?.period).toBe("weekly");
  });
});

describe("자기 자신 연결", () => {
  it.each([
    ["weekly", "daily"],
    ["yearly", "weekly"],
  ] as const)("%s를 %s로 바꾸며 자신을 상위로 지정하면 거부한다", async (from, to) => {
    const item = await add(from);
    await expect(updateItem(item.id, { period: to, parentId: item.id })).rejects.toMatchObject({
      status: 400,
    });
    expect(await find(item.id)).toMatchObject({ period: from, parentId: null });
  });
});

describe("삭제 정책", () => {
  it("unlink는 하위를 남기고 연결만 해제한다", async () => {
    const week = await add("weekly", await add("yearly"));
    const day = await add("daily", week);
    expect(await deleteItem(week.id, "unlink")).toEqual({
      deletedCount: 1,
      unlinkedCount: 1,
      affectedWeeklyIds: [],
    });
    expect((await find(day.id))?.parentId).toBeNull();
    await expectNoDangling();
  });

  it("delete는 하위의 하위까지 지운다", async () => {
    const year = await add("yearly");
    const week = await add("weekly", year);
    await add("daily", week);
    const other = await add("daily");
    expect(await deleteItem(year.id, "delete")).toEqual({
      deletedCount: 3,
      unlinkedCount: 0,
      affectedWeeklyIds: [],
    });
    expect((await listItems({})).map((item) => item.id)).toEqual([other.id]);
  });

  it.each(["unlink", "delete"] as const)(
    "상위 삭제(%s)와 하위 생성이 겹쳐도 끊긴 참조가 없다",
    async (policy) => {
      for (let round = 0; round < 5; round++) {
        const week = await add("weekly");
        await Promise.allSettled([add("daily", week), deleteItem(week.id, policy), add("daily", week)]);
        expect(await find(week.id)).toBeUndefined();
        await expectNoDangling();
      }
    },
  );
});

it("없는 항목은 NOT_FOUND", async () => {
  const id = "a".repeat(24);
  await expect(updateItem(id, { title: "x" })).rejects.toMatchObject({ status: 404 });
  await expect(deleteItem(id, "unlink")).rejects.toMatchObject({ status: 404 });
});

describe("컬럼 안의 순서", () => {
  const titles = async (status: ItemInput["status"] = "todo") =>
    (await listItems({ period: "daily", date: DATE, status })).map((item) => item.title);
  const seed = async () => {
    const items: Item[] = [];
    for (const title of ["A", "B", "C"]) items.push(await add("daily", undefined, { title }));
    return items;
  };

  it("지정한 항목 앞이나 맨 뒤로 옮기고, 새 항목은 맨 뒤에 온다", async () => {
    const [a, , c] = await seed();
    expect((await updateItem(c.id, { beforeId: a.id })).affectedWeeklyIds).toEqual([]);
    expect(await titles()).toEqual(["C", "A", "B"]);
    await updateItem(c.id, { beforeId: null });
    expect(await titles()).toEqual(["A", "B", "C"]);
    await add("daily", undefined, { title: "D" });
    expect(await titles()).toEqual(["A", "B", "C", "D"]);
  });

  it("다른 컬럼의 원하는 자리로 옮기고, 자리를 정하지 않으면 맨 뒤로 간다", async () => {
    const [a, b, c] = await seed();
    await updateItem(a.id, { status: "done" });
    await updateItem(b.id, { status: "done", beforeId: a.id });
    await updateItem(c.id, { status: "done" });
    expect(await titles("done")).toEqual(["B", "A", "C"]);
  });

  it("제목 수정은 순서를 바꾸지 않고, 순서 변경은 이웃의 수정 시각을 바꾸지 않는다", async () => {
    const [a, b, c] = await seed();
    await updateItem(c.id, { beforeId: a.id });
    expect((await find(b.id))?.updatedAt).toBe(b.updatedAt);
    await updateItem(c.id, { title: "C2", status: "todo", date: DATE });
    expect(await titles()).toEqual(["C2", "A", "B"]);
  });

  it("order가 없는 기존 항목은 생성순으로 나오고 옮길 수 있다", async () => {
    const [a, , c] = await seed();
    await ItemModel.updateMany({}, { $unset: { order: 1 } });
    expect(await titles()).toEqual(["A", "B", "C"]);
    await updateItem(c.id, { beforeId: a.id });
    expect(await titles()).toEqual(["C", "A", "B"]);
  });

  it("자기 자신 앞에는 놓을 수 없다", async () => {
    const [a] = await seed();
    await expect(updateItem(a.id, { beforeId: a.id })).rejects.toMatchObject({ status: 400 });
  });
});
