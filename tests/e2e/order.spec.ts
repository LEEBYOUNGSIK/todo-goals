import { expect, type Page, test } from "@playwright/test";
import { addItem, card, column, openAt } from "./helpers";

const titles = (page: Page, status: string) =>
  column(page, status).getByTestId("card").locator("p:first-child");

/** 카드를 target 카드의 위쪽 또는 아래쪽 가장자리로 끈다. */
async function dragTo(page: Page, title: string, target: string, edge: "top" | "bottom") {
  const from = await card(page, title).boundingBox();
  const to = await card(page, target).boundingBox();
  if (!from || !to) throw new Error("드래그 대상이 화면에 없습니다.");
  await page.mouse.move(from.x + 30, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 28, { steps: 3 });
  await page.mouse.move(to.x + 40, edge === "top" ? to.y + 6 : to.y + to.height - 4, { steps: 12 });
  await page.waitForTimeout(300); // 다른 카드가 비켜난 뒤 놓는다.
  await page.mouse.up();
}

async function seed(page: Page, date: string) {
  await openAt(page, date);
  for (const title of ["가", "나", "다"]) await addItem(page, title);
  await expect(titles(page, "todo")).toHaveText(["가", "나", "다"]);
}

test("컬럼 안에서 위아래로 순서를 바꾸고 새로고침 후에도 유지된다", async ({ page }) => {
  await seed(page, "2040-01-04");
  await dragTo(page, "다", "가", "top");
  await expect(titles(page, "todo")).toHaveText(["다", "가", "나"]);
  await expect(page.getByRole("button", { name: "다 옮기기" })).toBeEnabled();
  await dragTo(page, "다", "가", "bottom");
  await expect(titles(page, "todo")).toHaveText(["가", "다", "나"]);
  await expect(page.getByRole("button", { name: "다 옮기기" })).toBeEnabled();
  await page.reload();
  await expect(titles(page, "todo")).toHaveText(["가", "다", "나"]);
});

test("진행 중과 완료 컬럼에서도 원하는 자리에 놓고 순서를 바꾼다", async ({ page }) => {
  await seed(page, "2040-02-01");
  const to = async (title: string, status: string) => {
    await page.getByRole("button", { name: `${title} 수정` }).click();
    await page.getByRole("dialog").getByLabel("상태").selectOption(status);
    await page.getByRole("dialog").getByRole("button", { name: "저장" }).click();
    await expect(card(column(page, status), title)).toBeVisible();
  };
  for (const status of ["doing", "done"]) {
    await to("가", status);
    await to("나", status);
    await dragTo(page, "나", "가", "top");
    await expect(titles(page, status)).toHaveText(["나", "가"]);
    await expect(page.getByRole("button", { name: "나 옮기기" })).toBeEnabled();
  }
  // 다른 컬럼의 첫 카드 앞에 놓기
  await dragTo(page, "다", "나", "top");
  await expect(titles(page, "done")).toHaveText(["다", "나", "가"]);
  await expect(page.getByRole("button", { name: "다 옮기기" })).toBeEnabled();
  await page.reload();
  await expect(titles(page, "done")).toHaveText(["다", "나", "가"]);
});

test("순서 저장에 실패하면 원래 순서로 돌아간다", async ({ page }) => {
  await seed(page, "2040-03-07");
  await page.route("**/api/items/*", (route) =>
    route.fulfill({ status: 500, json: { error: { code: "INTERNAL", message: "서버 오류" } } }),
  );
  await dragTo(page, "다", "가", "top");
  await expect(page.getByRole("alert").filter({ hasText: "이동을 저장하지 못했습니다" })).toBeVisible();
  await expect(titles(page, "todo")).toHaveText(["가", "나", "다"]);
});

test("키보드로 순서를 바꾼다", async ({ page }) => {
  await seed(page, "2040-04-04");
  await page.getByRole("button", { name: "가 옮기기" }).focus();
  for (const key of ["Space", "ArrowDown", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
  }
  await expect(titles(page, "todo")).toHaveText(["나", "가", "다"]);
});
