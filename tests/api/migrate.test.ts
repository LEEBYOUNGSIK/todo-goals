import { execFile } from "node:child_process";
import { Types } from "mongoose";
import { beforeEach, expect, it } from "vitest";
import { listItems } from "@/lib/items";
import { connectDb } from "@/lib/mongodb";
import { ItemModel } from "@/models/Item";
import { UserModel } from "@/models/User";
import { signIn, TEST_USER_ID } from "../user";

/** 이 테스트 파일의 메모리 DB에 실제 명령을 실행한다. */
const migrate = (...args: string[]) =>
  new Promise<{ code: number; output: string }>((resolve) => {
    execFile(process.execPath, ["scripts/migrate-user-id.mjs", ...args], (error, stdout, stderr) =>
      resolve({ code: Number(error?.code ?? 0), output: stdout + stderr }),
    );
  });

const username = `user-${TEST_USER_ID}`;
const other = new Types.ObjectId();
const ownerless = () => ItemModel.collection.countDocuments({ user_id: { $exists: false } });

beforeEach(async () => {
  await connectDb();
  await Promise.all([ItemModel.collection.deleteMany({}), UserModel.deleteMany({})]);
  await signIn(TEST_USER_ID);
  const now = new Date();
  const old = { period: "daily", date: "2026-12-29", status: "todo", createdAt: now, updatedAt: now };
  await ItemModel.collection.insertMany([
    { ...old, title: "옛 할 일 1" },
    { ...old, title: "옛 할 일 2" },
    { ...old, title: "남의 할 일", user_id: other },
  ]);
});

it("주인 없는 항목만 지정한 사용자에게 옮기고, 다시 실행하면 바꾸지 않는다", async () => {
  expect(await listItems({})).toEqual([]);
  expect(await migrate(username.toUpperCase())).toMatchObject({
    code: 0,
    output: expect.stringContaining("2개 항목을"),
  });
  expect((await listItems({})).map((item) => item.title)).toEqual(["옛 할 일 1", "옛 할 일 2"]);
  expect(await ItemModel.collection.countDocuments({ user_id: other })).toBe(1);
  expect((await migrate(username)).output).toContain("0개 항목을");
});

it("--dry-run은 건수만 보여준다", async () => {
  expect((await migrate(username, "--dry-run")).output).toContain("2개 항목이");
  expect(await ownerless()).toBe(2);
});

it.each([[["nobody"]], [[]], [["--dryrun", username]]])("%j이면 바꾸지 않고 실패한다", async (args) => {
  expect((await migrate(...args)).code).toBe(1);
  expect(await ownerless()).toBe(2);
});
