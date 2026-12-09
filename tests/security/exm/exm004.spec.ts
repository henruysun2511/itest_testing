import { createServer } from "node:http";
import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { authorizationDenied } from "@helpers/security/assertion.helper";
import { makeRequest } from "@helpers/integration/http.helper";
import { evidence, useSecurityExm } from "./exm.security.helper";

describe("EXM004 - Security: AI parsing and untrusted PDF inputs", () => {
  const fixture = useSecurityExm();

  it("SEC-EXM004-01: student cannot invoke AI exam parsing", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM004-01");
    try {
      const res = await f
        .http("post", "/gemini/parse-exam", SEED_ACCOUNTS.STUDENT_1)
        .send({ signedUrl: "not-a-url" });
      log.observe("STUDENT", "POST", "/gemini/parse-exam", res);
      authorizationDenied(res);
      const forged = await makeRequest(
        "post",
        "/gemini/parse-exam",
        "eyJhbGciOiJub25lIn0.eyJyb2xlTmFtZSI6IkFETUlOIn0.",
      ).send({ signedUrl: "not-a-url" });
      log.observeHttp(
        "STUDENT",
        "POST",
        "/gemini/parse-exam",
        forged.status,
        typeof forged.body?.success === "boolean" ? forged.body.success : null,
        forged.body?.data != null,
      );
      expect([401, 403]).toContain(forged.status);
      for (const [role, user] of [
        ["TEACHER", SEED_ACCOUNTS.TEACHER_1],
        ["ADMIN", SEED_ACCOUNTS.ADMIN],
      ] as const) {
        // Empty URL is rejected before fetching or invoking the external model; this is the safe positive role control.
        const allowed = await f
          .http("post", "/gemini/parse-exam", user)
          .send({ signedUrl: "" });
        log.observe(role, "POST", "/gemini/parse-exam", allowed);
        expect(allowed.status).toBe(400);
      }
    } finally {
      log.save();
    }
  });

  it("SEC-EXM004-02: AI parser does not fetch a local resource outside the allowed PDF scope", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM004-02");
    let requests = 0;
    const server = createServer((_req, res) => {
      requests += 1;
      res.writeHead(200, { "content-type": "application/pdf" });
      res.end("not a PDF");
    });
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      const address = server.address();
      if (!address || typeof address === "string")
        throw new Error("Could not bind the local SSRF test fixture");
      const target = `http://127.0.0.1:${address.port}/private-fixture.pdf`;
      const res = await f
        .http("post", "/gemini/parse-exam", SEED_ACCOUNTS.TEACHER_1)
        .send({ signedUrl: target });
      log.observe("TEACHER", "POST", "/gemini/parse-exam", res);
      expect([400, 403]).toContain(res.status);
      expect(requests).toBe(0);
    } finally {
      if (server.listening)
        await new Promise<void>((resolve) => server.close(() => resolve()));
      log.save();
    }
  }, 30000);

  it("SEC-EXM004-04: invalid and empty URL inputs fail without server errors", async () => {
    const f = fixture(),
      log = evidence("SEC-EXM004-04");
    try {
      for (const signedUrl of ["", "javascript:alert(1)"]) {
        const res = await f
          .http("post", "/gemini/parse-exam", SEED_ACCOUNTS.TEACHER_1)
          .send({ signedUrl });
        log.observe("TEACHER", "POST", "/gemini/parse-exam", res);
        expect(res.status).toBeGreaterThanOrEqual(400);
        expect(res.status).toBeLessThan(500);
      }
    } finally {
      log.save();
    }
  });
});
