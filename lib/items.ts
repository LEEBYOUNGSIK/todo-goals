import mongoose, { type ClientSession, type Types } from "mongoose";
import { normalizeDate } from "@/lib/dates";
import { invalid, notFound } from "@/lib/errors";
import { connectDb } from "@/lib/mongodb";
import { calcProgress } from "@/lib/progress";
import type { ListFilter } from "@/lib/validation";
import { type ItemDoc, ItemModel } from "@/models/Item";
import {
  type ChildPolicy,
  type DeleteResult,
  type Item,
  type ItemInput,
  type ItemPatch,
  PARENT_PERIOD,
  type Period,
  type UpdateResult,
} from "@/types/item";

async function inTransaction<T>(run: (session: ClientSession) => Promise<T>): Promise<T> {
  await connectDb();
  return mongoose.connection.withSession((session) => session.withTransaction(() => run(session)));
}

interface ChildStats {
  _id: Types.ObjectId;
  total: number;
  done: number;
  ids: Types.ObjectId[];
}

function childStats(parentIds: Types.ObjectId[]): Promise<ChildStats[]> {
  return ItemModel.aggregate<ChildStats>([
    { $match: { parentId: { $in: parentIds } } },
    {
      $group: {
        _id: "$parentId",
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
        ids: { $push: "$_id" },
      },
    },
  ]);
}

/** 상위 제목, 하위 개수, 주간 진행률을 붙인다. 진행률은 저장하지 않고 항상 여기서 집계한다. */
async function present(docs: ItemDoc[]): Promise<Item[]> {
  const parentIds = docs.flatMap((doc) => doc.parentId ?? []);
  const withChildren = docs.filter((doc) => doc.period !== "daily").map((doc) => doc._id);
  const [parents, children] = await Promise.all([
    ItemModel.find({ _id: { $in: parentIds } }, { title: 1 }).lean(),
    childStats(withChildren),
  ]);
  const grandchildren = await childStats(children.flatMap((child) => child.ids));

  const titles = new Map(parents.map((parent) => [String(parent._id), parent.title]));
  const stats = new Map([...children, ...grandchildren].map((stat) => [String(stat._id), stat]));

  return docs.map((doc) => {
    const id = String(doc._id);
    const own = stats.get(id);
    const total = own?.total ?? 0;
    const below = (own?.ids ?? []).reduce((sum, child) => sum + (stats.get(String(child))?.total ?? 0), 0);
    return {
      id,
      title: doc.title,
      period: doc.period,
      date: doc.date,
      status: doc.status,
      parentId: doc.parentId ? String(doc.parentId) : null,
      parentTitle: doc.parentId ? (titles.get(String(doc.parentId)) ?? null) : null,
      childCount: total,
      descendantCount: total + below,
      ...(doc.period === "weekly" && { progress: calcProgress(own?.done ?? 0, total) }),
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  });
}

/**
 * 연결할 수 있는 상위인지 확인한다. 상위 문서에 쓰기를 남기므로, 같은 순간에
 * 상위가 삭제되거나 기간이 바뀌면 트랜잭션이 충돌해 재시도되고 끊긴 참조가 남지 않는다.
 */
async function claimParent(period: Period, parentId: string, session: ClientSession) {
  const parentPeriod = PARENT_PERIOD[period];
  if (!parentPeriod) throw invalid("1년 목표에는 상위 항목을 연결할 수 없습니다.");
  const { matchedCount } = await ItemModel.updateOne(
    { _id: parentId, period: parentPeriod },
    { $inc: { linkVersion: 1 } },
    { session, timestamps: false },
  );
  if (matchedCount === 0) {
    throw invalid(
      period === "daily"
        ? "일일 할 일은 존재하는 주간계획에만 연결할 수 있습니다."
        : "주간계획은 존재하는 1년 목표에만 연결할 수 있습니다.",
    );
  }
}

const SORT = { date: 1, order: 1, createdAt: 1, _id: 1 } as const;

/** 항목이 놓인 컬럼을 0부터 다시 번호 매긴다. 기준 항목이 그새 컬럼을 떠났으면 맨 뒤에 놓는다. */
async function reorderColumn(doc: ItemDoc, beforeId: string | null, session: ClientSession) {
  const { _id, period, date, status } = doc;
  const siblings = await ItemModel.find({ _id: { $ne: _id }, period, date, status }, { _id: 1 })
    .sort(SORT)
    .session(session)
    .lean();
  const ids = siblings.map((sibling) => sibling._id);
  const index = ids.findIndex((id) => String(id) === beforeId);
  ids.splice(index === -1 ? ids.length : index, 0, _id);
  await ItemModel.bulkWrite(
    ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { order }, timestamps: false } })),
    { session },
  );
}

