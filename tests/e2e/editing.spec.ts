import { expect, test } from "@playwright/test";
import { addItem, card, column, openAt, tab } from "./helpers";

for (const [name, date] of [
  ["일일", "2031-01-08"],
  ["주간", "2031-02-05"],
  ["1년 목표", "2032-03-03"],
]) {
  test(`${name} 항목을 생성, 수정, 삭제한다`, async ({ page }) => {
    await openAt(page, date);
    await tab(page, name);
    await addItem(page, `${name} 원래 제목`);
    await page.getByRole("button", { name: `${name} 원래 제목 수정` }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("제목").fill(`${name} 새 제목`);
    await dialog.getByLabel("상태").selectOption("doing");
    await dialog.getByRole("button", { name: "저장" }).click();
    await expect(card(column(page, "doing"), `${name} 새 제목`)).toBeVisible();

    await page.reload();
    await tab(page, name);
    await page.getByRole("button", { name: `${name} 새 제목 삭제` }).click();
    await dialog.getByRole("button", { name: "삭제", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "1개 항목을 삭제했습니다." })).toBeVisible();
    await expect(card(page, `${name} 새 제목`)).toHaveCount(0);
  });
}

test("기간 변경 전 알림, 연결 가능한 상위만 표시, 연결만 해제", async ({ page }) => {
  await openAt(page, "2033-01-05");
  await tab(page, "1년 목표");
  await addItem(page, "후보 목표");
  await tab(page, "주간");
  await addItem(page, "후보 계획", { label: "연결할 1년 목표", title: "후보 목표" });
  await tab(page, "일일");
  await addItem(page, "딸린 할 일", { label: "연결할 주간계획", title: "후보 계획" });

  await tab(page, "주간");
  await page.getByRole("button", { name: "후보 계획 수정" }).click();
  const dialog = page.getByRole("dialog");
  const goals = dialog.getByLabel("연결할 1년 목표");
  await expect(goals.getByRole("option", { name: /후보 목표/ })).toHaveCount(1);
  await expect(goals.getByRole("option", { name: /후보 계획|딸린 할 일/ })).toHaveCount(0);
  await dialog.getByLabel("기간").selectOption("daily");
  await expect(dialog.getByText("기존 연결 2개가 해제됩니다")).toBeVisible();
  // 수정 중인 항목 자신은 상위 후보에 나오지 않는다.
  const plans = dialog.getByLabel("연결할 주간계획");
  await expect(plans.getByRole("option", { name: "연결 안 함" })).toHaveCount(1);
  await expect(plans.getByRole("option", { name: /후보 계획/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "취소" }).click();

  await page.getByRole("button", { name: "후보 계획 삭제" }).click();
  await dialog.getByRole("button", { name: "연결만 해제" }).click();
  await expect(page.getByRole("status").filter({ hasText: "연결 1개를 해제했습니다." })).toBeVisible();
  await tab(page, "일일");
  await expect(card(page, "딸린 할 일")).toBeVisible();
  await expect(card(page, "딸린 할 일")).not.toContainText("후보 계획");
});

test("상태 필터, 로딩, 조회 오류와 재시도", async ({ page }) => {
  await openAt(page, "2034-01-04");
  await addItem(page, "필터 대상");
  await page.locator("main").getByLabel("상태", { exact: true }).selectOption("done");
  await expect(page.getByText("이 상태의 항목이 없습니다.")).toBeVisible();
  await expect(column(page, "todo")).toHaveCount(0);
  await page.locator("main").getByLabel("상태", { exact: true }).selectOption("todo");
  await expect(card(page, "필터 대상")).toBeVisible();

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/items?*", async (route) => {
    await held;
    await route.fulfill({ status: 500, json: { error: { code: "INTERNAL", message: "서버 오류" } } });
  });
  await page.getByRole("button", { name: "다음" }).click();
  await expect(page.getByText("불러오는 중…")).toBeVisible();
  release();
  await expect(page.getByText("목록을 불러오지 못했습니다.")).toBeVisible();
  await page.unroute("**/api/items?*");
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByText("이 상태의 항목이 없습니다.")).toBeVisible();
});

test("선택 목록에서 Esc를 누르면 목록만 닫힌다", async ({ page }) => {
  await openAt(page, "2035-02-07");
  await page.getByRole("button", { name: "항목 추가" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("기간").click();
  const option = dialog.getByRole("option", { name: "주간" });
  await expect(option).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(option).toBeHidden();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("기간").click();
  await option.click();
  await expect(dialog.getByLabel("기간")).toHaveValue("weekly");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("저장 중에는 Esc로 닫히지 않고 실패하면 입력이 남는다", async ({ page }) => {
  await openAt(page, "2035-01-03");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/items", async (route) => {
    await held;
    await route.fulfill({ status: 500, json: { error: { code: "INTERNAL", message: "서버 오류" } } });
  });
  await page.getByRole("button", { name: "항목 추가" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("제목").fill("남아야 할 제목");
  await dialog.getByRole("button", { name: "저장" }).click();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
  release();
  await expect(dialog.getByRole("alert")).toHaveText("서버 오류");
  await expect(dialog.getByLabel("제목")).toHaveValue("남아야 할 제목");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
