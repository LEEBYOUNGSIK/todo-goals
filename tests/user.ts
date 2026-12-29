import { Types } from "mongoose";
import { connectDb } from "@/lib/mongodb";
import { createSession, SESSION_COOKIE } from "@/lib/session";
import { UserModel } from "@/models/User";

export const TEST_USER_ID = new Types.ObjectId("a".repeat(24));

let nextGitHubId = 1;

/** 사용자와 세션을 만들고 요청에 넣을 쿠키를 돌려준다. */
export async function signIn(userId = new Types.ObjectId()): Promise<string> {
  await connectDb();
  if (!(await UserModel.exists({ _id: userId }))) {
    await UserModel.create({
      _id: userId,
      github_id: nextGitHubId++,
      username: `user-${userId}`,
      avatar_url: "https://example.com/avatar.png",
    });
  }
  return `${SESSION_COOKIE}=${await createSession(userId)}`;
}
