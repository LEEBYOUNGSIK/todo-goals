import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, aroundEach, inject } from "vitest";
import { runAsUser } from "@/lib/current-user";
import { TEST_USER_ID } from "./user";

// 테스트는 항상 메모리 DB만 사용한다. 파일마다 DB를 나눠 병렬 실행해도 섞이지 않는다.
process.env.MONGODB_URI = inject("mongoUri");
process.env.MONGODB_DB = `test_${randomUUID().slice(0, 8)}`;

// 항목은 항상 로그인한 사용자로 다루므로, 모든 테스트를 한 사용자로 실행한다.
aroundEach((runTest) => runAsUser(TEST_USER_ID, runTest));

afterAll(async () => {
  await mongoose.disconnect();
});
