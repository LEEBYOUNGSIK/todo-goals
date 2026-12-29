"use client";

import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Board } from "@/components/Board";
import { Dashboard } from "@/components/Dashboard";
import { DeleteDialog } from "@/components/DeleteDialog";
import { ItemForm } from "@/components/ItemForm";
import { ProgressBar } from "@/components/ProgressBar";
import { type MenuUser, SideMenu, type View } from "@/components/SideMenu";
import { ITEMS_URL, request, updateItem } from "@/lib/api";
import { formatPeriod, normalizeDate, shiftDate, today } from "@/lib/dates";
import { PERIOD_LABEL, STATUS_LABEL } from "@/lib/labels";
import { placeItem } from "@/lib/order";
import { type Item, type Period, STATUSES, type Status } from "@/types/item";

type OpenDialog = { type: "create" } | { type: "edit"; item: Item } | { type: "delete"; item: Item };
type Notice = { kind: "status" | "alert"; text: string };

const listUrl = (period: Period, date: string, status?: Status | null) => {
  const params = new URLSearchParams({ period, date: normalizeDate(period, date) });
  if (status) params.set("status", status);
  return `${ITEMS_URL}?${params}`;
};

export default function Planner({ user }: { user: MenuUser }) {
  const [view, setView] = useState<View>("daily");
  const [date, setDate] = useState(() => today());
  const [filter, setFilter] = useState<Status | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [savingIds, setSavingIds] = useState<ReadonlySet<string>>(new Set());

  const isDashboard = view === "dashboard";
  // 대시보드에서 추가하는 항목은 일일이 기본값이다.
  const period = isDashboard ? "daily" : view;

  const { mutate: mutateAll } = useSWRConfig();
  const { data: items, error, mutate } = useSWR<Item[]>(
    isDashboard ? ITEMS_URL : listUrl(period, date, filter),
    request,
  );
  const plans = useSWR<Item[]>(view === "daily" ? listUrl("weekly", date) : null, request);

  /** 목록과 진행률은 서로 얽혀 있으므로 화면에 보이는 조회를 모두 다시 읽는다. */
  const refresh = () => mutateAll((key) => typeof key === "string" && key.startsWith(ITEMS_URL));

  async function move(item: Item, status: Status, beforeId: string | null) {
    setNotice(null);
    setSavingIds((ids) => new Set(ids).add(item.id));
    try {
      await mutate(
        async () => {
          await updateItem(item.id, { status, beforeId });
          return undefined;
        },
        {
          optimisticData: (_, shown) => placeItem(shown ?? [], item.id, status, beforeId),
          populateCache: false,
          rollbackOnError: true,
          revalidate: false,
        },
      );
    } catch (cause) {
      setNotice({
        kind: "alert",
        text: `${item.title} 이동을 저장하지 못했습니다. ${(cause as Error).message}`,
      });
    } finally {
      setSavingIds((ids) => new Set([...ids].filter((id) => id !== item.id)));
      // 여러 카드를 연달아 옮겨도 마지막에는 서버 상태와 맞춘다.
      void refresh();
    }
  }

  function finish(text: string) {
    setDialog(null);
    setNotice({ kind: "status", text });
    void refresh();
  }

  return (
    <div className="md:flex">
      <SideMenu user={user} value={view} onChange={setView} onAdd={() => setDialog({ type: "create" })} />

      <main className="min-w-0 flex-1">
        <div className="hero px-4 py-8 md:px-8 lg:py-12">
          <div className="mx-auto flex max-w-[90rem] flex-wrap items-end justify-between gap-x-8 gap-y-6">
            <div>
              <p className="mb-2 text-sm text-on-dark-soft">
                {isDashboard ? "날짜와 관계없이 모든 항목을 보여줍니다." : PERIOD_LABEL[view]}
              </p>
              {isDashboard ? (
                <h2 className="text-2xl leading-tight text-white md:text-[2rem] lg:text-5xl">전체 현황</h2>
              ) : (
                <h2
                  className="text-2xl leading-tight text-white tabular-nums md:text-[2rem] lg:text-5xl"
                  data-testid="period-label"
                >
                  {formatPeriod(period, date)}
                </h2>
              )}
            </div>
            {!isDashboard && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-on-dark size-12 rounded-full px-0 text-xl"
                  aria-label="이전"
                  onClick={() => setDate(shiftDate(period, date, -1))}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="btn btn-on-dark size-12 rounded-full px-0 text-xl"
                  aria-label="다음"
                  onClick={() => setDate(shiftDate(period, date, 1))}
                >
                  ›
                </button>
                <button type="button" className="btn btn-on-dark ml-2" onClick={() => setDate(today())}>
                  오늘
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-[90rem] px-4 py-6 md:px-8">
          <div className="mb-6 flex items-center justify-end gap-3">
            <label htmlFor="status-filter" className="text-sm font-bold text-ink">
              상태
            </label>
            <select
              id="status-filter"
              className="field w-36"
              value={filter ?? ""}
              onChange={(event) => setFilter((event.target.value || null) as Status | null)}
            >
              <option value="">전체</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </div>

          {notice && (
            <div
              role={notice.kind}
              className="mb-5 flex items-center justify-between gap-3 bg-soft px-6 py-2 text-sm"
            >
              <span className={notice.kind === "alert" ? "text-danger" : ""}>{notice.text}</span>
              <button
                type="button"
                className="btn-text shrink-0"
                onClick={() => setNotice(null)}
              >
                닫기
              </button>
            </div>
          )}

          {view === "daily" && plans.data && plans.data.length > 0 && (
            <section aria-label="이 주의 계획" className="panel mb-8 p-6">
              <h2 className="mb-4 text-lg">이 주의 계획</h2>
              <ul className="grid gap-x-8 gap-y-3 md:grid-cols-2">
                {plans.data.map(
                  (plan) =>
                    plan.progress && (
                      <li key={plan.id} data-testid="plan">
                        <p className="mb-1 text-sm">{plan.title}</p>
                        <ProgressBar progress={plan.progress} label={plan.title} />
                      </li>
                    ),
                )}
              </ul>
            </section>
          )}

          {error && (
            <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 text-sm text-danger">
              목록을 불러오지 못했습니다. {error.message}
              <button type="button" className="btn" onClick={() => void refresh()}>
                다시 시도
              </button>
            </div>
          )}
          {!items && !error && <p className="py-10 text-sm text-muted">불러오는 중…</p>}
          {items?.length === 0 && (
            <p className="mb-4 text-sm text-muted">
              {filter
                ? "이 상태의 항목이 없습니다."
                : "아직 항목이 없습니다. + 버튼으로 첫 항목을 만들어 보세요."}
            </p>
          )}
          {items && items.length > 0 && isDashboard && (
            <Dashboard
              items={items}
              filter={filter}
              onEdit={(item) => setDialog({ type: "edit", item })}
              onDelete={(item) => setDialog({ type: "delete", item })}
            />
          )}
          {items && !isDashboard && (
            <Board
              items={items}
              filter={filter}
              savingIds={savingIds}
              onMove={move}
              onEdit={(item) => setDialog({ type: "edit", item })}
              onDelete={(item) => setDialog({ type: "delete", item })}
            />
          )}

          {(dialog?.type === "create" || dialog?.type === "edit") && (
            <ItemForm
              item={dialog.type === "edit" ? dialog.item : undefined}
              defaults={{ period, date }}
              onClose={() => setDialog(null)}
              onSaved={finish}
            />
          )}
          {dialog?.type === "delete" && (
            <DeleteDialog item={dialog.item} onClose={() => setDialog(null)} onDeleted={finish} />
          )}
        </div>
      </main>
    </div>
  );
}
