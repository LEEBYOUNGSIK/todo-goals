import { createHash } from "node:crypto";

export interface GitHubUser {
  id: number;
  login: string;
  avatar_url: string;
}

/** 값은 환경변수로만 받는다. 주소는 테스트에서 가짜 서버로 바꿀 수 있다. */
function config() {
  const { GITHUB_CLIENT_ID: clientId, GITHUB_CLIENT_SECRET: clientSecret } = process.env;
  if (!clientId || !clientSecret) {
    throw new Error("GITHUB_CLIENT_ID와 GITHUB_CLIENT_SECRET이 필요합니다. .env.example을 참고하세요.");
  }
  return {
    clientId,
    clientSecret,
    webUrl: process.env.GITHUB_URL || "https://github.com",
    apiUrl: process.env.GITHUB_API_URL || "https://api.github.com",
  };
}

/** 공개 프로필만 읽으므로 scope를 요청하지 않는다. */
export function authorizeUrl(redirectUri: string, state: string, verifier: string): string {
  const { clientId, webUrl } = config();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  return `${webUrl}/login/oauth/authorize?${params}`;
}

async function requestJson(url: string, init: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`GitHub 응답 오류: ${response.status}`);
  return response.json();
}

/** 코드를 사용자 정보로 바꾼다. 액세스 토큰은 여기서만 쓰고 저장하지 않는다. */
export async function fetchGitHubUser(
  code: string,
  redirectUri: string,
  verifier: string,
): Promise<GitHubUser> {
  const { clientId, clientSecret, webUrl, apiUrl } = config();
  const token = await requestJson(`${webUrl}/login/oauth/access_token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  // GitHub은 잘못된 코드에도 200으로 답하고 본문에 error를 넣는다.
  if (typeof token.access_token !== "string") throw new Error(`GitHub 토큰 교환 실패: ${token.error}`);

  const { id, login, avatar_url } = await requestJson(`${apiUrl}/user`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token.access_token}`,
      "User-Agent": "todo-goals",
    },
  });
  if (typeof id !== "number" || typeof login !== "string" || typeof avatar_url !== "string") {
    throw new Error("GitHub 사용자 정보의 형식이 예상과 다릅니다.");
  }
  return { id, login, avatar_url };
}
