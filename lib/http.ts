import { AppError, invalid } from "@/lib/errors";

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw invalid("요청 본문이 올바른 JSON이 아닙니다.");
  }
}

/** 결과를 JSON으로 응답하고, 오류를 { error: { code, message } } 형식으로 바꾼다. */
export async function respond(run: () => Promise<unknown>, status = 200): Promise<Response> {
  try {
    return Response.json(await run(), { status });
  } catch (error) {
    if (error instanceof AppError) {
      const { code, message } = error;
      return Response.json({ error: { code, message } }, { status: error.status });
    }
    console.error(error);
    return Response.json(
      { error: { code: "INTERNAL", message: "서버 오류가 발생했습니다. 잠시 후 다시 시도하세요." } },
      { status: 500 },
    );
  }
}
