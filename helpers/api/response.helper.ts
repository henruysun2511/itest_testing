// Helper kiểm tra cấu trúc response chuẩn của Backend NestJS
export function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300;
}
