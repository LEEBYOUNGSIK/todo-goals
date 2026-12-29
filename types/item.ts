export const PERIODS = ["daily", "weekly", "yearly"] as const;
export type Period = (typeof PERIODS)[number];

export const STATUSES = ["todo", "doing", "done"] as const;
export type Status = (typeof STATUSES)[number];

/** 각 기간의 항목이 연결될 수 있는 상위 기간 */
export const PARENT_PERIOD: Record<Period, Period | null> = {
  daily: "weekly",
  weekly: "yearly",
  yearly: null,
};

export const TITLE_MAX = 100;

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

export interface Item {
  id: string;
  title: string;
  period: Period;
  /** YYYY-MM-DD. 주간은 월요일, 연간은 1월 1일 */
  date: string;
  status: Status;
  parentId: string | null;
  parentTitle: string | null;
  /** 바로 아래 연결된 항목 수 */
  childCount: number;
  /** 하위의 하위까지 포함한 항목 수 */
  descendantCount: number;
  /** 주간 항목에만 있다 */
  progress?: Progress;
  createdAt: string;
  updatedAt: string;
}

export interface ItemInput {
  title: string;
  period: Period;
  date: string;
  status: Status;
  parentId: string | null;
}

export interface ItemPatch extends Partial<ItemInput> {
  /** 같은 컬럼의 이 항목 앞에 놓는다. null이면 맨 뒤 */
  beforeId?: string | null;
}

export type ChildPolicy = "unlink" | "delete";

interface ChangeMeta {
  /** 이 요청으로 해제된 연결 수 */
  unlinkedCount: number;
  /** 연결된 할 일이 바뀌어 진행률을 다시 읽어야 하는 주간계획 */
  affectedWeeklyIds: string[];
}

export type UpdateResult = ChangeMeta & { item: Item };
export type DeleteResult = ChangeMeta & { deletedCount: number };
