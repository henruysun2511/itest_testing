// Nạp dữ liệu mẫu vào database kiểm thử
import { seedTestData } from '../helpers/database/seed.helper';

seedTestData()
  .then(() => console.log('[seed-database] Hoàn tất'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
