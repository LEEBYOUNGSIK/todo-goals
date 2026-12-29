import { type Model, Schema, type Types, model, models } from "mongoose";
import { currentUserId } from "@/lib/current-user";
import { PERIODS, type Period, STATUSES, type Status, TITLE_MAX } from "@/types/item";

export interface ItemDoc {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  title: string;
  period: Period;
  date: string;
  status: Status;
  parentId: Types.ObjectId | null;
  /** 하위 연결이 생길 때마다 올려, 동시에 일어난 상위 삭제·기간 변경과 충돌시킨다. */
  linkVersion: number;
  /** 컬럼 안의 순서. 이 필드가 생기기 전 항목에는 없으며, 없으면 맨 앞에 생성순으로 나온다. */
  order?: number;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<ItemDoc>(
  {
    user_id: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true, trim: true, maxlength: TITLE_MAX },
    period: { type: String, required: true, enum: PERIODS },
    date: { type: String, required: true },
    status: { type: String, required: true, enum: STATUSES, default: "todo" },
    parentId: { type: Schema.Types.ObjectId, default: null },
    linkVersion: { type: Number, default: 0 },
    // 순서를 정리한 컬럼은 0부터 번호를 쓰므로, 현재 시각을 쓰면 항상 맨 뒤가 된다.
    order: { type: Number, default: Date.now },
  },
  { timestamps: true, collection: "items" },
);

itemSchema.index({ user_id: 1, period: 1, date: 1, status: 1 });
itemSchema.index({ parentId: 1 });

// 업무 규칙(lib/items.ts)이 사용자를 신경 쓰지 않아도 되도록, 모든 조회와 변경을 여기서 로그인한 사용자로 제한한다.
itemSchema.pre("validate", function () {
  if (this.isNew) this.user_id = currentUserId();
});
itemSchema.pre(
  [
    "find",
    "findOne",
    "findOneAndUpdate",
    "findOneAndDelete",
    "findOneAndReplace",
    "countDocuments",
    "distinct",
    "updateOne",
    "updateMany",
    "replaceOne",
    "deleteOne",
    "deleteMany",
  ],
  { query: true, document: false },
  function () {
    this.where({ user_id: currentUserId() });
  },
);
itemSchema.pre("aggregate", function () {
  this.pipeline().unshift({ $match: { user_id: currentUserId() } });
});
itemSchema.pre("bulkWrite", function (operations) {
  const user_id = currentUserId();
  for (const operation of operations) {
    // 필터가 없는 종류까지 열어 두면 제한을 빠져나갈 수 있으므로 쓰는 것만 허용한다.
    if (!("updateOne" in operation)) throw new Error("항목의 bulkWrite는 updateOne만 지원합니다.");
    operation.updateOne.filter = { ...operation.updateOne.filter, user_id };
  }
});
itemSchema.pre("insertMany", function () {
  throw new Error("항목은 create로 추가하세요.");
});

export const ItemModel: Model<ItemDoc> =
  (models.Item as Model<ItemDoc> | undefined) ?? model<ItemDoc>("Item", itemSchema);
