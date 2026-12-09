import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { authorizationDenied } from "@helpers/security/assertion.helper";
import { evidence, useSecurityExm } from "./exm.security.helper";

const storageSecurityEnabled =
  process.env.EXM_STORAGE_SECURITY === "yes" ? it : it.skip;

describe("EXM002 - Security: exam PDF access and storage", () => {
  const fixture = useSecurityExm();

  it("SEC-EXM002-01: student cannot request a signed URL for a private exam PDF", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM002-01");
    try {
      const res = await f
        .http("post", "/storage/signed-url", SEED_ACCOUNTS.STUDENT_1)
        .send({
          filePath: "exams/private.pdf",
          bucket: "exams",
          expiresIn: 999999,
        });
      log.observe("STUDENT", "POST", "/storage/signed-url", res);
      authorizationDenied(res);
      expect(res.body?.data).toBeFalsy();
    } finally {
      log.save();
    }
  });

  storageSecurityEnabled(
    "SEC-EXM002-02: student cannot delete an exam file or traverse the storage path",
    async () => {
      const f = fixture(),
        log = evidence("SEC-EXM002-02");
      try {
        const disposable = process.env.EXM_SECURITY_DISPOSABLE_FILE_PATH;
        if (!disposable)
          throw new Error(
            "Set EXM_SECURITY_DISPOSABLE_FILE_PATH to a disposable PDF in the local test bucket",
          );
        for (const filePath of [
          disposable,
          "../student_answer/security-fixture.pdf",
        ]) {
          const res = await f
            .http("delete", "/storage/exam-pdf", SEED_ACCOUNTS.STUDENT_1)
            .send({ filePath });
          log.observe("STUDENT", "DELETE", "/storage/exam-pdf", res);
          authorizationDenied(res);
        }
      } finally {
        log.save();
      }
    },
  );

  storageSecurityEnabled(
    "SEC-EXM002-03: upload rejects spoofed PDF content and executable content named as PDF",
    async () => {
      const f = fixture(),
        log = evidence("SEC-EXM002-03");
      const uploadedPaths: string[] = [];
      try {
        const cases = [
          {
            name: "payload.pdf",
            type: "application/pdf",
            bytes: Buffer.from("<html><script>alert(1)</script></html>"),
          },
          {
            name: "renamed.pdf",
            type: "application/pdf",
            bytes: Buffer.from("MZ\u0000\u0000executable fixture"),
          },
        ];
        for (const file of cases) {
          const res = await f
            .http("post", "/storage/exam-pdf-exams", SEED_ACCOUNTS.TEACHER_1)
            .attach("file", file.bytes, {
              filename: file.name,
              contentType: file.type,
            });
          log.observe("TEACHER", "POST", "/storage/exam-pdf-exams", res);
          if (typeof res.body?.data?.objectKey === "string")
            uploadedPaths.push(res.body.data.objectKey);
          expect(res.status).toBeGreaterThanOrEqual(400);
          expect(res.status).toBeLessThan(500);
        }
      } finally {
        for (const filePath of uploadedPaths)
          await f
            .http("delete", "/storage/exam-pdf", SEED_ACCOUNTS.ADMIN)
            .send({ filePath });
        log.save();
      }
    },
    60000,
  );

  it("SEC-EXM002-04: student exam-list access is scoped and malformed identifiers are rejected safely", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM002-04");
    try {
      const set = await f.set();
      await f.exam(set.examSetId);
      const res = await f
        .http(
          "get",
          `/exams/exam-set/${set.examSetId}`,
          SEED_ACCOUNTS.STUDENT_1,
        )
        .query({ page: 1, limit: 10 });
      log.observe("STUDENT", "GET", "/exams/exam-set/:examSetId", res);
      authorizationDenied(res);
      const malformed = await f
        .http("get", `/exams/exam-set/${encodeURIComponent("' OR '1'='1")}`)
        .query({ search: "%00", page: 1, limit: 10 });
      log.observe("ADMIN", "GET", "/exams/exam-set/:examSetId", malformed);
      expect([400, 404]).toContain(malformed.status);
      expect(
        await f.db.examSet.findUnique({ where: { examSetId: set.examSetId } }),
      ).not.toBeNull();
    } finally {
      log.save();
    }
  });
});
