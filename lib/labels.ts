import type { Period, Status } from "@/types/item";

export const APP_NAME = "Todone";
export const APP_TAGLINE = "할 일을 끝내고, 목표를 이루다";

export const PERIOD_LABEL: Record<Period, string> = {
  daily: "일일",
  weekly: "주간",
  yearly: "1년 목표",
};

export const STATUS_LABEL: Record<Status, string> = {
  todo: "할 일",
  doing: "진행 중",
  done: "완료",
};
