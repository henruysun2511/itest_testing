import { evidence, useSecurityQst, examApi } from "./qst.security.helper";
import { createExamBody } from "@helpers/integration/exam-payload.helper";
import { makeRequest } from "@helpers/integration/http.helper";

const largePayloadEnabled =
  process.env.QST_SECURITY_LARGE_PAYLOAD === "yes" ? it : it.skip;

describe("QST003 - Security: question content validation and safe rendering data", () => {
  const fixture = useSecurityQst();

  it("SEC-QST003-01: active HTML payloads are rejected or stored in an inert form", async () => {
    const f = fixture(),
      log = evidence("SEC-QST003-01");
    try {
      const set = await f.set(),
        body = createExamBody(set.examSetId, `${f.namespace}-xss`, 1);
      body.parsedJson.parts[0].questions[0].questionText =
        "<img src=x onerror=alert(1)>";
      body.parsedJson.parts[0].questions[0].options[0].text =
        "<svg onload=alert(2)>";
      body.parsedJson.parts[0].questionGroups = [
        {
          groupInstruction: "<script>alert(3)</script>",
          questionIndices: [1],
          mediaPlaceholders: [],
        },
      ];
      const res = await f.http("post", examApi).send(body);
      log.observe("ADMIN", "POST", examApi, res);
      if (res.status >= 200 && res.status < 300) {
        const examId = res.body.data.examId;
        f.examIds.push(examId);
        const detail = await f.http("get", `${examApi}/${examId}/detail`);
        log.observe("ADMIN", "GET", "/exams/:examId/detail", detail);
        const serialized = JSON.stringify(detail.body?.data);
        expect(serialized).not.toMatch(/onerror\s*=|onload\s*=|<script/i);
      } else expect([400, 422]).toContain(res.status);
      const persisted = await f.db.exam.findFirst({
        where: { title: body.title },
      });
      if (persisted && !f.examIds.includes(persisted.examId))
        f.examIds.push(persisted.examId);
    } finally {
      log.save();
    }
  });

  it("SEC-QST003-02: malformed question structures and SQL-like indices fail without partial writes", async () => {
    const f = fixture(),
      log = evidence("SEC-QST003-02");
    try {
      const set = await f.set();
      const cases = [
        (title: string) => {
          const b = createExamBody(set.examSetId, title, 1);
          (b.parsedJson as any).parts = "abc";
          return b;
        },
        (title: string) => {
          const b = createExamBody(set.examSetId, title, 1);
          (b.parsedJson.parts[0] as any).questionGroups = {};
          return b;
        },
        (title: string) => {
          const b = createExamBody(set.examSetId, title, 1);
          (b.parsedJson.parts[0].questionGroups[0].questionIndices as any) = [
            "1; DROP TABLE questions",
          ];
          return b;
        },
      ];
      for (const [i, make] of cases.entries()) {
        const body = make(`${f.namespace}-invalid-${i}`),
          before = await f.db.exam.count();
        const res = await f.http("post", examApi).send(body);
        log.observe("TEACHER", "POST", examApi, res);
        expect(res.status).toBeGreaterThanOrEqual(400);
        expect(res.status).toBeLessThan(500);
        expect(await f.db.exam.count()).toBe(before);
        expect(
          await f.db.exam.findFirst({ where: { title: body.title } }),
        ).toBeNull();
      }
    } finally {
      log.save();
    }
  });

  largePayloadEnabled(
    "SEC-QST003-02-large: oversized question payload is bounded without crashing the service",
    async () => {
      const f = fixture(),
        log = evidence("SEC-QST003-02a");
      try {
        const set = await f.set(),
          body = createExamBody(set.examSetId, `${f.namespace}-large`, 5000);
        for (const question of body.parsedJson.parts[0].questions) {
          question.options = Array.from({ length: 50 }, (_, i) => ({
            label: String(i),
            text: "fixture option content",
          }));
        }
        const before = await f.db.exam.count();
        const res = await makeRequest(
          "post",
          examApi,
          await f.token(),
          120000,
          120000,
        ).send(body);
        log.observe("TEACHER", "POST", examApi, res);
        expect(res.status).toBeLessThan(500);
        const persisted = await f.db.exam.findFirst({
          where: { title: body.title },
        });
        if (persisted && !f.examIds.includes(persisted.examId))
          f.examIds.push(persisted.examId);
        expect(await f.db.exam.count()).toBeLessThanOrEqual(before + 1);
      } finally {
        log.save();
      }
    },
    120000,
  );
});
