import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { ResultController } from '@be/modules/result/controllers/result.controller';
import { ResultRepository } from '@be/modules/result/repositories/result.repository';
import { ResultService } from '@be/modules/result/services/result.service';
import { PrismaService } from '@be/modules/prisma/prisma.service';
import { StudentAnswerService } from '@be/modules/student-answer/services/student-answer.service';
import { denied, listData, ok } from '../ses/ses.helper';
import { APPROVER, results, TEACHER, useResFixture } from './res.helper';

// The isolated search app uses PostgreSQL only. Avoid starting the shared Redis singleton.
jest.mock('@be/config/redis.config', () => ({ __esModule: true, default: {} }));

type ResultListItem = { resultId: string; totalScore: number | null };

describe('RES004 - Integration: Tìm kiếm và chi tiết kết quả', () => {
  const fixture = useResFixture();

  async function seedSearchResults() {
    const f = fixture();
    const exam = await f.exam(false);
    const first = await f.activeSession(exam);
    const second = await f.activeSession(exam);
    const repeated = await f.student();
    const values = [[3, 4, 5, 6, 7, 8, 10], [3, 4, 5, 7, 9]];
    for (const [index, session] of [first, second].entries()) {
      for (const [position, totalScore] of values[index].entries()) {
        await f.resultFor(session, exam, position === 0 ? repeated : await f.student(), 'PUBLISHED', { totalScore });
      }
    }
    return { first, repeated };
  }

  async function loadResults() {
    return fixture().db.result.findMany({
      include: { examAttempt: { include: { student: true } } },
    });
  }

  function totalScore(scoreDetail: unknown): number | null {
    if (!scoreDetail || typeof scoreDetail !== 'object' || !('totalScore' in scoreDetail)) return null;
    const score = scoreDetail.totalScore;
    return typeof score === 'number' ? score : null;
  }

  function orderedRows(rows: Awaited<ReturnType<typeof loadResults>>, sortOrder: 'asc' | 'desc') {
    return [...rows].sort((a, b) => {
      const left = totalScore(a.scoreDetail);
      const right = totalScore(b.scoreDetail);
      if (left === right) return a.resultId.localeCompare(b.resultId);
      if (left === null) return 1;
      if (right === null) return -1;
      return sortOrder === 'asc' ? left - right : right - left;
    });
  }

  it('IT-RES004-01: Lọc theo mã sinh viên, mã ca và khoảng điểm JSON', async () => {
    const f = fixture();
    const { first, repeated } = await seedSearchResults();
    const rows = await loadResults();
    const { examSessionId } = first;
    const bounded = rows.filter(({ examAttempt, scoreDetail }) => {
      const score = totalScore(scoreDetail);
      return examAttempt.examSessionId === examSessionId && score !== null && score >= 5 && score <= 8;
    });
    expect(bounded.map((row) => totalScore(row.scoreDetail)).sort()).toEqual([5, 6, 7, 8]);
    const byStudent = rows.filter(({ examAttempt }) => examAttempt.studentId === repeated.studentId);
    expect(byStudent).toHaveLength(2);
    const cases = [
      { query: {}, expected: rows },
      { query: { studentCode: repeated.studentCode.toLowerCase() }, expected: byStudent },
      { query: { examSessionId, minTotalScore: 5, maxTotalScore: 8 }, expected: bounded },
      { query: { studentCode: f.prefix + '-MISSING' }, expected: [] },
    ];
    for (const { query, expected } of cases) {
      const page = listData<ResultListItem>(await (await f.http('get', results + '/search')).req.query(query));
      expect(page.meta.total).toBe(expected.length);
      expect(page.items.map((item) => item.resultId)).toEqual(orderedRows(expected, 'desc').slice(0, 10).map((row) => row.resultId));
    }
  });

  it('IT-RES004-02: Sắp xếp điểm và trả đúng trang cuối', async () => {
    const f = fixture();
    await seedSearchResults();
    const rows = await loadResults();
    const scopedRows = rows.filter(({ examAttempt }) => examAttempt.student.studentCode.startsWith(f.prefix));
    expect(scopedRows).toHaveLength(12);
    const cases = [
      { sortOrder: 'asc', page: 1, limit: 5 },
      { sortOrder: 'desc', page: 3, limit: 5 },
    ] as const;
    for (const query of cases) {
      const page = listData<ResultListItem>(await (await f.http('get', results + '/search')).req.query({ ...query, studentCode: f.prefix }));
      const start = (query.page - 1) * query.limit;
      const expected = orderedRows(scopedRows, query.sortOrder).slice(start, start + query.limit);
      expect(page.items.map((item) => [item.resultId, item.totalScore])).toEqual(
        expected.map((row) => [row.resultId, totalScore(row.scoreDetail)]),
      );
      expect(page.meta).toMatchObject({
        total: 12, page: query.page, limit: query.limit, hasNextPage: scopedRows.length > start + query.limit,
      });
    }
    const invalid = await (await f.http('get', results + '/search')).req.query({ limit: 101 });
    denied(invalid);
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toMatch(/limit/);
  });

  it('IT-RES004-03: Điểm chi tiết, danh sách và bảng điểm khớp nhau', async () => {
    const f = fixture();
    const { exam, session, student, result } = await f.gradableResult();
    const reviewer = await f.grading(result.resultId, f.teacher, 'REVIEWER', 'GRADING');
    const approver = await f.grading(result.resultId, f.otherTeacher, 'FINAL_APPROVER', 'GRADING');
    ok(await f.grade(exam, reviewer.resultGradingId, TEACHER));
    ok(await f.grade(exam, approver.resultGradingId, APPROVER));
    const stored = await f.db.result.findUniqueOrThrow({ where: { resultId: result.resultId } });

    const detail = ok(await (await f.http('get', `${results}/${result.resultId}`)).req);
    expect(detail).toMatchObject({ resultId: result.resultId, status: 'PUBLISHED', scoreDetail: stored.scoreDetail });
    expect(detail.scoreDetail).toMatchObject({ essayScores: expect.any(Array), reviewerComment: 'Khá', totalScore: 9.5 });
    const list = listData(await (await f.http('get', results + '/search')).req.query({ studentCode: student.studentCode }));
    expect(list.items).toEqual([expect.objectContaining({ resultId: result.resultId, totalScore: detail.scoreDetail.totalScore })]);
    expect(await f.scores(session)).toEqual([expect.objectContaining({ resultId: result.resultId, totalScore: detail.scoreDetail.totalScore })]);
    const missing = await (await f.http('get', results + '/00000000-0000-4000-8000-000000000000')).req;
    denied(missing);
    expect(missing.status).toBe(404);
    expect(missing.body.message).toContain('Không tìm thấy kết quả');
  });

  it('IT-RES004-04: Lỗi result.count trả lỗi toàn bộ thay vì dữ liệu một phần', async () => {
    const f = fixture();
    await f.seedResults(1);
    const count = jest.fn(async () => { throw new Error('RES integration test: forced result.count failure'); });
    const prisma = f.db.$extends({ query: { result: { count } } });
    const repository = new ResultRepository(prisma as unknown as PrismaService);
    const findMany = jest.spyOn(repository, 'findManyBySearch');
    @Module({
      controllers: [ResultController],
      providers: [
        ResultService,
        { provide: ResultRepository, useValue: repository },
        { provide: StudentAnswerService, useValue: {} },
      ],
    })
    class ResultSearchTestModule {}

    const app = await NestFactory.create(ResultSearchTestModule, { logger: false, abortOnError: false });
    try {
      app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
      await app.init();
      const res = await request(app.getHttpServer()).get(results + '/search');
      expect(res.status).toBe(500);
      expect(res.body.data).toBeUndefined();
      expect(res.body.meta).toBeUndefined();
      expect(count).toHaveBeenCalledTimes(1);
      expect(findMany).toHaveBeenCalledTimes(1);
      expect(await findMany.mock.results[0].value).not.toHaveLength(0);
    } finally {
      await app.close();
    }
  });
});
