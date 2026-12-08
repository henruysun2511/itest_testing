// Sao chép .env.example sang .env.test nếu chưa tồn tại
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '..');
const target = path.join(root, '.env.test');
const example = path.join(root, '.env.example');

if (!fs.existsSync(target) && fs.existsSync(example)) {
  fs.copyFileSync(example, target);
  console.log('[setup-environment] Đã tạo .env.test từ .env.example');
} else {
  console.log('[setup-environment] .env.test đã sẵn sàng');
}
