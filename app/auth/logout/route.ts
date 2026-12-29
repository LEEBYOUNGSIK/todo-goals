import { type NextRequest, NextResponse } from "next/server";
import { appUrl, cookieOptions } from "@/lib/auth";
import { deleteSession, SESSION_COOKIE } from "@/lib/session";

// 다른 사이트의 링크로 로그아웃되지 않도록 POST만 받는다.
export async function POST(request: NextRequest) {
  await deleteSession(request.cookies.get(SESSION_COOKIE)?.value);
  const response = NextResponse.redirect(appUrl(request, "/login"), 303);
  response.cookies.set(SESSION_COOKIE, "", { ...cookieOptions(request), path: "/", maxAge: 0 });
  return response;
}
