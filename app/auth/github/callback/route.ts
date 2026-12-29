import { type NextRequest, NextResponse } from "next/server";
import { appUrl, cookieOptions } from "@/lib/auth";
import { fetchGitHubUser } from "@/lib/github";
import { connectDb } from "@/lib/mongodb";
import { OAUTH_COOKIE } from "@/lib/oauth-cookie";
import { createSession, deleteSession, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/session";
import { UserModel } from "@/models/User";

export async function GET(request: NextRequest) {
  const finish = (path: string) => {
    const response = NextResponse.redirect(appUrl(request, path));
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(OAUTH_COOKIE, "", { ...cookieOptions(request), path: "/auth/github", maxAge: 0 });
    return response;
  };

  const params = request.nextUrl.searchParams;
  const [state, verifier] = request.cookies.get(OAUTH_COOKIE)?.value.split(".") ?? [];
  if (!state || !verifier || params.get("state") !== state) return finish("/login?error=state");
  const code = params.get("code");
  if (!code) return finish("/login?error=denied");

  try {
    const profile = await fetchGitHubUser(code, appUrl(request, "/auth/github/callback").href, verifier);
    await connectDb();
    const user = await UserModel.findOneAndUpdate(
      { github_id: profile.id },
      { username: profile.login, avatar_url: profile.avatar_url },
      { upsert: true, returnDocument: "after", runValidators: true },
    ).lean();
    const token = await createSession(user._id);
    // 다시 로그인하면 이 브라우저의 이전 세션은 남기지 않는다.
    await deleteSession(request.cookies.get(SESSION_COOKIE)?.value);
    const response = finish("/");
    response.cookies.set(SESSION_COOKIE, token, {
      ...cookieOptions(request),
      path: "/",
      maxAge: SESSION_SECONDS,
    });
    return response;
  } catch (error) {
    console.error(error);
    return finish("/login?error=github");
  }
}
