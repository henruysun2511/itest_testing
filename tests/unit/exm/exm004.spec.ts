import { BadRequestException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { ExamStatus, QuestionType } from 'generated/prisma/client';
import { ExamService } from 'modules/exam/services/exam.service';
import { GeminiService } from 'modules/gemini/gemini.service';
import { PDFDocument } from 'pdf-lib';

const mockGenerateContent = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}));

async function createSamplePdfBytes(pageCount: number): Promise<Buffer> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    doc.addPage();
  }
  const bytes = await doc.save();
  return Buffer.from(bytes);
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

describe('EXM004 - Unit Tests (FR-EXM-004: Trích xuất đề thi bằng AI Gemini)', () => {
  const originalFetch = global.fetch;
  let geminiService: GeminiService;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    global.fetch = mockFetch as any;
    mockGenerateContent.mockReset();

    const configService = {
      get: jest.fn().mockReturnValue('test-gemini-api-key'),
    };
    geminiService = new GeminiService(configService as any);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('UT-EXM004-01: generateText từ chối urlPdf rỗng, undefined hoặc null trước khi gọi fetch/Gemini', async () => {
    for (const urlPdf of ['', undefined, null]) {
      await expect(geminiService.generateText('Extract exam', urlPdf as any)).rejects.toThrow(
        new BadRequestException('Không có file PDF'),
      );
    }

    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(GoogleGenAI).toHaveBeenCalled();
  });

  it('UT-EXM004-02: fetchPdf xử lý phản hồi HTTP lỗi và ngoại lệ kết nối, không gọi Gemini', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, statusText: 'Bad Request' });
    await expect(
      geminiService.generateText('Extract exam', 'https://example.com/bad.pdf'),
    ).rejects.toThrow(new BadRequestException('Không thể fetch PDF: Bad Request'));

    mockFetch.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(
      geminiService.generateText('Extract exam', 'https://example.com/down.pdf'),
    ).rejects.toThrow(new TypeError('fetch failed'));

    expect(mockGenerateContent).not.toHaveBeenCalled();
  });

  it('UT-EXM004-03: generateText phân tích JSON từ phản hồi Gemini cho PDF ngắn (< 4 trang)', async () => {
    const pdfBuffer = await createSamplePdfBytes(1);
    mockFetch.mockResolvedValue({
      ok: true,
      arrayBuffer: async () => toArrayBuffer(pdfBuffer),
    });

    mockGenerateContent.mockResolvedValue({
      text:
        '```json\n' +
        JSON.stringify({
          hasParts: false,
          parts: [
            {
              partIndex: 1,
              questions: [
                {
                  questionText: 'Câu 1: 2+2=?',
                  questionType: 'single_choice',
                  options: [
                    { label: 'A', text: '3' },
                    { label: 'B', text: '4' },
                  ],
                },
              ],
              questionGroups: [],
            },
          ],
        }) +
        '\n```',
    });

    const result = (await geminiService.generateText(
      'Extract exam',
      'https://example.com/short.pdf',
    )) as any;

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(result.parts).toHaveLength(1);
    expect(result.parts[0].questions[0]).toMatchObject({
      questionNumber: 1,
      questionText: 'Câu 1: 2+2=?',
      questionType: 'single_choice',
      options: [
        { label: 'A', text: '3' },
        { label: 'B', text: '4' },
      ],
    });
  });

  it('UT-EXM004-04: getChunkStrategy và createPdfChunksWithOverlap chia đoạn đúng theo ngưỡng trang và overlap', async () => {
    expect((geminiService as any).getChunkStrategy(4)).toEqual({ chunkSize: 3, parallelLimit: 2 });
    expect((geminiService as any).getChunkStrategy(10)).toEqual({ chunkSize: 6, parallelLimit: 2 });
    expect((geminiService as any).getChunkStrategy(16)).toEqual({ chunkSize: 7, parallelLimit: 3 });
    expect((geminiService as any).getChunkStrategy(28)).toEqual({ chunkSize: 8, parallelLimit: 4 });
    expect((geminiService as any).getChunkStrategy(40)).toEqual({ chunkSize: 9, parallelLimit: 5 });
    expect((geminiService as any).getChunkStrategy(60)).toEqual({ chunkSize: 11, parallelLimit: 6 });

    const pdf4 = await createSamplePdfBytes(4);
    const chunks4 = await (geminiService as any).createPdfChunksWithOverlap(pdf4, 3, 1);
    expect(chunks4.map((c: any) => [c.startPage, c.endPage])).toEqual([
      [1, 3],
      [3, 4],
    ]);

    const pdf10 = await createSamplePdfBytes(10);
    const chunks10 = await (geminiService as any).createPdfChunksWithOverlap(pdf10, 6, 1);
    expect(chunks10.map((c: any) => [c.startPage, c.endPage])).toEqual([
      [1, 6],
      [6, 10],
    ]);

    const pdf16 = await createSamplePdfBytes(16);
    const chunks16 = await (geminiService as any).createPdfChunksWithOverlap(pdf16, 7, 1);
    expect(chunks16).toHaveLength(3);
    expect(chunks16[0].startPage).toBe(1);
    expect(chunks16[chunks16.length - 1].endPage).toBe(16);

    const pdf60 = await createSamplePdfBytes(60);
    const chunks60 = await (geminiService as any).createPdfChunksWithOverlap(pdf60, 11, 1);
    expect(chunks60).toHaveLength(6);
    expect(chunks60[0].startPage).toBe(1);
    expect(chunks60[chunks60.length - 1].endPage).toBe(60);
  });

  it('UT-EXM004-05: mergeExamPayloads gộp các đoạn PDF, loại câu hỏi trùng và hợp nhất nhóm có cùng hướng dẫn', () => {
    const chunk1 = {
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          questionGroups: [{ groupInstruction: 'Read the passage...', questionIndices: [4, 5, 6] }],
          questions: [1, 2, 3, 4, 5, 6].map((n) => ({
            questionNumber: n,
            questionText: `Question ${n}`,
          })),
        },
      ],
    };

    const chunk2 = {
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          questionGroups: [{ groupInstruction: 'Read the passage...', questionIndices: [6, 7] }],
          questions: [6, 7, 8, 9, 10].map((n) => ({
            questionNumber: n,
            questionText: `Question ${n}${n === 6 ? ' duplicate' : ''}`,
          })),
        },
      ],
    };

    const merged = (geminiService as any).mergeExamPayloads([chunk1, chunk2]);

    expect(merged.hasParts).toBe(false);
    expect(merged.parts).toHaveLength(1);
    expect(merged.parts[0].questions.map((q: any) => q.questionNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(merged.parts[0].questions.find((q: any) => q.questionNumber === 6).questionText).toBe(
      'Question 6',
    );
    expect(merged.parts[0].questionGroups).toHaveLength(1);
    expect(merged.parts[0].questionGroups[0].questionIndices).toEqual([4, 5, 6, 7]);
  });

  it('UT-EXM004-06: generateText từ chối văn bản không phải JSON, JSON thiếu cấu trúc parts, undefined và lỗi 503 từ Gemini', async () => {
    const pdfBuffer = await createSamplePdfBytes(1);
    mockFetch.mockResolvedValue({
      ok: true,
      arrayBuffer: async () => toArrayBuffer(pdfBuffer),
    });

    mockGenerateContent.mockResolvedValueOnce({ text: 'Xin lỗi, tôi không đọc được tệp' });
    await expect(
      geminiService.generateText('Extract', 'https://example.com/1.pdf'),
    ).rejects.toThrow();

    mockGenerateContent.mockResolvedValueOnce({ text: '{"foo":1}' });
    await expect(
      geminiService.generateText('Extract', 'https://example.com/2.pdf'),
    ).rejects.toThrow();

    mockGenerateContent.mockResolvedValueOnce({ text: undefined });
    await expect(
      geminiService.generateText('Extract', 'https://example.com/3.pdf'),
    ).rejects.toThrow();

    const apiError = Object.assign(new Error('UNAVAILABLE'), { status: 503 });
    mockGenerateContent.mockRejectedValue(apiError);
    await expect(
      geminiService.generateText('Extract', 'https://example.com/4.pdf'),
    ).rejects.toMatchObject({ status: 503, message: 'Dịch vụ phân tích đề đang bận, vui lòng thử lại' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(9);
  }, 15000);

  it('UT-EXM004-07: Từ chối HTML, PDF bị cắt 50% và PDF mã hóa mật khẩu trước khi gọi Gemini', async () => {
    const validPdf = await createSamplePdfBytes(2);
    const truncatedPdf = validPdf.subarray(0, Math.floor(validPdf.length / 2));
    const encryptedPdf = Buffer.from(
      '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n3 0 obj\n<< /Filter /Standard /V 2 /R 3 /O (abc) /U (abc) /P -4 >>\nendobj\ntrailer\n<< /Root 1 0 R /Encrypt 3 0 R >>\n%%EOF',
    );

    const invalidPayloads = [
      Buffer.from('<html>Not found</html>'),
      truncatedPdf,
      encryptedPdf,
    ];

    for (const buf of invalidPayloads) {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => toArrayBuffer(buf),
      });
      await expect(
        geminiService.generateText('Extract', 'https://example.com/broken.pdf'),
      ).rejects.toThrow();
    }

    expect(mockGenerateContent).not.toHaveBeenCalled();
  });

  it('UT-EXM004-08: ExamService.create giữ loại câu hỏi hợp lệ trong nhóm mặc định và từ chối loại sai/thiếu theo BR-QST-002-04', async () => {
    const accountService = { getRoleNameByAccountId: jest.fn().mockResolvedValue('ADMIN') };
    const tx = {
      examSet: { findUnique: jest.fn().mockResolvedValue({ examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe' }) },
      exam: { create: jest.fn().mockResolvedValue({ examId: 'exam-1', status: ExamStatus.ACCEPTED }) },
      part: { create: jest.fn().mockResolvedValue({ partId: 'part-1' }) },
      questionGroup: { create: jest.fn().mockResolvedValue({ groupId: 'group-1' }) },
      question: { createManyAndReturn: jest.fn().mockResolvedValue([{ questionId: 'qid-1' }]) },
      questionAnswer: { upsert: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
    };
    const examService = new ExamService(
      {} as any,
      accountService as any,
      {} as any,
      {} as any,
      {} as any,
      prisma as any,
      {} as any,
    );

    // Dữ liệu hợp lệ không có group -> tạo nhóm mặc định và giữ nguyên SINGLE_CHOICE
    const validDto = {
      title: 'Đề AI hợp lệ',
      objectKey: 'exams/ai-valid.pdf',
      examSetId: '481f52ca-51b3-4244-a285-eb3d6b3982fe',
      examCodes: ['101'],
      hasEssay: false,
      parsedJson: {
        hasParts: false,
        parts: [
          {
            partIndex: 1,
            partTitle: 'DEFAULT',
            partDescription: null,
            questionType: 'SINGLE_CHOICE',
            mediaPlaceholders: [],
            questionGroups: [],
            questions: [
              {
                questionIndex: 1,
                questionNumber: 1,
                questionText: 'Q1',
                questionType: 'SINGLE_CHOICE',
                options: [{ label: 'A', text: '1' }],
              },
            ],
          },
        ],
      },
      answers: [],
    };

    await examService.create(validDto as any, 'acc-admin');
    expect(tx.questionGroup.create).toHaveBeenCalledWith({
      data: { partId: 'part-1', instruction: '', groupIndex: 1 },
    });
    expect(tx.question.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          questionType: QuestionType.SINGLE_CHOICE,
        }),
      ],
    });

    // Các loại ngoài enum hoặc thiếu (FILL_IN_BLANK, MATCHING, undefined) không được âm thầm ghi thành MULTIPLE_CHOICE
    for (const badType of ['FILL_IN_BLANK', 'MATCHING', undefined]) {
      tx.question.createManyAndReturn.mockClear();
      const badDto = {
        ...validDto,
        title: `Đề lỗi ${String(badType)}`,
        parsedJson: {
          hasParts: false,
          parts: [
            {
              partIndex: 1,
              partTitle: 'DEFAULT',
              partDescription: null,
              questionType: 'SINGLE_CHOICE',
              mediaPlaceholders: [],
              questionGroups: [],
              questions: [
                {
                  questionIndex: 1,
                  questionNumber: 1,
                  questionText: 'Q1',
                  questionType: badType as any,
                  options: [],
                },
              ],
            },
          ],
        },
      };

      await expect(examService.create(badDto as any, 'acc-admin')).rejects.toThrow(
        BadRequestException,
      );
      expect(tx.question.createManyAndReturn).not.toHaveBeenCalled();
    }
  });

  it('UT-EXM004-09: mergeExamPayloads loại câu trùng ở vùng chồng lấn và postProcessPayload từ chối payload thiếu/sai parts', () => {
    const chunk1 = {
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          questionGroups: [{ groupInstruction: 'Passage', questionIndices: [1, 2] }],
          questions: [
            { questionNumber: 1, questionText: 'Câu 1: Nội dung gốc' },
            { questionNumber: 2, questionText: 'Câu 2: Nội dung' },
          ],
        },
      ],
    };
    const chunk2 = {
      hasParts: false,
      parts: [
        {
          partIndex: 1,
          questionGroups: [{ groupInstruction: 'Passage', questionIndices: [1] }],
          questions: [
            { questionNumber: 1, questionText: 'Câu 1: Nội dung gốc' },
            { questionNumber: 3, questionText: 'Câu 3: Nội dung' },
          ],
        },
      ],
    };

    const merged = (geminiService as any).mergeExamPayloads([chunk1, chunk2]);
    const processed = (geminiService as any).postProcessPayload(merged);

    expect(processed.parts[0].questions.map((q: any) => q.questionNumber)).toEqual([1, 2, 3]);
    expect(processed.parts[0].questionGroups).toHaveLength(1);
    expect(processed.parts[0].questionGroups[0].questionIndices).toEqual([1, 2, 3]);

    // Trường hợp B: thiếu parts hoặc parts không phải mảng hợp lệ phải bị từ chối
    expect(() =>
      (geminiService as any).postProcessPayload({ hasParts: false }),
    ).toThrow();
    expect(() =>
      (geminiService as any).postProcessPayload({ hasParts: true, parts: 'invalid' }),
    ).toThrow();
  });
});
