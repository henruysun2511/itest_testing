// Làm sạch dữ liệu database kiểm thử (có chốt an toàn)
if (process.env.CONFIRM_RESET !== 'yes') {
  console.error('[reset-database] Từ chối: đặt CONFIRM_RESET=yes để xác nhận.');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production') {
  console.error('[reset-database] Từ chối: không chạy trên NODE_ENV=production.');
  process.exit(1);
}
console.log('[reset-database] Sẵn sàng thực thi dọn dẹp DB kiểm thử.');
