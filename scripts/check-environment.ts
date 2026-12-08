// Kiểm tra biến môi trường và kết nối dịch vụ trước khi chạy kiểm thử
import { environment } from '../config/environment';

console.log('[check-environment] FRONTEND_URL:', environment.frontendUrl);
console.log('[check-environment] BACKEND_URL:', environment.backendUrl);
console.log('[check-environment] AI_FACE_URL:', environment.aiFaceUrl);
