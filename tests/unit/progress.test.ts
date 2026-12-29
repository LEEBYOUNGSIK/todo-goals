import { expect, it } from "vitest";
import { calcProgress } from "@/lib/progress";

it.each([
  [0, 0, 0],
  [1, 3, 33],
  [2, 3, 67],
  [3, 3, 100],
])("%i/%i 완료는 %i%%", (done, total, percent) => {
  expect(calcProgress(done, total)).toEqual({ done, total, percent });
});
