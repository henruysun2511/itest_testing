import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { authorizationDenied } from "@helpers/security/assertion.helper";
import { createExamBody } from "@helpers/integration/exam-payload.helper";
import { evidence, useSecurityQst, examApi } from "./qst.security.helper";

describe("QST002 - Security: exam creation, review, and mass assignment", () => {
  const fixture = useSecurityQst();

  it("SEC-QST002-01: only authorized roles can create exams; teacher exams stay pending", async () => {
    const f = fixture(),
      log = evidence("SEC-QST002-01");
    try {
      const set = await f.set();
      const studentBody = createExamBody(
        set.examSetId,
        `${f.namespace}-student-denied`,
        1,
      );
      const student = await f
        .http("post", examApi, SEED_ACCOUNTS.STUDENT_1)
        .send(studentBody);
      log.observe("STUDENT", "POST", examApi, student);
      authorizationDenied(student);
      const teacherBody = createExamBody(
        set.examSetId,
        `${f.namespace}-teacher-pending`,
        1,
      );
      const teacher = await f
        .http("post", examApi, SEED_ACCOUNTS.TEACHER_1)
        .send(teacherBody);
      log.observe("TEACHER", "POST", examApi, teacher);
      const teacherExam = await f.db.exam.findFirst({
        where: { title: teacherBody.title },
      });
      expect(teacherExam).not.toBeNull();
      if (teacherExam) {
        f.examIds.push(teacherExam.examId);
        expect(teacherExam.status).toBe("PENDING");
      }
      const adminBody = createExamBody(
        set.examSetId,
        `${f.namespace}-admin-approved`,
        1,
      );
      const admin = await f.http("post", examApi).send(adminBody);
      log.observe("ADMIN", "POST", examApi, admin);
      const adminExam = await f.db.exam.findFirst({
        where: { title: adminBody.title },
      });
      expect(adminExam).not.toBeNull();
      if (adminExam) {
        f.examIds.push(adminExam.examId);
        expect(adminExam.status).toBe("ACCEPTED");
      }
    } finally {
      log.save();
    }
  });

  it("SEC-QST002-02: student and teacher cannot approve a pending exam", async () => {
    const f = fixture(),
      log = evidence("SEC-QST002-02");
    try {
      const set = await f.set(),
        { exam } = await f.exam(set.examSetId, `${f.namespace}-pending`, {
          status: "PENDING",
        });
      for (const [role, user] of [
        ["STUDENT", SEED_ACCOUNTS.STUDENT_1],
        ["TEACHER", SEED_ACCOUNTS.TEACHER_1],
      ] as const) {
        const res = await f
          .http("patch", `${examApi}/${exam.examId}`, user)
          .send({ status: "ACCEPTED" });
        log.observe(role, "PATCH", examApi + "/:examId", res);
        authorizationDenied(res);
        expect(
          await f.db.exam.findUniqueOrThrow({ where: { examId: exam.examId } }),
        ).toMatchObject({ status: "PENDING" });
      }
      const forged = await (await import("@helpers/integration/http.helper"))
        .makeRequest("patch", `${examApi}/${exam.examId}`, "bad.jwt.token")
        .send({ status: "ACCEPTED" });
      log.observeHttp(
        "TEACHER",
        "PATCH",
        examApi + "/:examId",
        forged.status,
        typeof forged.body?.success === "boolean" ? forged.body.success : null,
        forged.body?.data != null,
      );
      expect([401, 403]).toContain(forged.status);
      const admin = await f
        .http("patch", `${examApi}/${exam.examId}`)
        .send({ status: "ACCEPTED" });
      log.observe("ADMIN", "PATCH", examApi + "/:examId", admin);
      expect(admin.status).toBeGreaterThanOrEqual(200);
      expect(admin.status).toBeLessThan(300);
      expect(
        await f.db.exam.findUniqueOrThrow({ where: { examId: exam.examId } }),
      ).toMatchObject({ status: "ACCEPTED" });
    } finally {
      log.save();
    }
  });

  it("SEC-QST002-03: teacher cannot set approved status, creator, or deletion fields on create", async () => {
    const f = fixture(),
      log = evidence("SEC-QST002-03");
    try {
      const set = await f.set();
      const body: any = {
        ...createExamBody(set.examSetId, `${f.namespace}-mass-assignment`, 1),
        status: "ACCEPTED",
        createdBy: f.adminId,
        deletedAt: new Date().toISOString(),
      };
      const res = await f
        .http("post", examApi, SEED_ACCOUNTS.TEACHER_1)
        .send(body);
      log.observe("TEACHER", "POST", examApi, res);
      const created = await f.db.exam.findFirst({
        where: { title: body.title },
      });
      // Global DTO pipe forbids unknown fields rather than silently accepting them.
      // Check denial and then prove that legitimate teacher creation still works.
      expect(res.status).toBe(400);
      expect(res.body?.success).toBe(false);
      expect(created).toBeNull();
      const clean = createExamBody(set.examSetId, `${f.namespace}-mass-valid`, 1);
      const positive = await f.http('post', examApi, SEED_ACCOUNTS.TEACHER_1).send(clean);
      expect(positive.status).toBe(201);
      const valid = await f.db.exam.findFirstOrThrow({where:{title:clean.title}});
      f.examIds.push(valid.examId);
      expect(valid).toMatchObject({status:'PENDING',deletedAt:null});
      expect(valid.createdBy).toBe((await f.db.account.findUniqueOrThrow({where:{username:SEED_ACCOUNTS.TEACHER_1}})).accountId);
      if (created) {
        f.examIds.push(created.examId);
        expect(created).toMatchObject({
          status: "PENDING",
          createdBy: expect.not.stringMatching(/^$/),
          deletedAt: null,
        });
        expect(created.createdBy).not.toBe(f.adminId);
      }
    } finally {
      log.save();
    }
  });

  it("SEC-QST002-04: malformed parsed JSON is rejected without a partial exam row", async () => {
    const f = fixture(),
      log = evidence("SEC-QST002-04");
    try {
      const set = await f.set(),
        body = createExamBody(set.examSetId, `${f.namespace}-bad-json`, 1);
      body.parsedJson = JSON.parse(
        '{"__proto__":{"isAdmin":true},"parts":"abc"}',
      );
      const before = await f.db.exam.count();
      const res = await f.http("post", examApi).send(body);
      log.observe("ADMIN", "POST", examApi, res);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
      expect(await f.db.exam.count()).toBe(before);
      expect(
        await f.db.exam.findFirst({ where: { title: body.title } }),
      ).toBeNull();
    } finally {
      log.save();
    }
  });
});
