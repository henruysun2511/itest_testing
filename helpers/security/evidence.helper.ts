import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Response } from "supertest";

type Role =
  | "ADMIN"
  | "STUDENT"
  | "TEACHER"
  | "UNASSIGNED_TEACHER"
  | "UNAUTHENTICATED";
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Check = {
  role: Role;
  method: Method;
  route: string;
  status: number;
  success: boolean | null;
  hasData: boolean;
  unchanged?: boolean;
  count?: number;
  eventReceived?: boolean;
};

/** Allowlist only: never persist tokens, cookies, raw bodies, IDs, PII or secrets. */
export class SecurityEvidence {
  private readonly checks: Check[] = [];
  private readonly startedAt = new Date().toISOString();
  constructor(
    private readonly caseId: string,
    private readonly module: string,
  ) {
    if (
      !/^SEC-[A-Z]+\d{3}-\d{2}[a-z]?$/.test(caseId) ||
      !/^(?:acc|qst|exm|ses|reg|rom|att|mon|res|nfr-sec)$/.test(module)
    )
      throw new Error("Invalid security evidence identity");
  }
  observe(
    role: Role,
    method: Method,
    route: string,
    res: Response,
    outcome: { unchanged?: boolean; count?: number } = {},
  ) {
    this.observeHttp(
      role,
      method,
      route,
      res.status,
      typeof res.body?.success === "boolean" ? res.body.success : null,
      res.body?.data != null,
      outcome,
    );
  }
  observeHttp(
    role: Role,
    method: Method,
    route: string,
    status: number,
    success: boolean | null,
    hasData: boolean,
    outcome: {
      unchanged?: boolean;
      count?: number;
      eventReceived?: boolean;
    } = {},
  ) {
    // Route is a static template, not a URL from the actual request.
    if (!/^\/[A-Za-z\-/:]+$/.test(route))
      throw new Error("Use a static route template without query or IDs");
    this.checks.push({
      role,
      method,
      route,
      status,
      success,
      hasData,
      ...(typeof outcome.unchanged === "boolean"
        ? { unchanged: outcome.unchanged }
        : {}),
      ...(typeof outcome.count === "number" ? { count: outcome.count } : {}),
      ...(typeof outcome.eventReceived === "boolean"
        ? { eventReceived: outcome.eventReceived }
        : {}),
    });
  }
  save() {
    const dir = path.resolve(
      process.cwd(),
      "reports/security",
      this.module,
      "evidence",
    );
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, this.caseId + "-" + randomUUID() + ".json");
    writeFileSync(
      file,
      JSON.stringify(
        {
          caseId: this.caseId,
          startedAt: this.startedAt,
          endedAt: new Date().toISOString(),
          note: "HTTP/DB observations only; final verdict is in Jest output. Not an OWASP ZAP scan.",
          checks: this.checks,
        },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
  }
}
