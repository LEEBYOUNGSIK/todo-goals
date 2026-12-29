import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as list } from "@/app/api/items/route";
import { GET as callback } from "@/app/auth/github/callback/route";
import { GET as start } from "@/app/auth/github/route";
import { POST as logout } from "@/app/auth/logout/route";
import { connectDb } from "@/lib/mongodb";
import { SessionModel } from "@/models/Session";
import { UserModel } from "@/models/User";
import { signIn } from "../user";

const ORIGIN = "http://localhost:3000";
const request = (path: string, cookie = "", method = "GET") =>
  new NextRequest(ORIGIN + path, { method, headers: { cookie } });
const location = (response: Response) => new URL(response.headers.get("location") ?? "");

let profile = { id: 7, login: "octocat", avatar_url: "https://example.com/1.png" };
const github = vi.fn<typeof fetch>();

beforeEach(async () => {
  vi.stubEnv("GITHUB_CLIENT_ID", "test-id");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "test-secret");
  vi.stubEnv("GITHUB_URL", "");
  vi.stubEnv("GITHUB_API_URL", "");
  vi.stubEnv("APP_URL", "");
  vi.stubGlobal("fetch", github);
  github.mockReset().mockImplementation(async (url) =>
    Response.json(String(url).endsWith("/user") ? profile : { access_token: "gho_test" }),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  await connectDb();
  await Promise.all([UserModel.deleteMany({}), SessionModel.deleteMany({})]);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function begin() {
  const response = await start(request("/auth/github"));
  const cookie = `github_oauth=${response.cookies.get("github_oauth")?.value}`;
  return { response, cookie, url: location(response) };
}
async function login(sessionCookie = "") {
  const { cookie, url } = await begin();
  const state = url.searchParams.get("state");
  return callback(request(`/auth/github/callback?code=abc&state=${state}`, `${cookie}; ${sessionCookie}`));
}
async function expectRejected(response: Response, error: string) {
  expect(location(response).href).toBe(`${ORIGIN}/login?error=${error}`);
  expect(response.headers.get("set-cookie")).not.toContain("session=");
  expect(await SessionModel.countDocuments()).toBe(0);
}

describe("GET /auth/github", () => {
  it("state와 PKCE를 담아 GitHub으로 보낸다", async () => {
    const { response, cookie, url } = await begin();
    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    const [state, verifier] = cookie.replace("github_oauth=", "").split(".");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "test-id",
      redirect_uri: `${ORIGIN}/auth/github/callback`,
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(url.href).not.toContain("test-secret");
  });

  it("https로 배포하면 APP_URL을 쓰고 Secure 쿠키를 만든다", async () => {
    vi.stubEnv("APP_URL", "https://todo.example.com");
    const { response, url } = await begin();
    expect(url.searchParams.get("redirect_uri")).toBe("https://todo.example.com/auth/github/callback");
    expect(response.headers.get("set-cookie")).toMatch(/Secure/);
  });

  it("설정이 없으면 로그인 화면에 알린다", async () => {
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    expect((await begin()).url.search).toBe("?error=config");
  });
});

describe("GET /auth/github/callback", () => {
  it("username과 avatar_url을 저장하고 세션을 만든다", async () => {
    const response = await login();
    expect(location(response).href).toBe(`${ORIGIN}/`);
    expect(await UserModel.find().lean()).toMatchObject([
      { github_id: 7, username: "octocat", avatar_url: "https://example.com/1.png" },
    ]);
    const token = response.cookies.get("session")?.value;
    expect(response.cookies.get("session")).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    const sessions = await SessionModel.find().lean();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]._id).not.toBe(token); // 토큰 원문은 저장하지 않는다.
    expect((await list(request("/api/items", `session=${token}`))).status).toBe(200);

    const [, init] = github.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toMatchObject({
      client_secret: "test-secret",
      code: "abc",
      code_verifier: expect.any(String),
    });
  });

  it("다시 로그인하면 같은 사용자의 정보를 갱신하고 이전 세션을 지운다", async () => {
    const first = (await login()).cookies.get("session")?.value;
    profile = { ...profile, login: "renamed", avatar_url: "https://example.com/2.png" };
    await login(`session=${first}`);
    expect(await UserModel.find().lean()).toMatchObject([
      { username: "renamed", avatar_url: "https://example.com/2.png" },
    ]);
    expect(await SessionModel.countDocuments()).toBe(1);
    expect((await list(request("/api/items", `session=${first}`))).status).toBe(401);
  });

  it("state가 다르거나 쿠키가 없으면 GitHub에 묻지 않고 거부한다", async () => {
    const { cookie, url } = await begin();
    const state = url.searchParams.get("state");
    await expectRejected(await callback(request("/auth/github/callback?code=abc&state=x", cookie)), "state");
    await expectRejected(await callback(request("/auth/github/callback?code=abc", cookie)), "state");
    await expectRejected(await callback(request(`/auth/github/callback?code=abc&state=${state}`)), "state");
    expect(github).not.toHaveBeenCalled();
  });

  it("사용자가 취소하면 세션을 만들지 않는다", async () => {
    const { cookie, url } = await begin();
    const path = `/auth/github/callback?error=access_denied&state=${url.searchParams.get("state")}`;
    await expectRejected(await callback(request(path, cookie)), "denied");
  });

  it.each([
    ["잘못된 코드", async () => Response.json({ error: "bad_verification_code" })],
    ["GitHub 장애", async () => new Response("", { status: 503 })],
    ["연결 실패", async () => Promise.reject(new TypeError("fetch failed"))],
  ])("%s이면 세션을 만들지 않는다", async (_, reply) => {
    github.mockImplementation(reply);
    await expectRejected(await login(), "github");
    expect(await UserModel.countDocuments()).toBe(0);
  });
});

describe("POST /auth/logout", () => {
  it("세션 문서와 쿠키를 지우고, 이전 쿠키로는 접근할 수 없다", async () => {
    const [mine, other] = [await signIn(), await signIn()];
    const response = await logout(request("/auth/logout", mine, "POST"));
    expect(response.status).toBe(303);
    expect(location(response).pathname).toBe("/login");
    expect(response.headers.get("set-cookie")).toMatch(/session=;.*Max-Age=0/i);
    expect(await SessionModel.countDocuments()).toBe(1);
    expect((await list(request("/api/items", mine))).status).toBe(401);
    expect((await list(request("/api/items", other))).status).toBe(200);
  });
});
