// 로그인 기능이 생기기 전의 항목(user_id 없음)을 지정한 사용자에게 옮긴다. 여러 번 실행해도 안전하다.
// 사용법: npm run migrate:user-id -- <GitHub username> [--dry-run]
import nextEnv from "@next/env";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const [username, ...extra] = args.filter((arg) => arg !== "--dry-run");

async function migrate() {
  if (!username || extra.length > 0 || username.startsWith("-")) {
    throw new Error("사용법: npm run migrate:user-id -- <GitHub username> [--dry-run]");
  }
  // 앱과 같은 순서로 .env 파일을 읽는다.
  nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error: console.error });
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI가 설정되지 않았습니다.");
  const dbName = process.env.MONGODB_DB || "todo_goals";
  await mongoose.connect(process.env.MONGODB_URI, { dbName, serverSelectionTimeoutMS: 10_000 });
  const { db } = mongoose.connection;

  // GitHub username은 대소문자를 구분하지 않는다.
  const users = await db
    .collection("users")
    .find({ username }, { collation: { locale: "en", strength: 2 } })
    .toArray();
  if (users.length === 0) {
    throw new Error(`${username} 사용자가 없습니다. 앱에서 GitHub로 한 번 로그인한 뒤 다시 실행하세요.`);
  }
  if (users.length > 1) {
    throw new Error(`${username} 사용자가 ${users.length}명입니다. 해당 계정으로 다시 로그인한 뒤 확인하세요.`);
  }

  const items = db.collection("items");
  const ownerless = { user_id: null }; // 필드가 없는 문서도 포함한다.
  if (dryRun) {
    const count = await items.countDocuments(ownerless);
    console.log(`[${dbName}] ${count}개 항목이 ${users[0].username}에게 옮겨집니다. 바꾼 것은 없습니다.`);
    return;
  }
  const { modifiedCount } = await items.updateMany(ownerless, { $set: { user_id: users[0]._id } });
  console.log(`[${dbName}] ${modifiedCount}개 항목을 ${users[0].username}에게 옮겼습니다.`);
}

try {
  await migrate();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
