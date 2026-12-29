import type { ReactNode } from "react";

/** 뜻은 버튼의 이름이 전달하므로 아이콘은 보조 기술에서 숨긴다. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** 할 일(todo)을 끝냈다(done)는 뜻의 체크 표시 */
export const LogoMark = () => (
  <svg viewBox="0 0 24 24" className="size-[1.1em] shrink-0" fill="none" aria-hidden="true">
    <path d="M1 1h22v22H1z" className="fill-primary" />
    <path d="M6 12.5l4 4 8-9" stroke="#fff" strokeWidth={3} />
  </svg>
);

export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const PencilIcon = () => (
  <Icon>
    <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1zM14.5 6.5l3 3" />
  </Icon>
);

export const TrashIcon = () => (
  <Icon>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
  </Icon>
);

export const LogoutIcon = () => (
  <Icon>
    <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />
  </Icon>
);

export const DashboardIcon = () => (
  <Icon>
    <rect x="4" y="4" width="7" height="9" rx="1.5" />
    <rect x="13" y="4" width="7" height="5" rx="1.5" />
    <rect x="13" y="11" width="7" height="9" rx="1.5" />
    <rect x="4" y="15" width="7" height="5" rx="1.5" />
  </Icon>
);

export const DayIcon = () => (
  <Icon>
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" />
  </Icon>
);

export const WeekIcon = () => (
  <Icon>
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M4 10h16M8 3v4M16 3v4M8 15h8" />
  </Icon>
);

export const GoalIcon = () => (
  <Icon>
    <path d="M6 21V4M6 5h12l-3 4 3 4H6" />
  </Icon>
);
