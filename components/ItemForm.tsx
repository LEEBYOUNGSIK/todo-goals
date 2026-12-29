"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";
import useSWR from "swr";
import { Dialog } from "@/components/Dialog";
import { createItem, ITEMS_URL, request, updateItem } from "@/lib/api";
import { formatPeriod, isValidDate, normalizeDate } from "@/lib/dates";
import { PERIOD_LABEL, STATUS_LABEL } from "@/lib/labels";
import {
  type Item,
  type ItemInput,
  PARENT_PERIOD,
  PERIODS,
  type Period,
  STATUSES,
  type Status,
  TITLE_MAX,
} from "@/types/item";

interface Props {
  /** 없으면 새 항목을 만든다. */
  item?: Item;
  defaults: { period: Period; date: string };
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ItemForm({ item, defaults, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [period, setPeriod] = useState<Period>(item?.period ?? defaults.period);
  const [date, setDate] = useState(item?.date ?? defaults.date);
  const [status, setStatus] = useState<Status>(item?.status ?? "todo");
  const [parentId, setParentId] = useState(item?.parentId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parentPeriod = PARENT_PERIOD[period];
  const parents = useSWR<Item[]>(parentPeriod && `${ITEMS_URL}?period=${parentPeriod}`, request);

  const lostLinks = item && period !== item.period ? item.childCount + (item.parentId ? 1 : 0) : 0;

  function changePeriod(next: Period) {
    setPeriod(next);
    // 상위로 고를 수 있는 기간이 달라지므로 비우고, 원래 기간으로 돌아오면 복원한다.
    setParentId(next === item?.period ? (item.parentId ?? "") : "");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return setError("제목을 입력하세요.");
    if (!isValidDate(date)) return setError("올바른 날짜를 입력하세요.");
    setSaving(true);
    setError(null);
    const input: ItemInput = { title, period, date, status, parentId: parentId || null };
    try {
      if (item) {
        const { unlinkedCount } = await updateItem(item.id, input);
        onSaved(unlinkedCount ? `수정했습니다. 연결 ${unlinkedCount}개를 해제했습니다.` : "수정했습니다.");
      } else {
        const created = await createItem(input);
        onSaved(`${formatPeriod(created.period, created.date)}에 추가했습니다.`);
      }
    } catch (cause) {
      setError((cause as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={item ? "항목 수정" : "항목 추가"} onClose={() => !saving && onClose()}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="제목">
          {(id) => (
            <input
              id={id}
              autoFocus
              className="field"
              value={title}
              maxLength={TITLE_MAX}
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="기간">
            {(id) => (
              <select
                id={id}
                className="field"
                value={period}
                onChange={(event) => changePeriod(event.target.value as Period)}
              >
                {PERIODS.map((value) => (
                  <option key={value} value={value}>
                    {PERIOD_LABEL[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="상태">
            {(id) => (
              <select
                id={id}
                className="field"
                value={status}
                onChange={(event) => setStatus(event.target.value as Status)}
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABEL[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field label="날짜">
          {(id) => (
            <input
              id={id}
              type="date"
              className="field"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          )}
        </Field>
        {period !== "daily" && isValidDate(date) && (
          <p className="-mt-2 text-sm text-muted">{formatPeriod(period, date)} 항목으로 저장됩니다.</p>
        )}
        {parentPeriod && (
          <Field label={`연결할 ${parentPeriod === "weekly" ? "주간계획" : "1년 목표"}`}>
            {(id) => (
              <ParentSelect
                id={id}
                value={parentId}
                onChange={setParentId}
                options={parents.data?.filter((option) => option.id !== item?.id)}
                current={item}
                sameDate={isValidDate(date) ? normalizeDate(parentPeriod, date) : null}
              />
            )}
          </Field>
        )}
        {parents.error && <p className="text-sm text-danger">상위 목록을 불러오지 못했습니다.</p>}
        {lostLinks > 0 && (
          <p role="status" className="bg-soft p-3 text-sm">
            기간을 바꾸면 기존 연결 {lostLinks}개가 해제됩니다.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn" disabled={saving} onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** 라벨로 감싸면 select의 선택지까지 라벨 이름에 섞이므로 id로 연결한다. */
function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-bold text-ink">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

interface ParentSelectProps {
  id: string;
  value: string;
  onChange: (id: string) => void;
  options: Item[] | undefined;
  current?: Item;
  sameDate: string | null;
}

/** 같은 시기의 상위를 먼저 보여주고, 다른 시기도 고를 수 있게 한다. */
function ParentSelect({ id, value, onChange, options, current, sameDate }: ParentSelectProps) {
  const same = options?.filter((option) => option.date === sameDate) ?? [];
  const others = options?.filter((option) => option.date !== sameDate) ?? [];
  const missing = value && !options?.some((option) => option.id === value);
  return (
    <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{options ? "연결 안 함" : "불러오는 중…"}</option>
      {missing && <option value={value}>{current?.parentTitle ?? "현재 연결된 항목"}</option>}
      {same.length > 0 && (
        <optgroup label="같은 시기">
          {same.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title}
            </option>
          ))}
        </optgroup>
      )}
      {others.length > 0 && (
        <optgroup label="다른 시기">
          {others.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title} ({formatPeriod(option.period, option.date)})
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}
