import { evidence, useSecurityQst, examApi } from "./qst.security.helper";
import { createExamBody } from "@helpers/integration/exam-payload.helper";
import { makeRequest } from "@helpers/integration/http.helper";

const largePayloadEnabled =
  process.env.QST_SECURITY_LARGE_PAYLOAD === "yes" ? it : it.skip;

describe("QST003 - Security: optional large payload", () => {
  const fixture = useSecurityQst();

  largePayloadEnabled(
    "SEC-QST003-02a: oversized question payload is bounded without crashing the service",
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
