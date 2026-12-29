import { type Model, Schema, type Types, model, models } from "mongoose";

export interface SessionDoc {
  /** 쿠키 토큰의 SHA-256. DB가 유출돼도 세션을 도용할 수 없게 원문은 저장하지 않는다. */
  _id: string;
  user_id: Types.ObjectId;
  expires_at: Date;
}

const sessionSchema = new Schema<SessionDoc>(
  {
    _id: { type: String, required: true },
    user_id: { type: Schema.Types.ObjectId, required: true },
    // 만료된 세션은 MongoDB가 지운다.
    expires_at: { type: Date, required: true, expires: 0 },
  },
  { collection: "sessions" },
);

export const SessionModel: Model<SessionDoc> =
  (models.Session as Model<SessionDoc> | undefined) ?? model<SessionDoc>("Session", sessionSchema);
