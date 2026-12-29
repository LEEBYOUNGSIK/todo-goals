import type { NextRequest } from "next/server";
import { runAsUser } from "@/lib/current-user";
import { unauthorized } from "@/lib/errors";
import { respond } from "@/lib/http";
import { findSessionUser, SESSION_COOKIE } from "@/lib/session";

/** 로그인한 사용자만 실행하고, 그 사용자의 항목만 다루게 한다. 아니면 401. */
export function respondAsUser(
  request: NextRequest,
  run: () => Promise<unknown>,
  status?: number,
): Promise<Response> {
  return respond(async () => {
    const user = await findSessionUser(request.cookies.get(SESSION_COOKIE)?.value);
    if (!user) throw unauthorized();
    return runAsUser(user._id, run);
  }, status);
}

/** 이 앱의 바깥 주소. 프록시 뒤에 배포할 때는 APP_URL로 지정한다. */
export const appUrl = (request: NextRequest, path: string) =>
  new URL(path, process.env.APP_URL || request.nextUrl.origin);

export const cookieOptions = (request: NextRequest) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: appUrl(request, "/").protocol === "https:",
});
