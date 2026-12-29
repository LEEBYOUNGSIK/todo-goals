import type { NextRequest } from "next/server";
import { respondAsUser } from "@/lib/auth";
import { readJson } from "@/lib/http";
import { createItem, listItems } from "@/lib/items";
import { parseCreate, parseFilter } from "@/lib/validation";

export function GET(request: NextRequest) {
  return respondAsUser(request, async () => {
    const filter = parseFilter(new URL(request.url).searchParams);
    return listItems(filter);
  });
}

export function POST(request: NextRequest) {
  return respondAsUser(request, async () => createItem(parseCreate(await readJson(request))), 201);
}
