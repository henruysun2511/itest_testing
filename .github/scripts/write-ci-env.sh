#!/usr/bin/env bash
set -euo pipefail

mkdir -p reports/setup

cat > itest_be/.env <<'EOF'
PORT=3000
PROJECT_STAGE=test
APP_NAME=ITEST
ALLOWED_EMAIL_DOMAINS=hvnh.edu.vn
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/itest_test
DIRECT_URL=postgresql://postgres:postgres@127.0.0.1:5433/itest_test
SUPABASE_URL=https://test.supabase.local
SUPABASE_SERVICE_ROLE_KEY=test-service-role-key
SUPABASE_STORAGE_BUCKET_EXAM=exams
SUPABASE_SIGNED_URL_EXPIRES_IN=3600
LOGTAIL_TOKEN=test-token
LOGTAIL_ENDPOINT=https://logs.example.local
LOGTAIL_LEVEL=warn
LOG_FILE_PATH=logs/test.log
RETENTION_DATE=2
GOOGLE_CLIENT_SECRET=test-google-secret
GOOGLE_CLIENT_ID=test-google-client
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google-redirect
# Local CI only; never use this signing key in a deployed environment.
JWT_ACCESS_TOKEN_SECRET=itest-ci-access-token-secret-not-for-production
JWT_REFRESH_TOKEN_EXPIRE=6d
JWT_REFRESH_TOKEN_SECRET=test-refresh-secret
GEMINI_API_KEY=test-gemini-key
CLOUDINARY_CLOUD_NAME=test-cloud
CLOUDINARY_API_KEY=test-cloudinary-key
CLOUDINARY_API_SECRET=test-cloudinary-secret
MAIN_FOLDER_UPLOAD_CLOUDINARY=itest_test_uploads
REDIS_HOST=127.0.0.1
REDIS_PORT=6380
REDIS_PASSWORD=testpass
QUEUE_CONCURRENCY=5
QUEUE_LOCK_DURATION_MS=60000
QUEUE_DEFAULT_ATTEMPTS=3
QUEUE_BACKOFF_MS=5000
QUEUE_LIMITER_MAX=100
LOCK_RENEW_TIME=30000
FRONTEND_URL=http://127.0.0.1:3001
CORS_ORIGINS=http://127.0.0.1:3001,http://localhost:3001
EOF

cat > .env.test <<'EOF'
NODE_ENV=test
FRONTEND_URL=http://127.0.0.1:3001
BACKEND_URL=http://127.0.0.1:3000/api/v1
AI_FACE_URL=http://127.0.0.1:8000
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/itest_test
DIRECT_URL=postgresql://postgres:postgres@127.0.0.1:5433/itest_test
REDIS_URL=redis://:testpass@127.0.0.1:6380
ADMIN_USERNAME=admin
ADMIN_PASSWORD=Passw0rd!
TEACHER_USERNAME=gv01
TEACHER_PASSWORD=Passw0rd!
STUDENT_USERNAME=sv01
STUDENT_PASSWORD=Passw0rd!
CONFIRM_RESET=no
ALLOWED_DB_MARKER=itest_test
EOF

cat >> "$GITHUB_ENV" <<'EOF'
FRONTEND_URL=http://127.0.0.1:3001
BACKEND_URL=http://127.0.0.1:3000/api/v1
AI_FACE_URL=http://127.0.0.1:8000
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/itest_test
DIRECT_URL=postgresql://postgres:postgres@127.0.0.1:5433/itest_test
REDIS_URL=redis://:testpass@127.0.0.1:6380
EOF
