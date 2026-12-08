import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ResultRepository } from 'modules/result/repositories/result.repository';
import { ResultService } from 'modules/result/services/result.service';
import { ResultSearchDto } from 'modules/result/dtos/result-search.dto';

function setup() {
  const prisma = { result: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0), findUnique: jest.fn() } };
  const repo = new ResultRepository(prisma as any);
  const service = new ResultService({} as any, repo);
  return { prisma, repo, service };
}

describe('RES004 - Tìm kiếm và tra cứu kết quả', () => {
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('UT-RES004-01: xây dựng điều kiện tìm kiếm theo từng bộ lọc', async () => {
    const { prisma, repo } = setup();
    const student = (contains: string) => ({ studentCode: { contains, mode: 'insensitive' } });
    const cases = [
      [{}, {}],
      [{ studentCode: '26a404' }, { examAttempt: { student: student('26a404') } }],
      [{ examSessionId: 's-1' }, { examAttempt: { examSessionId: 's-1' } }],
      [{ minTotalScore: 5 }, { scoreDetail: { path: ['totalScore'], gte: 5 } }],
      [{ maxTotalScore: 9 }, { scoreDetail: { path: ['totalScore'], lte: 9 } }],
      [{ studentCode: '26A', examSessionId: 's-1', minTotalScore: 5, maxTotalScore: 9 }, { examAttempt: { examSessionId: 's-1', student: student('26A') }, scoreDetail: { path: ['totalScore'], gte: 5, lte: 9 } }],
      [{ minTotalScore: 9, maxTotalScore: 5 }, { scoreDetail: { path: ['totalScore'], gte: 9, lte: 5 } }]
    ] as const;
    for (const [input, where] of cases) {
      const query = plainToInstance(ResultSearchDto, input);
      await repo.countBySearch(query);
      expect(prisma.result.count).toHaveBeenLastCalledWith({ where });
      await repo.findManyBySearch(query);
      expect(prisma.result.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where }));
    }
  });

  it('UT-RES004-02: phân trang và sắp xếp theo điểm tổng', async () => {
    const { prisma, repo } = setup();
    const calls = [];
    for (const [page, limit, sortOrder, skip] of [[1,10,'asc',0],[3,20,'desc',40]] as const) {
      const query = plainToInstance(ResultSearchDto, { page, limit, sortOrder });
      await repo.findManyBySearch(query);
      const call = prisma.result.findMany.mock.calls.slice(-1)[0][0];
      expect(call).toMatchObject({ skip, take: limit });
      calls.push(call.orderBy);
    }
    // Assert requested sorting semantics, not a specific invalid Prisma JSON orderBy syntax.
    // Current implementation sorts resultId descending for both requests, which violates the requirement.
    const orders = calls.map(order => JSON.stringify(order));
    expect(orders[0]).toMatch(/totalScore|total_score/i);
    expect(orders[0]).toMatch(/asc/i);
    expect(orders[1]).toMatch(/totalScore|total_score/i);
    expect(orders[1]).toMatch(/desc/i);
  });

  it('UT-RES004-03: kiểm tra DTO tìm kiếm và phân trang', async () => {
    for (const [input, property, constraint] of [
      [{ minTotalScore: 'abc' }, 'minTotalScore', 'isNumber'],
      [{ sortOrder: 'up' }, 'sortOrder', 'isEnum'],
      [{ page: 0 }, 'page', 'min'],
      [{ limit: 101 }, 'limit', 'max'],
      [{ limit: '1.5' }, 'limit', 'isInt']
    ] as const) {
      const errors = await validate(plainToInstance(ResultSearchDto, input));
      expect(errors.find(e => e.property === property)?.constraints).toHaveProperty(constraint);
    }
    const max = plainToInstance(ResultSearchDto, { maxTotalScore: '9.5' });
    expect(max.maxTotalScore).toBe(9.5);
    expect(await validate(max)).toHaveLength(0);
    for (const [value, expected] of [['0','desc'],['1','asc'],['ASC ','asc']] as const) {
      const dto = plainToInstance(ResultSearchDto, { sortOrder: value });
      expect(dto.sortOrder).toBe(expected);
      expect(await validate(dto)).toHaveLength(0);
    }
    expect(await validate(plainToInstance(ResultSearchDto, { limit: 100 }))).toHaveLength(0);
  });

  it('UT-RES004-04: ánh xạ chi tiết và điểm tổng danh sách', async () => {
    const { prisma, service } = setup();
    prisma.result.findUnique.mockResolvedValueOnce(null);
    await expect(service.getResultById('r-1')).rejects.toThrow(new NotFoundException('Không tìm thấy kết quả '));
    const record = (scoreDetail: unknown, resultId = 'r-1') => ({ resultId, status: 'PUBLISHED', scoreDetail, examAttempt: { studentId: 'st-1', examSession: null, student: null } });
    const detail = { totalScore: 8, essayScores: [{ questionId: 'q1', score: 2 }], reviewerComment: 'Đạt' };
    prisma.result.findUnique.mockResolvedValueOnce(record(detail));
    expect(await service.getResultById('r-1')).toMatchObject({ scoreDetail: detail, examSessionId: null, examSessionCode: null });
    prisma.result.findMany.mockResolvedValue([{totalScore:7},{totalScore:'6.5'},null].map((s,i)=>record(s,'r-'+i)));
    prisma.result.count.mockResolvedValue(3);
    const result = await service.searchResults(plainToInstance(ResultSearchDto, { page: 1, limit: 10 }));
    expect(result.data.map(x=>x.totalScore)).toEqual([7,6.5,null]);
    expect(result.meta.total).toBe(3);
  });
});
