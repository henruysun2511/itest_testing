export const environment = {
  nodeEnv: process.env.NODE_ENV || 'test',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',
  backendUrl: process.env.BACKEND_URL || 'http://localhost:3000/api/v1',
  aiFaceUrl: process.env.AI_FACE_URL || 'http://localhost:8000',
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || '',
};
