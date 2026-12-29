import { type Model, Schema, type Types, model, models } from "mongoose";

export interface UserDoc {
  _id: Types.ObjectId;
  /** username은 바뀔 수 있으므로 GitHub의 숫자 ID로 사용자를 구분한다. */
  github_id: number;
  username: string;
  avatar_url: string;
}

const userSchema = new Schema<UserDoc>(
  {
    github_id: { type: Number, required: true, unique: true },
    username: { type: String, required: true },
    avatar_url: { type: String, required: true },
  },
  { timestamps: true, collection: "users" },
);

export const UserModel: Model<UserDoc> =
  (models.User as Model<UserDoc> | undefined) ?? model<UserDoc>("User", userSchema);
