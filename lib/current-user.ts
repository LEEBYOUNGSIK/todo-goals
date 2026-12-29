import { AsyncLocalStorage } from "node:async_hooks";
import type { Types } from "mongoose";

// 모델은 프로세스에서 한 번만 만들어지는데 이 모듈은 라우트 묶음마다 따로 불러올 수 있어, 저장소를 공유한다.
const shared = globalThis as typeof globalThis & { __currentUser?: AsyncLocalStorage<Types.ObjectId> };
const storage = (shared.__currentUser ??= new AsyncLocalStorage());

/** run 안에서 일어나는 모든 항목 조회와 변경을 이 사용자의 것으로 제한한다. */
export const runAsUser = <T>(userId: Types.ObjectId, run: () => Promise<T>): Promise<T> =>
  storage.run(userId, run);

/** 사용자가 정해지지 않았으면 전체 데이터를 여는 대신 실패한다. */
export function currentUserId(): Types.ObjectId {
  const userId = storage.getStore();
  if (!userId) throw new Error("로그인한 사용자 없이 항목에 접근했습니다.");
  return userId;
}
