export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 404,
    readonly code: "VALIDATION" | "UNAUTHORIZED" | "NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const invalid = (message: string) => new AppError(400, "VALIDATION", message);
export const unauthorized = () => new AppError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
export const notFound = () => new AppError(404, "NOT_FOUND", "항목을 찾을 수 없습니다.");
