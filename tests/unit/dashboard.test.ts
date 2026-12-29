import { expect, it } from "vitest";
import { buildTree, type ItemNode, summarize } from "@/lib/dashboard";
import type { Item, Period, Status } from "@/types/item";

const item = (id: string, period: Period, status: Status, parentId: string | null = null): Item => ({
  id,
  title: id,
  period,
  date: "2030-01-01",
  status,
  parentId,
  parentTitle: null,
  childCount: 0,
  descendantCount: 0,
  createdAt: "",
  updatedAt: "",
});

const items = [
  item("목표", "yearly", "todo"),
  item("계획", "weekly", "doing", "목표"),
  item("완료한 일", "daily", "done", "계획"),
  item("남은 일", "daily", "todo", "계획"),
  item("따로 계획", "weekly", "todo"),
  item("따로 할 일", "daily", "done"),
];

type Shape = [string, Shape[]];
const shape = (nodes: ItemNode[]): Shape[] => nodes.map((node) => [node.item.id, shape(node.children)]);

it("기간별 상태 개수를 센다", () => {
  expect(summarize(items)).toEqual([
    { period: "daily", counts: { todo: 1, doing: 0, done: 2 }, total: 3 },
    { period: "weekly", counts: { todo: 1, doing: 1, done: 0 }, total: 2 },
    { period: "yearly", counts: { todo: 1, doing: 0, done: 0 }, total: 1 },
  ]);
});

it("연결대로 묶고 상위가 없는 항목도 빠뜨리지 않는다", () => {
  expect(shape(buildTree(items, null))).toEqual([
    ["목표", [["계획", [["완료한 일", []], ["남은 일", []]]]]],
    ["따로 계획", []],
    ["따로 할 일", []],
  ]);
});

it("상태로 거르면 해당 항목과 그 상위만 남긴다", () => {
  expect(shape(buildTree(items, "done"))).toEqual([
    ["목표", [["계획", [["완료한 일", []]]]]],
    ["따로 할 일", []],
  ]);
});

it("상위가 목록에 없어도 항목을 보여준다", () => {
  expect(shape(buildTree([item("고아", "daily", "todo", "없음")], null))).toEqual([["고아", []]]);
});
