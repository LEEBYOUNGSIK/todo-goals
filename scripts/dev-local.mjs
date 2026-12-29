// 외부 DB 없이 앱을 실행한다. 데이터는 메모리 MongoDB에만 있고 종료하면 사라진다.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const port = process.env.PORT || "3000";
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });

const next = spawn(
  process.execPath,
  [createRequire(import.meta.url).resolve("next/dist/bin/next"), "dev", "-H", "localhost", "-p", port],
  {
    stdio: "inherit",
    // 셸 환경변수가 .env보다 우선하므로 .env의 실제 DB에는 접속하지 않는다.
    env: { ...process.env, MONGODB_URI: replSet.getUri(), MONGODB_DB: "todo_goals_local" },
  },
);

next.on("exit", async (code) => {
  await replSet.stop();
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => next.kill(signal));
