import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { authorizationDenied } from "@helpers/security/assertion.helper";
import { evidence, useSecurityExm, api } from "./exm.security.helper";

describe("EXM001 - Security: exam set authorization and input handling", () => {
  const fixture = useSecurityExm();

  it("SEC-EXM001-01: student cannot create, update, or delete exam sets", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM001-01");
    try {
      const set = await f.set();
      const before = await f.db.examSet.findUniqueOrThrow({
        where: { examSetId: set.examSetId },
      });
      const post = await f
        .http("post", api, SEED_ACCOUNTS.STUDENT_1)
        .send({ name: `${f.namespace}-student`, courseId: f.courseId });
      const put = await f
        .http("put", `${api}/${set.examSetId}`, SEED_ACCOUNTS.STUDENT_1)
        .send({ name: `${f.namespace}-changed` });
      const del = await f.http(
        "delete",
        `${api}/${set.examSetId}`,
        SEED_ACCOUNTS.STUDENT_1,
      );
      log.observe("STUDENT", "POST", api, post);
      log.observe("STUDENT", "PUT", api + "/:examSetId", put);
      log.observe("STUDENT", "DELETE", api + "/:examSetId", del);
      for (const res of [post, put, del]) authorizationDenied(res);
      expect(
        await f.db.examSet.findUniqueOrThrow({
          where: { examSetId: set.examSetId },
        }),
      ).toEqual(before);
      expect(
        await f.db.examSet.count({ where: { name: `${f.namespace}-student` } }),
      ).toBe(0);
    } finally {
      log.save();
    }
  });

  it("SEC-EXM001-02: teacher supplied approval and owner fields do not elevate a new set", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM001-02");
    try {
      const name = `${f.namespace}-teacher-spoof`;
      const res = await f.http("post", api, SEED_ACCOUNTS.TEACHER_1).send({
        name,
        courseId: f.courseId,
        status: "APPROVED",
        createdBy: f.adminId,
        deletedAt: null,
      });
      log.observe("TEACHER", "POST", api, res);
      if (res.status >= 200 && res.status < 300 && res.body?.data?.examSetId)
        f.setIds.push(res.body.data.examSetId);
      expect(res.status).toBe(400);
      expect(res.body?.success).toBe(false);
      const rejected = await f.db.examSet.findFirst({ where: { name } });
      if (rejected) f.setIds.push(rejected.examSetId);
      expect(rejected).toBeNull();
      const validName = name + '-valid';
      const positive = await f.http('post', api, SEED_ACCOUNTS.TEACHER_1).send({ name:validName, courseId:f.courseId });
      expect(positive.status).toBe(201);
      const saved = await f.db.examSet.findFirst({ where: { name:validName } });
      expect(saved).not.toBeNull();
      if (saved) {
        if (!f.setIds.includes(saved.examSetId)) f.setIds.push(saved.examSetId);
        expect(saved.status).toBe("PENDING");
        expect(saved.createdBy).toBe(
          (
            await f.db.account.findUniqueOrThrow({
              where: { username: SEED_ACCOUNTS.TEACHER_1 },
            })
          ).accountId,
        );
      }
    } finally {
      log.save();
    }
  });

  it("SEC-EXM001-03: search and sort injection is treated as data", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM001-03");
    try {
      const set = await f.set();
      const count = await f.db.examSet.count();
      for (const query of [
        { search: "' OR 1=1 --" },
        { search: '{"$ne":null}' },
        { search: "<script>alert(1)</script>" },
      ]) {
        const res = await f
          .http("get", api)
          .query({ ...query, page: 1, limit: 10 });
        log.observe("ADMIN", "GET", api, res);
        expect(res.status).toBeLessThan(500);
        expect(await f.db.examSet.count()).toBe(count);
      }
      const invalidSort = await f.http("get", api).query({
        sortBy: "createdAt;DROP TABLE exam_sets",
        page: 1,
        limit: 10,
      });
      log.observe("ADMIN", "GET", api, invalidSort);
      expect(invalidSort.status).toBe(400);
      expect(
        await f.db.examSet.findUnique({ where: { examSetId: set.examSetId } }),
      ).not.toBeNull();
    } finally {
      log.save();
    }
  });

  it("SEC-EXM001-04: forged and malformed tokens cannot create an exam set", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM001-04");
    try {
      const before = await f.db.examSet.count();
      for (const [index, token] of [
        "not.a.jwt",
        "eyJhbGciOiJub25lIn0.eyJyb2xlTmFtZSI6IkFETUlOIn0.",
      ].entries()) {
        const name = `${f.namespace}-forged-${index}`;
        const res = await (await import("@helpers/integration/http.helper"))
          .makeRequest("post", api, token)
          .send({ name, courseId: f.courseId });
        log.observeHttp(
          "STUDENT",
          "POST",
          api,
          res.status,
          typeof res.body?.success === "boolean" ? res.body.success : null,
          res.body?.data != null,
        );
        expect([401, 403]).toContain(res.status);
        const row = await f.db.examSet.findFirst({ where: { name } });
        if (row && !f.setIds.includes(row.examSetId))
          f.setIds.push(row.examSetId);
      }
      expect(await f.db.examSet.count()).toBe(before);
    } finally {
      log.save();
    }
  });
});
