import { randomUUID } from "node:crypto";
import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { makeRequest } from "@helpers/integration/http.helper";
import {
  createOtherStudentAttempt,
  evidence,
} from "../exm/exm.security.helper";
import { useSecurityQst } from "./qst.security.helper";

describe("QST001 - Security: exam and question data access", () => {
  const fixture = useSecurityQst();

  it("SEC-QST001-01: student-facing detail never returns answer keys or grading points", async () => {
    const f = fixture(),
      log = evidence("SEC-QST001-01");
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
        expect(JSON.stringify(res.body?.data)).not.toMatch(
          /correctAnswer|questionAnswer|"points"/i,
        );
      } else expect([401, 403, 404]).toContain(res.status);
    } finally {
      log.save();
    }
  });

  it("SEC-QST001-02: another student’s or fabricated attempt ID cannot retrieve exam content", async () => {
    const f = fixture(),
      log = evidence("SEC-QST001-02");
    try {
      const set = await f.set(),
        { exam } = await f.exam(set.examSetId);
      const otherAttempt = await createOtherStudentAttempt(f, exam.examId);
      const res = await makeRequest(
        "get",
        "/exams/exam-content",
        await f.token(SEED_ACCOUNTS.STUDENT_1),
      ).send({
        examAttemptId: otherAttempt.examAttemptId,
        examId: exam.examId,
      });
      log.observeHttp(
        "STUDENT",
        "GET",
        "/exams/exam-content",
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

  it("SEC-QST001-03: absent and malformed bearer tokens are rejected", async () => {
    const f = fixture(),
      log = evidence("SEC-QST001-03");
    try {
      const set = await f.set(),
        { exam } = await f.exam(set.examSetId);
      for (const token of [undefined, "bad.token.value"]) {
        const res = await makeRequest(
          "get",
          `/exams/${exam.examId}/detail`,
          token,
        );
        log.observeHttp(
          "STUDENT",
          "GET",
          "/exams/:examId/detail",
          res.status,
          typeof res.body?.success === "boolean" ? res.body.success : null,
          res.body?.data != null,
        );
        expect([401, 403]).toContain(res.status);
      }
    } finally {
      log.save();
    }
  });

  it("SEC-QST001-04: malformed exam identifiers do not expose data or cause server errors", async () => {
    const f = fixture(),
      log = evidence("SEC-QST001-04");
    try {
      for (const id of ["' OR '1'='1", randomUUID()]) {
        const res = await f.http(
          "get",
          `/exams/${encodeURIComponent(id)}/detail`,
        );
        log.observe("ADMIN", "GET", "/exams/:examId/detail", res);
        expect(res.status).toBeLessThan(500);
        if (res.status >= 200 && res.status < 300)
          expect(JSON.stringify(res.body?.data)).not.toMatch(
            /correctAnswer|questionAnswer|"points"/i,
          );
        else expect([400, 404]).toContain(res.status);
      }
    } finally {
      log.save();
    }
  });
});
