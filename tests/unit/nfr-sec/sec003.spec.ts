import { JwtStrategy } from 'modules/auth/strategies/jwt.strategy';

describe('NFR-SEC / 003 — Kiểm thử đơn vị cấu hình bí mật & khởi động an toàn', () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
    jest.dontMock('dotenv');
    jest.resetModules();
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC003-01: env.config ném lỗi khi thiếu các biến bí mật môi trường bắt buộc', () => {
    const requiredKeys = [
      'JWT_REFRESH_TOKEN_SECRET',
      'DATABASE_URL',
      'GOOGLE_CLIENT_SECRET',
      'SUPABASE_SERVICE_ROLE_KEY',
    ];

    for (const missingKey of requiredKeys) {
      jest.resetModules();
      jest.doMock('dotenv', () => ({ default: { config: jest.fn() }, config: jest.fn() }));
      process.env = { ...originalEnv };
      delete process.env[missingKey];

      expect(() => {
        jest.isolateModules(() => {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('config/env.config');
        });
      }).toThrow(`Biến môi trường ${missingKey} chưa được thiết lập`);
    }
  });

  it('UT-SEC003-02: JwtStrategy từ chối khởi tạo nếu thiếu JWT_ACCESS_TOKEN_SECRET', () => {
    const configService = { get: jest.fn() };

    configService.get.mockReturnValueOnce(undefined);
    expect(() => new JwtStrategy(configService as any)).toThrow('JWT_ACCESS_TOKEN_SECRET not configured');

    configService.get.mockReturnValueOnce('test-secret-32-bytes-long-enough-key');
    expect(() => new JwtStrategy(configService as any)).not.toThrow();
  });
});
