import { expect, test } from "@playwright/test";
import { addItem, card, column, login } from "./helpers";

test("로그인해야 볼 수 있고, 로그아웃하면 세션이 완전히 끝난다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  expect((await page.request.get("/api/items")).status()).toBe(401);

  await login(page, "octocat");
  await expect(page).toHaveURL("/");
  await expect(page.getByText("octocat", { exact: true })).toBeVisible();
  await expect(page.locator('img[src$="/avatar.svg"]')).toBeVisible();
  await addItem(page, "로그인한 일");
  const session = (await page.context().cookies()).find((cookie) => cookie.name === "session");
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.context().cookies()).some((cookie) => cookie.name === "session")).toBe(false);
  // 훔쳐 둔 쿠키를 되돌려도 서버에 세션이 없다.
  await page.context().addCookies([session!]);
  expect((await page.request.get("/api/items")).status()).toBe(401);

  await login(page, "octocat");
  await expect(card(column(page, "todo"), "로그인한 일")).toBeVisible();
});

test("다른 사용자의 할 일은 보이지 않는다", async ({ browser }) => {
  const [first, second] = [await browser.newPage(), await browser.newPage()];
  await login(first, "alice");
  await addItem(first, "앨리스의 일");
  await login(second, "bob");
  await expect(second.getByText("아직 항목이 없습니다")).toBeVisible();
  await addItem(second, "밥의 일");
  await first.reload();
  await expect(card(first, "앨리스의 일")).toBeVisible();
  await expect(card(first, "밥의 일")).toHaveCount(0);
});

test("GitHub에서 취소하면 로그인 화면에 알린다", async ({ page }) => {
  await login(page, "cancel");
  await expect(page.getByText("GitHub 로그인을 취소했습니다.")).toBeVisible();
});

test("사용 중에 세션이 끝나면 로그인 화면으로 간다", async ({ page }) => {
  await login(page);
  await expect(column(page, "todo")).toBeVisible();
  await page.context().clearCookies({ name: "session" });
  await page.getByRole("button", { name: "다음" }).click();
  await expect(page).toHaveURL("/login");
});
