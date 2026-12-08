import { of } from 'rxjs';
import { ProfileService } from 'modules/profile/services/profile.service';

describe('NFR-SEC / 007 — Kiểm thử đơn vị bảo mật dữ liệu khuôn mặt & hồ sơ', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-SEC007-01: updateByAccountId loại bỏ/từ chối faceEmbedding do client tự gửi và kiểm soát khi đổi ảnh đại diện', async () => {
    const profileRepo = {
      findByAccountId: jest.fn().mockResolvedValue({ avatar: 'https://res.cloudinary.com/x/a.jpg' }),
      updateByAccountId: jest.fn().mockResolvedValue({ accountId: 'a1' }),
    };
    const logger = { error: jest.fn() };
    const httpService = { post: jest.fn().mockReturnValue(of({ data: { embedding: [0.5, 0.6] } })) };
    const service = new ProfileService(profileRepo as any, logger as any, httpService as any);

    const clientEmbedding = Array.from({ length: 128 }, (_, i) => i * 0.1);
    await service.updateByAccountId('a1', { fullName: 'Nguyễn Văn A', faceEmbedding: clientEmbedding });
    expect(profileRepo.updateByAccountId.mock.calls[0][1]).not.toHaveProperty('faceEmbedding');

    await service.updateByAccountId('a1', { avatar: 'https://res.cloudinary.com/x/b.jpg' });
    expect(httpService.post).toHaveBeenCalledTimes(1);
  });
});
