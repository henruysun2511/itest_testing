import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { authorized } from "@helpers/security/assertion.helper";
import { makeRequest } from "@helpers/integration/http.helper";
import {
  createOtherStudentAttempt,
  evidence,
  useSecurityExm,
} from "./exm.security.helper";

describe("EXM003 - Security: exam content and answer disclosure", () => {
  const fixture = useSecurityExm();

  it("SEC-EXM003-01: student cannot use an invalid attempt to retrieve protected content", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM003-01");
    try {
      const set = await f.set(),
        { exam } = await f.exam(set.examSetId);
      const detail = await f.http(
        "get",
        `/exams/${exam.examId}/detail`,
        SEED_ACCOUNTS.STUDENT_1,
      );
      const content = await makeRequest(
        "get",
        "/exams/exam-content",
        await f.token(SEED_ACCOUNTS.STUDENT_1),
      ).send({ examAttemptId: "invalid-attempt", examId: exam.examId });
      log.observe("STUDENT", "GET", "/exams/:examId/detail", detail);
      log.observeHttp(
        "STUDENT",
        "GET",
        "/exams/exam-content",
        content.status,
        typeof content.body?.success === "boolean"
          ? content.body.success
          : null,
        content.body?.data != null,
      );
      expect([400, 401, 403, 404]).toContain(content.status);
      if (detail.status >= 200 && detail.status < 300) {
        const data = authorized(detail);
        expect(JSON.stringify(data)).not.toMatch(
          /correctAnswer|questionAnswer|"points"/i,
        );
      }
    } finally {
      log.save();
    }
  });

  it("SEC-EXM003-02: student-facing exam detail omits answer keys and scores", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM003-02");
    try {
      const set = await f.set(),
        { exam } = await f.exam(set.examSetId);
      const res = await f.http(
        "get",
        `/exams/${exam.examId}/detail`,
        SEED_ACCOUNTS.STUDENT_1,
      );
      log.observe("STUDENT", "GET", "/exams/:examId/detail", res);
      if (res.status >= 200 && res.status < 300) {
        const body = JSON.stringify(authorized(res));
        expect(body).not.toMatch(/correctAnswer|questionAnswer|"points"/i);
      }
    } finally {
      log.save();
    }
  });

  it("SEC-EXM003-03: an unrelated attempt identifier does not unlock another attempt’s content", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM003-03");
    try {
      const set = await f.set(),
        { exam } = await f.exam(set.examSetId);
      const otherAttempt = await createOtherStudentAttempt(f, exam.examId);
      const route = "/exams/exam-content";
      const res = await makeRequest(
        "get",
        route,
        await f.token(SEED_ACCOUNTS.STUDENT_1),
      ).send({
        examAttemptId: otherAttempt.examAttemptId,
        examId: exam.examId,
      });
      log.observeHttp(
        "STUDENT",
        "GET",
        route,
        res.status,
        typeof res.body?.success === "boolean" ? res.body.success : null,
        res.body?.data != null,
      );
      expect([401, 403, 404]).toContain(res.status);
      expect(res.body?.data ?? null).toBeNull();
    } finally {
      log.save();
    }
  });
});
