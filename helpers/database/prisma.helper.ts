// Helper kết nối Prisma tới DB kiểm thử
export function getTestDatabaseUrl(): string {
  return process.env.DATABASE_URL || '';
}
