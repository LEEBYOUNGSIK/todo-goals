import Image from "next/image";
import type { ComponentType } from "react";
import { DashboardIcon, DayIcon, GoalIcon, LogoMark, LogoutIcon, PlusIcon, WeekIcon } from "@/components/icons";
import { APP_NAME, PERIOD_LABEL } from "@/lib/labels";
import type { Period } from "@/types/item";

export type View = "dashboard" | Period;

const MENU: { view: View; label: string; Icon: ComponentType }[] = [
  { view: "dashboard", label: "대시보드", Icon: DashboardIcon },
  { view: "daily", label: PERIOD_LABEL.daily, Icon: DayIcon },
  { view: "weekly", label: PERIOD_LABEL.weekly, Icon: WeekIcon },
  { view: "yearly", label: PERIOD_LABEL.yearly, Icon: GoalIcon },
];

export interface MenuUser {
  username: string;
  avatarUrl: string;
}

interface Props {
  user: MenuUser;
  value: View;
  onChange: (view: View) => void;
  onAdd: () => void;
}

/** 넓은 화면은 왼쪽 메뉴, 중간 화면은 좁은 왼쪽 메뉴, 휴대폰은 상단 메뉴로 보인다. */
export function SideMenu({ user, value, onChange, onAdd }: Props) {
  return (
    <header className="flex flex-col border-b border-line p-4 pb-0 md:sticky md:top-0 md:h-dvh md:w-24 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0 md:px-0 md:py-6 lg:w-60">
      <div className="flex items-center justify-between md:justify-center lg:justify-between lg:px-6">
        <h1 className="flex items-center gap-2.5 text-2xl leading-none md:sr-only lg:not-sr-only lg:flex">
          <LogoMark />
          {APP_NAME}
        </h1>
        <button
          type="button"
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-white active:bg-primary-active"
          aria-label="항목 추가"
          title="항목 추가"
          onClick={onAdd}
        >
          <PlusIcon />
        </button>
      </div>
      <div
        role="group"
        aria-label="보기"
        className="mt-3 grid grid-cols-4 md:mt-8 md:grid-cols-1"
      >
        {MENU.map(({ view, label, Icon }) => (
          <button
            key={view}
            type="button"
            aria-pressed={view === value}
            onClick={() => onChange(view)}
            className="flex min-h-14 flex-col items-center justify-center gap-1 border-b-2 border-transparent text-xs font-normal tracking-[0.3px] text-ink active:bg-strong aria-pressed:border-primary aria-pressed:font-bold aria-pressed:text-primary md:min-h-16 md:border-b-0 md:border-l-4 md:pr-1 lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:pl-5 lg:text-sm"
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      <div className="order-first mb-3 flex items-center gap-2 md:order-none md:mt-auto md:mb-0 md:flex-col md:pt-6 lg:flex-row lg:gap-3 lg:px-6">
        <Image
          src={user.avatarUrl}
          alt=""
          width={32}
          height={32}
          unoptimized
          className="size-8 shrink-0 rounded-full bg-strong"
        />
        <p className="min-w-0 flex-1 truncate text-sm font-normal text-ink md:max-w-20 md:flex-none md:text-xs lg:max-w-none lg:flex-1 lg:text-sm">
          {user.username}
        </p>
        <form action="/auth/logout" method="post">
          <button type="submit" className="btn-ghost" aria-label="로그아웃" title="로그아웃">
            <LogoutIcon />
          </button>
        </form>
      </div>
    </header>
  );
}