export async function listItems(filter: ListFilter): Promise<Item[]> {
  await connectDb();
  const query = { ...filter };
  if (query.period && query.date) query.date = normalizeDate(query.period, query.date);
  return present(await ItemModel.find(query).sort(SORT).lean());
}

export async function createItem(input: ItemInput): Promise<Item> {
  const doc = await inTransaction(async (session) => {
    if (input.parentId) await claimParent(input.period, input.parentId, session);
    const [created] = await ItemModel.create([{ ...input, date: normalizeDate(input.period, input.date) }], {
      session,
    });
    return created.toObject();
  });
  return (await present([doc]))[0];
}

export async function updateItem(id: string, { beforeId, ...patch }: ItemPatch): Promise<UpdateResult> {
  if (beforeId === id.toLowerCase()) throw invalid("자기 자신 앞에 놓을 수 없습니다.");
  const { doc, ...meta } = await inTransaction(async (session) => {
    const before = await ItemModel.findById(id).session(session).lean();
    if (!before) throw notFound();

    const period = patch.period ?? before.period;
    const periodChanged = period !== before.period;
    const oldParentId = before.parentId ? String(before.parentId) : null;
    // 기간이 바뀌면 기존 상위는 항상 맞지 않는 기간이 된다.
    const parentId = patch.parentId !== undefined ? patch.parentId : periodChanged ? null : oldParentId;

    // 기간을 바꾸는 중에는 아직 이전 기간으로 저장돼 있어 자기 자신이 상위로 통과될 수 있다.
    if (parentId === String(before._id)) throw invalid("자기 자신에게 연결할 수 없습니다.");
    if (parentId && (periodChanged || parentId !== oldParentId)) {
      await claimParent(period, parentId, session);
    }

    let unlinkedCount = 0;
    if (periodChanged) {
      const children = await ItemModel.updateMany({ parentId: id }, { parentId: null }, { session });
      unlinkedCount = children.modifiedCount + (oldParentId ? 1 : 0);
    }

    const date = normalizeDate(period, patch.date ?? before.date);
    const columnChanged =
      periodChanged || date !== before.date || (patch.status ?? before.status) !== before.status;
    const after = await ItemModel.findByIdAndUpdate(
      id,
      { ...patch, period, parentId, date, ...(columnChanged && { order: Date.now() }) },
      { session, returnDocument: "after", runValidators: true },
    ).lean();
    if (!after) throw notFound();
    if (beforeId !== undefined) await reorderColumn(after, beforeId, session);

    const affected = new Set<string>();
    if (periodChanged || parentId !== oldParentId || after.status !== before.status) {
      if (before.period === "daily" && oldParentId) affected.add(oldParentId);
      if (period === "daily" && parentId) affected.add(parentId);
    }
    return { doc: after, unlinkedCount, affectedWeeklyIds: [...affected] };
  });
  return { item: (await present([doc]))[0], ...meta };
}

export function deleteItem(id: string, policy: ChildPolicy): Promise<DeleteResult> {
  return inTransaction(async (session) => {
    const target = await ItemModel.findByIdAndDelete(id, { session }).lean();
    if (!target) throw notFound();

    let deletedCount = 1;
    let unlinkedCount = 0;
    if (policy === "unlink") {
      const result = await ItemModel.updateMany({ parentId: id }, { parentId: null }, { session });
      unlinkedCount = result.modifiedCount;
    } else {
      // 최대 깊이는 연간 -> 주간 -> 일일
      let parents = [target._id];
      while (parents.length > 0) {
        const children = await ItemModel.find({ parentId: { $in: parents } }, { _id: 1 })
          .session(session)
          .lean();
        parents = children.map((child) => child._id);
        const result = await ItemModel.deleteMany({ _id: { $in: parents } }, { session });
        deletedCount += result.deletedCount;
      }
    }

    const affectedWeeklyIds = target.period === "daily" && target.parentId ? [String(target.parentId)] : [];
    return { deletedCount, unlinkedCount, affectedWeeklyIds };
  });
}
