import { createRequire } from 'node:module';
import path from 'node:path';
import { environment } from '@config/environment';
import { assertLocal } from '../ses/ses.helper';
import { useAttFixture } from '../att/att.helper';

export function useMonFixture() {
  return useAttFixture('ITMON');
}

const requireBe = createRequire(path.resolve(process.cwd(), '../itest_backend/package.json'));
export const FACE_QUEUE = 'face-verification';

/**
 * Hàng đợi xác thực khuôn mặt (BullMQ trên Redis test).
 * Pause during queue-inspection tests only; restore the previous state after cleanup.
 * Requires an exclusive, dedicated test queue.
 */
export async function faceQueue() {
  assertLocal();
  const { Queue } = requireBe('bullmq');
  const url = new URL(environment.redisUrl || 'redis://localhost:6380');
  // Backend đăng ký hàng đợi với prefix `bull:${APP_NAME}:${PROJECT_STAGE}` (config/queue.config.ts).
  const prefix = process.env.FACE_QUEUE_PREFIX || 'bull:ITEST:test';
  const queue = new Queue(FACE_QUEUE, {
    prefix,
    connection: { host: url.hostname, port: Number(url.port), password: url.password ? decodeURIComponent(url.password) : process.env.REDIS_PASSWORD, maxRetriesPerRequest: null },
  });
  let wasPaused: boolean;
  try {
    wasPaused = await queue.isPaused();
    if (!wasPaused) await queue.pause();
  } catch (error) {
    await queue.close();
    throw error;
  }
  return {
    queue,
    /** Job đang chờ (hàng đợi đã tạm dừng). */
    waiting: async (): Promise<any[]> => queue.getJobs(['waiting', 'paused', 'wait', 'prioritized']),
    /** Worker BullMQ đang kết nối tới hàng đợi (backend). */
    workers: async (): Promise<any[]> => queue.getWorkers(),
    counts: async () => queue.getJobCounts('waiting', 'paused', 'wait', 'active', 'delayed', 'prioritized'),
    /** Xóa job của các lượt thi test rồi mới mở lại hàng đợi. */
    close: async (attemptIds: string[]) => {
      const failures: string[] = [];
      try {
        const jobs: any[] = await queue.getJobs(['waiting', 'paused', 'wait', 'prioritized', 'delayed', 'failed', 'completed']);
        for (const job of jobs) {
          if (!attemptIds.includes(job?.data?.examAttemptId)) continue;
          try { await job.remove(); } catch (error) { failures.push(String(error)); }
        }
      } catch (error) {
        failures.push(String(error));
      } finally {
        try {
          if (!wasPaused) await queue.resume();
        } catch (error) {
          failures.push(String(error));
        } finally {
          try { await queue.close(); } catch (error) { failures.push(String(error)); }
        }
      }
      if (failures.length) throw new Error('Face queue cleanup failed: ' + failures.join('; '));
    },
  };
}

/** Ảnh JPEG giả (đầu SOI/APP0 hợp lệ) với kích thước tùy chọn. */
export function fakeJpeg(bytes: number) {
  const head = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);
  const body = Buffer.alloc(Math.max(0, bytes - head.length - 2), 0x11);
  return Buffer.concat([head, body, Buffer.from([0xff, 0xd9])]);
}
