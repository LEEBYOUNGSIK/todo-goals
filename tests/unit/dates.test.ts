import { describe, expect, it } from "vitest";
import { formatPeriod, isValidDate, normalizeDate, shiftDate, today } from "@/lib/dates";

describe("날짜", () => {
  it.each([
    ["2026-12-28", "2026-12-28"], // 월요일
    ["2027-01-03", "2026-12-28"], // 연말에 걸친 주의 일요일
    ["2027-01-04", "2027-01-04"],
    ["2028-03-01", "2028-02-28"], // 윤년
  ])("주간 %s의 시작은 %s", (date, monday) => {
    expect(normalizeDate("weekly", date)).toBe(monday);
  });

  it("연간은 1월 1일, 일일은 그대로 둔다", () => {
    expect(normalizeDate("yearly", "2026-12-29")).toBe("2026-01-01");
    expect(normalizeDate("daily", "2026-12-29")).toBe("2026-12-29");
  });

  it("없는 날짜와 잘못된 형식을 거부한다", () => {
    for (const bad of ["2026-02-29", "2026-13-01", "2026-1-1", "0026-01-01", "", "2026-01-01T00:00"]) {
      expect(isValidDate(bad), bad).toBe(false);
    }
    expect(isValidDate("2028-02-29")).toBe(true);
  });

  it("기간 단위로 이동한다", () => {
    expect(shiftDate("daily", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("weekly", "2026-12-28", 1)).toBe("2027-01-04");
    expect(shiftDate("yearly", "2026-01-01", -1)).toBe("2025-01-01");
  });

  it("오늘은 현지 시간 기준이다", () => {
    expect(today(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  });

  it("해를 넘기는 주는 끝 연도도 표시한다", () => {
    expect(formatPeriod("weekly", "2026-12-29")).toBe("2026년 12월 28일 ~ 2027년 1월 3일");
    expect(formatPeriod("weekly", "2026-12-01")).toBe("2026년 11월 30일 ~ 12월 6일");
  });
});
