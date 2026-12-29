import { expect, type Locator, type Page } from "@playwright/test";

/** 가짜 GitHub으로 로그인한다. 이름을 주지 않으면 새 사용자가 된다. */
export async function login(page: Page, username?: string) {
  if (username) {
    await page.context().addCookies([{ name: "fake_github_user", value: username, url: "http://localhost" }]);
  }
  await page.goto("/");
  await page.getByRole("link", { name: "GitHub로 로그인" }).click();
}

/** 브라우저의 오늘을 고정하고, 새 사용자로 로그인해 첫 화면을 연다. */
export async function openAt(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(`${date}T12:00:00`));
  await login(page);
  await expect(column(page, "todo")).toBeVisible({ timeout: 20_000 });
}

export const column = (page: Page, status: string) => page.getByTestId(`column-${status}`);

export const card = (scope: Page | Locator, title: string) =>
  scope.getByTestId("card").filter({ hasText: title });

export const tab = (page: Page, name: string) =>
  page.getByRole("group", { name: "보기" }).getByRole("button", { name, exact: true }).click();

export async function addItem(page: Page, title: string, parent?: { label: string; title: string }) {
  await page.getByRole("button", { name: "항목 추가" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("제목").fill(title);
  if (parent) await dialog.getByLabel(parent.label).selectOption({ label: parent.title });
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(column(page, "todo"), title)).toBeVisible();
}

export async function drag(page: Page, title: string, status: string) {
  const from = await card(page, title).boundingBox();
  const to = await column(page, status).boundingBox();
  if (!from || !to) throw new Error("드래그 대상이 화면에 없습니다.");
  await page.mouse.move(from.x + 30, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 50, from.y + 30, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 8 });
  await page.mouse.up();
}
