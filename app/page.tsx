import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PlannerLoader } from "@/components/PlannerLoader";
import { findSessionUser, SESSION_COOKIE } from "@/lib/session";

export default async function Page() {
  const user = await findSessionUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) redirect("/login");
  return <PlannerLoader user={{ username: user.username, avatarUrl: user.avatar_url }} />;
}
