import { defineConfig } from "@playwright/test";

const PORT = "3100";
const GITHUB_PORT = "3101";
const GITHUB_URL = `http://localhost:${GITHUB_PORT}`;
// 셸 환경변수가 .env보다 우선하므로 실제 GitHub 앱의 값은 쓰이지 않는다.
const credentials = { GITHUB_CLIENT_ID: "e2e-id", GITHUB_CLIENT_SECRET: "e2e-secret" };

export default defineConfig({
  testDir: "tests/e2e",
  // 테스트마다 새 사용자로 로그인하므로 DB를 공유해도 병렬로 실행할 수 있다.
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    locale: "ko-KR",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node tests/e2e/fake-github.mjs",
      url: GITHUB_URL,
      env: { PORT: GITHUB_PORT, ...credentials },
      reuseExistingServer: false,
    },
    {
      command: "node scripts/dev-local.mjs",
      url: `http://localhost:${PORT}/login`,
      env: {
        PORT,
        NEXT_DIST_DIR: ".next-e2e",
        APP_URL: "",
        GITHUB_URL,
        GITHUB_API_URL: GITHUB_URL,
        ...credentials,
      },
      // 이미 떠 있는 서버(실제 DB일 수 있음)에는 절대 테스트하지 않는다.
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
