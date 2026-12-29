import { expect, test } from "@playwright/test";
import { addItem, card, column, drag, openAt, tab } from "./helpers";

test("목표 -> 주간계획 -> 할 일 -> 드래그 -> 진행률 -> 새로고침 -> 삭제", async ({ page }) => {
  await openAt(page, "2030-01-09");
  await expect(page.getByText("아직 항목이 없습니다")).toBeVisible();

  await tab(page, "1년 목표");
  await addItem(page, "책 24권 읽기");
  await tab(page, "주간");
  await addItem(page, "1권 끝내기", { label: "연결할 1년 목표", title: "책 24권 읽기" });
  await tab(page, "일일");
  const link = { label: "연결할 주간계획", title: "1권 끝내기" };
  for (const title of ["1장", "2장", "3장"]) await addItem(page, title, link);

  const plan = page.getByTestId("plan").filter({ hasText: "1권 끝내기" });
  await expect(plan).toContainText("0%");
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));
  await drag(page, "1장", "done");
  await expect(card(column(page, "done"), "1장")).toBeVisible();
  await expect(plan).toContainText("1/3");
  await expect(plan).toContainText("33%");
  expect(await page.evaluate(() => "notReloaded" in window)).toBe(true);

  await page.reload();
  await expect(card(column(page, "done"), "1장")).toBeVisible();
  await expect(plan).toContainText("33%");

  // 하위까지 삭제
  await tab(page, "1년 목표");
  await page.getByRole("button", { name: "책 24권 읽기 삭제" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("바로 아래 연결된 항목이 1개");
  await expect(dialog).toContainText("모두 4개");
  await dialog.getByRole("button", { name: "하위까지 삭제" }).click();
  await expect(page.getByRole("status").filter({ hasText: "5개 항목을 삭제했습니다." })).toBeVisible();
  await tab(page, "일일");
  await expect(page.getByText("아직 항목이 없습니다")).toBeVisible();
});

test("저장에 실패하면 카드가 원래 컬럼으로 돌아간다", async ({ page }) => {
  await openAt(page, "2030-02-06");
  await addItem(page, "실패할 이동");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/items/*", async (route) => {
    await held;
    await route.fulfill({ status: 500, json: { error: { code: "INTERNAL", message: "서버 오류" } } });
  });
  await drag(page, "실패할 이동", "doing");
  await expect(card(column(page, "doing"), "실패할 이동")).toBeVisible(); // 먼저 반영
  release();
  await expect(card(column(page, "todo"), "실패할 이동")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "이동을 저장하지 못했습니다" })).toBeVisible();
});

test("여러 카드를 연달아 옮겨도 모두 저장된다", async ({ page }) => {
  await openAt(page, "2030-03-06");
  await addItem(page, "느린 이동");
  await addItem(page, "빠른 이동");
  let first = true;
  await page.route("**/api/items/*", async (route) => {
    if (first) {
      first = false;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    await route.continue();
  });
  await drag(page, "느린 이동", "done");
  await drag(page, "빠른 이동", "doing");
  await expect(page.getByRole("button", { name: "느린 이동 옮기기" })).toBeEnabled({ timeout: 5000 });
  await page.reload();
  await expect(card(column(page, "done"), "느린 이동")).toBeVisible();
  await expect(card(column(page, "doing"), "빠른 이동")).toBeVisible();
});
