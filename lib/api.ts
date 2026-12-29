import type { ChildPolicy, DeleteResult, Item, ItemInput, ItemPatch, UpdateResult } from "@/types/item";

export const ITEMS_URL = "/api/items";

/** 브라우저에서 API를 부르고, 실패하면 서버가 보낸 메시지로 오류를 던진다. */
export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("서버에 연결할 수 없습니다. 잠시 후 다시 시도하세요.");
  }
  // 세션이 끝났으면 화면을 다시 열어 서버가 로그인 화면으로 보내게 한다.
  if (response.status === 401) window.location.reload();
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? "요청을 처리하지 못했습니다.");
  return body as T;
}

const send = <T>(url: string, method: string, body?: unknown) =>
  request<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const createItem = (input: ItemInput) => send<Item>(ITEMS_URL, "POST", input);

export const updateItem = (id: string, patch: ItemPatch) =>
  send<UpdateResult>(`${ITEMS_URL}/${id}`, "PATCH", patch);

export const deleteItem = (id: string, children: ChildPolicy) =>
  send<DeleteResult>(`${ITEMS_URL}/${id}?children=${children}`, "DELETE");
