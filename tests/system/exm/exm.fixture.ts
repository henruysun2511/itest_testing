import { SesFixture, answerKey } from '../../integration/ses/ses.helper';
import { ExmFixture as IntegrationExamFixture } from '../../integration/exm/exm.helper';

/** Discover children of owned sets before cleanup, even after a failed UI assertion. */
export class ExmFixture extends IntegrationExamFixture {
  private viewer?: SesFixture;
  private viewedExams = new Set<string>();
  /** Real student view of a saved exam in a dedicated session; no injected editor state. */
  async prepareStudentView(examSetId: string, examId: string) {
    if (!this.setIds.includes(examSetId) || !this.examIds.includes(examId))
      throw new Error('Viewer must reference an owned exam');
    if (!this.viewer) {
      this.viewer = new SesFixture();
      this.viewer.prefix = this.namespace + '-VIEW';
      await this.viewer.init();
    }
    this.viewedExams.add(examId);
    const session = await this.viewer.session(examSetId, undefined, { status: 'IN_PROGRESS', isCameraRequired: false, isLocked: false });
    await this.viewer.register(session.examSessionId, 0);
    return session;
  }
  async cleanup() {
    if (!this.db) return;
    try {
      try {
        if (this.viewer?.redis && this.viewedExams.size) await this.viewer.redis.del(...[...this.viewedExams].map(answerKey));
      } finally { await this.viewer?.cleanup(); }
    } finally {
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
}
