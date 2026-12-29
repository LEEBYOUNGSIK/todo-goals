// E2E용 가짜 GitHub. 승인 화면 없이 바로 돌려보내고, 실제 GitHub처럼 코드·비밀값·PKCE를 확인한다.
// 브라우저에 fake_github_user 쿠키가 있으면 그 이름으로, 없으면 매번 새 사용자로 로그인한다.
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const { PORT, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
const grants = new Map();
const ids = new Map();
let count = 0;

createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const json = (body, status = 200) =>
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));

  if (url.pathname === "/login/oauth/authorize") {
    const query = Object.fromEntries(url.searchParams);
    const login = /fake_github_user=([\w-]+)/.exec(request.headers.cookie ?? "")?.[1] ?? `guest-${++count}`;
    const back = new URL(query.redirect_uri);
    back.searchParams.set("state", query.state);
    if (login === "cancel") back.searchParams.set("error", "access_denied");
    else {
      const code = `code-${grants.size}`;
      grants.set(code, { ...query, login });
      back.searchParams.set("code", code);
    }
    return response.writeHead(302, { Location: back.href }).end();
  }
  if (url.pathname === "/login/oauth/access_token" && request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    const input = JSON.parse(body);
    const grant = grants.get(input.code);
    grants.delete(input.code);
    const challenge = createHash("sha256").update(input.code_verifier).digest("base64url");
    const valid =
      grant?.code_challenge === challenge &&
      grant.redirect_uri === input.redirect_uri &&
      input.client_id === GITHUB_CLIENT_ID &&
      input.client_secret === GITHUB_CLIENT_SECRET;
    return json(valid ? { access_token: `token:${grant.login}` } : { error: "bad_verification_code" });
  }
  if (url.pathname === "/user") {
    const login = /^Bearer token:(.+)$/.exec(request.headers.authorization ?? "")?.[1];
    if (!login) return json({ message: "Bad credentials" }, 401);
    if (!ids.has(login)) ids.set(login, ids.size + 1);
    return json({ id: ids.get(login), login, avatar_url: `http://localhost:${PORT}/avatar.svg` });
  }
  if (url.pathname === "/avatar.svg") {
    return response
      .writeHead(200, { "Content-Type": "image/svg+xml" })
      .end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#888"/></svg>');
  }
  return json({ ok: url.pathname === "/" }, url.pathname === "/" ? 200 : 404);
}).listen(Number(PORT), "localhost");
