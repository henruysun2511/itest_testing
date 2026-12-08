import 'reflect-metadata';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env.test') });

const unitDefaults: Record<string, string> = {
  APP_NAME: 'ITEST',
  PROJECT_STAGE: 'test',
  DIRECT_URL: 'postgresql://postgres:postgres@localhost:5433/itest_test',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/itest_test',
  LOGTAIL_TOKEN: 'test-token',
  LOGTAIL_ENDPOINT: 'https://logs.example.local',
  LOGTAIL_LEVEL: 'warn',
  LOG_FILE_PATH: 'logs/test.log',
  RETENTION_DATE: '2',
  GOOGLE_CLIENT_SECRET: 'test-google-secret',
  GOOGLE_CLIENT_ID: 'test-google-id',
  GOOGLE_CALLBACK_URL: 'http://localhost:3000/api/v1/auth/google-redirect',
  JWT_REFRESH_TOKEN_EXPIRE: '6d',
  JWT_REFRESH_TOKEN_SECRET: 'test-refresh-secret',
  ALLOWED_EMAIL_DOMAINS: 'hvnh.edu.vn',
  SUPABASE_SERVICE_ROLE_KEY: 'test-supabase-key',
  SUPABASE_URL: 'https://test.supabase.local',
  SUPABASE_STORAGE_BUCKET_EXAM: 'exams',
  SUPABASE_SIGNED_URL_EXPIRES_IN: '3600',
  GEMINI_API_KEY: 'test-gemini-key',
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
  MAIN_FOLDER_UPLOAD_CLOUDINARY: 'itest_test_uploads',
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6380',
  REDIS_PASSWORD: 'testpass',
  QUEUE_CONCURRENCY: '5',
  QUEUE_LOCK_DURATION_MS: '60000',
  QUEUE_DEFAULT_ATTEMPTS: '3',
  QUEUE_BACKOFF_MS: '5000',
  QUEUE_LIMITER_MAX: '100',
  LOCK_RENEW_TIME: '30000',
};

for (const [key, value] of Object.entries(unitDefaults)) {
  if (!process.env[key]) {
    process.env[key] = value;
  }
}
