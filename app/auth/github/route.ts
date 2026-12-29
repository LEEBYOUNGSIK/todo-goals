import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { appUrl, cookieOptions } from "@/lib/auth";
import { authorizeUrl } from "@/lib/github";
import { OAUTH_COOKIE } from "@/lib/oauth-cookie";

export function GET(request: NextRequest) {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  let url: string;
  try {
    url = authorizeUrl(appUrl(request, "/auth/github/callback").href, state, verifier);
  } catch (error) {
    console.error(error);
    return NextResponse.redirect(appUrl(request, "/login?error=config"));
  }
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(OAUTH_COOKIE, `${state}.${verifier}`, {
    ...cookieOptions(request),
    path: "/auth/github",
    maxAge: 600,
  });
  return response;
}
