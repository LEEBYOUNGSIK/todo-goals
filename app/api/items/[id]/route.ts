import type { NextRequest } from "next/server";
import { respondAsUser } from "@/lib/auth";
import { readJson } from "@/lib/http";
import { deleteItem, updateItem } from "@/lib/items";
import { parseChildPolicy, parseId, parsePatch } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export function PATCH(request: NextRequest, { params }: Context) {
  return respondAsUser(request, async () => {
    const id = parseId((await params).id);
    return updateItem(id, parsePatch(await readJson(request)));
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return respondAsUser(request, async () => {
    const id = parseId((await params).id);
    return deleteItem(id, parseChildPolicy(new URL(request.url).searchParams.get("children")));
  });
}
