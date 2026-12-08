// Helper giải mã / tạo header Bearer token cho kiểm thử
export function bearerHeader(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
