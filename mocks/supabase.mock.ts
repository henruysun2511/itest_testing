// Mock Supabase Storage cho kiểm thử lưu trữ PDF/tài liệu
export const supabaseMock = {
  createSignedUrl: async () => ({ signedUrl: 'https://mock.supabase.local/signed.pdf' }),
};
