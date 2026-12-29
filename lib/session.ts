import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { connectDb } from "@/lib/mongodb";
import { SessionModel } from "@/models/Session";
import { type UserDoc, UserModel } from "@/models/User";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** 세션을 만들고 쿠키에 넣을 토큰을 돌려준다. */
export async function createSession(userId: Types.ObjectId): Promise<string> {
  await connectDb();
  const token = randomBytes(32).toString("base64url");
  await SessionModel.create({
    _id: hash(token),
    user_id: userId,
    expires_at: new Date(Date.now() + SESSION_SECONDS * 1000),
  });
  return token;
}

export async function findSessionUser(token: string | undefined): Promise<UserDoc | null> {
  if (!token) return null;
  await connectDb();
  // 만료 문서는 최대 1분쯤 늦게 지워지므로 시각도 직접 확인한다.
  const session = await SessionModel.findOne({ _id: hash(token), expires_at: { $gt: new Date() } }).lean();
  return session && UserModel.findById(session.user_id).lean();
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await connectDb();
  await SessionModel.deleteOne({ _id: hash(token) });
}
