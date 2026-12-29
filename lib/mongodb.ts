import mongoose from "mongoose";
import { ItemModel } from "@/models/Item";
import { SessionModel } from "@/models/Session";
import { UserModel } from "@/models/User";

const DEFAULT_DB = "todo_goals";

// 개발 서버가 모듈을 다시 불러와도 연결을 재사용한다.
const cache = globalThis as typeof globalThis & { __mongo?: Promise<typeof mongoose> };

export function connectDb(): Promise<typeof mongoose> {
  cache.__mongo ??= connect().catch((error) => {
    cache.__mongo = undefined; // 다음 요청에서 다시 시도한다.
    throw error;
  });
  return cache.__mongo;
}

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI가 설정되지 않았습니다. .env.example을 참고하세요.");
  // 연결 문자열에 DB 이름이 없으면 기본값 test로 저장되므로 항상 명시한다.
  const connection = await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || DEFAULT_DB,
    serverSelectionTimeoutMS: 10_000,
  });
  await Promise.all([ItemModel.init(), UserModel.init(), SessionModel.init()]);
  return connection;
}
