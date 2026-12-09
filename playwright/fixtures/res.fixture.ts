import { expect, test as base } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { environment } from '../../config/environment';
import { ResFixture } from '../../tests/integration/res/res.helper';

class SystemResFixture extends ResFixture {
  override prefix = 'STRES-' + randomUUID().slice(0, 8);

  async submissionExam() {
    const set = await this.set(1);
    const { examId, questionId } = set.exams[0];
    const first = await this.db.question.findUniqueOrThrow({ where: { questionId } });
    const options = [{ label: 'A', text: 'Đáp án A' }, { label: 'B', text: 'Đáp án B' }];
    const questionContent = (number: number) => `Câu kiểm thử RES ${number}`;
    await this.db.question.update({ where: { questionId }, data: { content: questionContent(1), options } });
    await this.db.questionAnswer.update({ where: { questionId }, data: { points: 1 } });
    const questions = [{ questionId, content: questionContent(1) }];
    for (let number = 2; number <= 10; number++) {
      const question = await this.db.question.create({
        data: {
          groupId: first.groupId, questionNumber: number, content: questionContent(number), options,
          answers: { create: { examId, points: 1, correctAnswer: ['A'] } },
        },
      });
      this.questionIds.push(question.questionId);
      questions.push(question);
    }
    return { examId, examSetId: set.examSetId, questions };
  }
}

export const test = base.extend<{ res: SystemResFixture }>({
  res: async ({ context }, use) => {
    const frontend = new URL(environment.frontendUrl);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname) || frontend.port !== '3001') {
      throw new Error('System RES requires the isolated local frontend on port 3001');
    }
    const fixture = new SystemResFixture();
    try {
      await fixture.init();
      await use(fixture);
    } finally {
      try {
        await context.close();
      } finally {
        await fixture.cleanup();
      }
    }
  },
});

export { expect };
