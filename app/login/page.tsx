import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/icons";
import { APP_NAME, APP_TAGLINE } from "@/lib/labels";
import { findSessionUser, SESSION_COOKIE } from "@/lib/session";

const ERRORS: Record<string, string> = {
  config: "GitHub 로그인이 설정되지 않았습니다. 관리자에게 문의하세요.",
  state: "로그인 요청이 만료되었거나 올바르지 않습니다. 다시 시도하세요.",
  denied: "GitHub 로그인을 취소했습니다.",
  github: "GitHub에서 로그인 정보를 확인하지 못했습니다. 잠시 후 다시 시도하세요.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await findSessionUser((await cookies()).get(SESSION_COOKIE)?.value)) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="hero px-4 py-12 md:px-8 lg:py-20">
        <div className="mx-auto max-w-xl">
          <h1 className="flex items-center gap-4 text-[2rem] leading-tight text-white lg:text-5xl">
            <LogoMark />
            {APP_NAME}
          </h1>
          <p className="mt-4 text-on-dark-soft">{APP_TAGLINE}. 오늘 할 일을 주간계획과 1년 목표에 연결해 보세요.</p>
        </div>
      </div>
      <div className="w-full px-4 py-12 md:px-8">
        <div className="mx-auto max-w-xl">
          <h2 className="text-2xl">로그인</h2>
          <p className="mt-2 mb-6">GitHub 계정으로 로그인하면 내 할 일만 볼 수 있습니다.</p>
          {error && (
            <p role="alert" className="mb-6 text-sm text-danger">
              {ERRORS[error] ?? ERRORS.github}
            </p>
          )}
          {/* 라우트 핸들러로 가는 주소라 미리 불러오면 안 되므로 Link를 쓰지 않는다. */}
          <a href="/auth/github" className="btn btn-primary">
            GitHub로 로그인
          </a>
        </div>
      </div>
    </main>
  );
}
