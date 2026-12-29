import { expect, test } from "@playwright/test";
import { addItem, drag, openAt, tab } from "./helpers";

test("대시보드에서 날짜와 관계없이 전체 항목을 보고 거르고 편집한다", async ({ page }, testInfo) => {
  await openAt(page, "2036-01-09");
  await tab(page, "1년 목표");
  await addItem(page, "대시 목표");
  await tab(page, "주간");
  await addItem(page, "대시 계획", { label: "연결할 1년 목표", title: "대시 목표" });
  await tab(page, "일일");
  const link = { label: "연결할 주간계획", title: "대시 계획" };
  await addItem(page, "대시 끝낸 일", link);
  await addItem(page, "대시 남은 일", link);
  await drag(page, "대시 끝낸 일", "done");
  await expect(page.getByTestId("plan")).toContainText("50%");
  await page.getByRole("button", { name: "다음" }).click();
  await addItem(page, "대시 따로 할 일");

  await tab(page, "대시보드");
  const row = (title: string) => page.getByTestId("dashboard-row").filter({ hasText: title });
  const goals = page.getByRole("region", { name: "1년 목표별" });
  for (const title of ["대시 목표", "대시 계획", "대시 끝낸 일", "대시 남은 일"]) {
    await expect(goals.getByText(title, { exact: true })).toBeVisible();
  }
  await expect(
    page.getByRole("region", { name: "주간계획에 연결되지 않은 할 일" }).getByText("대시 따로 할 일"),
  ).toBeVisible();
  await expect(row("대시 계획")).toContainText("50%");
  await expect(page.getByRole("region", { name: "전체 요약" })).toBeVisible();
  await expect(page.getByTestId("period-label")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("dashboard.png"), fullPage: true });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.screenshot({ path: testInfo.outputPath("dashboard-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  const filter = page.locator("main").getByLabel("상태", { exact: true });
  await filter.selectOption("done");
  await expect(row("대시 끝낸 일")).toBeVisible();
  await expect(row("대시 목표")).toBeVisible();
  await expect(row("대시 남은 일")).toHaveCount(0);
  await filter.selectOption("");

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "대시 남은 일 수정" }).click();
  await dialog.getByLabel("상태").selectOption("done");
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(row("대시 계획")).toContainText("100%");

  await page.getByRole("button", { name: "대시 따로 할 일 삭제" }).click();
  await dialog.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(row("대시 따로 할 일")).toHaveCount(0);
});
