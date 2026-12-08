// Nạp dữ liệu mẫu vào database kiểm thử
import * as path from 'path';
import * as dotenv from 'dotenv';
import { seedTestData } from '../helpers/database/seed.helper';

dotenv.config({ path: path.resolve(__dirname, '../.env.test') });

seedTestData()
  .then(() => console.log('[seed-database] Hoàn tất'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
