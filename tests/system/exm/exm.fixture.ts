import { ExmFixture as IntegrationExamFixture } from '../../integration/exm/exm.helper';

/** Discover children of owned sets before cleanup, even after a failed UI assertion. */
export class ExmFixture extends IntegrationExamFixture {
  async cleanup() {
    if (!this.db) return;
    try {
      if (this.setIds.length) {
        const exams = await this.db.exam.findMany({
          where: { examSetId: { in: this.setIds } },
          select: { examId: true, parts: { select: { questionGroup: { select: { questions: { select: { questionId: true } } } } } } },
        });
        this.examIds = [...new Set([...this.examIds, ...exams.map(e => e.examId)])];
        this.questionIds = [...new Set([...this.questionIds, ...exams.flatMap(e => e.parts.flatMap(p => p.questionGroup.flatMap(g => g.questions.map(q => q.questionId))))])];
        const sessions = await this.db.examSession.findMany({ where: { examSetId: { in: this.setIds } }, select: { examSessionId: true } });
        this.sessionIds = [...new Set([...this.sessionIds, ...sessions.map(s => s.examSessionId)])];
      }
    } finally {
      await super.cleanup();
    }
  }
}
