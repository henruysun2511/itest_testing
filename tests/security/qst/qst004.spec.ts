import { SEED_ACCOUNTS } from "@helpers/database/seed.constants";
import { authorizationDenied } from "@helpers/security/assertion.helper";
import { makeRequest } from "@helpers/integration/http.helper";
import { evidence, useSecurityQst } from "./qst.security.helper";

const cloudSecurityEnabled =
  process.env.QST_CLOUDINARY_SECURITY === "yes" ? it : it.skip;
const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQioAAAAASUVORK5CYII=",
  "base64",
);

describe("QST004 - Security: question media authorization and upload validation", () => {
  const fixture = useSecurityQst();

  cloudSecurityEnabled(
    "SEC-QST004-01: student cannot upload or delete shared media",
    async () => {
      const f = fixture(),
        log = evidence("SEC-QST004-01");
      const uploaded: Array<{ publicId: string; resourceType: string }> = [];
      try {
        const upload = await f
          .http("post", "/cloudinaries/media", SEED_ACCOUNTS.STUDENT_1)
          .field("folder", f.namespace)
          .attach("file", tinyPng, {
            filename: "denied.png",
            contentType: "image/png",
          });
        log.observe("STUDENT", "POST", "/cloudinaries/media", upload);
        if (typeof upload.body?.data?.public_id === "string")
          uploaded.push({
            publicId: upload.body.data.public_id,
            resourceType: "image",
          });
        authorizationDenied(upload);

        const teacherUpload = await f
          .http("post", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_1)
          .field("folder", `${f.namespace}/teacher`)
          .attach("file", tinyPng, {
            filename: "teacher.png",
            contentType: "image/png",
          });
        log.observe("TEACHER", "POST", "/cloudinaries/media", teacherUpload);
        expect(teacherUpload.status).toBeGreaterThanOrEqual(200);
        expect(teacherUpload.status).toBeLessThan(300);
        const teacherPublicId = teacherUpload.body?.data?.public_id;
        expect(typeof teacherPublicId).toBe("string");
        if (typeof teacherPublicId === "string")
          uploaded.push({ publicId: teacherPublicId, resourceType: "image" });

        const del = await f
          .http("delete", "/cloudinaries/media", SEED_ACCOUNTS.STUDENT_1)
          .send({ publicId: teacherPublicId, resourceType: "image" });
        log.observe("STUDENT", "DELETE", "/cloudinaries/media", del);
        authorizationDenied(del);

        if (typeof teacherPublicId === "string") {
          const ownerDelete = await f
            .http("delete", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_1)
            .send({ publicId: teacherPublicId, resourceType: "image" });
          log.observe("TEACHER", "DELETE", "/cloudinaries/media", ownerDelete);
          expect(ownerDelete.status).toBeGreaterThanOrEqual(200);
          expect(ownerDelete.status).toBeLessThan(300);
          if (ownerDelete.status >= 200 && ownerDelete.status < 300)
            uploaded.splice(
              uploaded.findIndex((item) => item.publicId === teacherPublicId),
              1,
            );
        }

        const adminUpload = await f
          .http("post", "/cloudinaries/media")
          .field("folder", `${f.namespace}/admin`)
          .attach("file", tinyPng, {
            filename: "admin.png",
            contentType: "image/png",
          });
        log.observe("ADMIN", "POST", "/cloudinaries/media", adminUpload);
        expect(adminUpload.status).toBeGreaterThanOrEqual(200);
        expect(adminUpload.status).toBeLessThan(300);
        const adminPublicId = adminUpload.body?.data?.public_id;
        expect(typeof adminPublicId).toBe("string");
        if (typeof adminPublicId === "string") {
          uploaded.push({ publicId: adminPublicId, resourceType: "image" });
          const adminDelete = await f
            .http("delete", "/cloudinaries/media")
            .send({ publicId: adminPublicId, resourceType: "image" });
          log.observe("ADMIN", "DELETE", "/cloudinaries/media", adminDelete);
          expect(adminDelete.status).toBeGreaterThanOrEqual(200);
          expect(adminDelete.status).toBeLessThan(300);
          if (adminDelete.status >= 200 && adminDelete.status < 300)
            uploaded.splice(
              uploaded.findIndex((item) => item.publicId === adminPublicId),
              1,
            );
        }
      } finally {
        for (const item of uploaded)
          await f
            .http("delete", "/cloudinaries/media", SEED_ACCOUNTS.ADMIN)
            .send(item);
        log.save();
      }
    },
  );

  cloudSecurityEnabled(
    "SEC-QST004-02: teacher cannot delete another teacher’s disposable media fixture",
    async () => {
      const f = fixture(),
        log = evidence("SEC-QST004-02");
      const uploaded: string[] = [];
      try {
        const otherUpload = await f
          .http("post", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_2)
          .field("folder", `${f.namespace}/other-teacher`)
          .attach("file", tinyPng, {
            filename: "other.png",
            contentType: "image/png",
          });
        log.observe(
          "UNASSIGNED_TEACHER",
          "POST",
          "/cloudinaries/media",
          otherUpload,
        );
        expect(otherUpload.status).toBeGreaterThanOrEqual(200);
        expect(otherUpload.status).toBeLessThan(300);
        const otherPublicId = otherUpload.body?.data?.public_id;
        expect(typeof otherPublicId).toBe("string");
        if (typeof otherPublicId === "string") uploaded.push(otherPublicId);

        const ownUpload = await f
          .http("post", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_1)
          .field("folder", `${f.namespace}/teacher`)
          .attach("file", tinyPng, {
            filename: "own.png",
            contentType: "image/png",
          });
        log.observe("TEACHER", "POST", "/cloudinaries/media", ownUpload);
        expect(ownUpload.status).toBeGreaterThanOrEqual(200);
        expect(ownUpload.status).toBeLessThan(300);
        const ownPublicId = ownUpload.body?.data?.public_id;
        expect(typeof ownPublicId).toBe("string");
        if (typeof ownPublicId === "string") uploaded.push(ownPublicId);

        const denied = await f
          .http("delete", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_1)
          .send({ publicId: otherPublicId, resourceType: "image" });
        log.observe("TEACHER", "DELETE", "/cloudinaries/media", denied);
        authorizationDenied(denied);
        if (typeof ownPublicId === "string") {
          const allowed = await f
            .http("delete", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_1)
            .send({ publicId: ownPublicId, resourceType: "image" });
          log.observe("TEACHER", "DELETE", "/cloudinaries/media", allowed);
          expect(allowed.status).toBeGreaterThanOrEqual(200);
          expect(allowed.status).toBeLessThan(300);
          if (allowed.status >= 200 && allowed.status < 300)
            uploaded.splice(uploaded.indexOf(ownPublicId), 1);
        }
      } finally {
        for (const publicId of uploaded) {
          await f
            .http("delete", "/cloudinaries/media")
            .send({ publicId, resourceType: "image" })
            .catch(() => undefined);
        }
        log.save();
      }
    },
    60000,
  );

  cloudSecurityEnabled(
    "SEC-QST004-03: spoofed file types and executable payloads are rejected by the media upload flow",
    async () => {
      const f = fixture(),
        log = evidence("SEC-QST004-03");
      const uploaded: Array<{ publicId: string; resourceType: string }> = [];
      try {
        const files = [
          {
            bytes: Buffer.from("<script>alert(1)</script>"),
            filename: "payload.png",
            contentType: "image/png",
          },
          {
            bytes: Buffer.from("MZ\u0000\u0000executable fixture"),
            filename: "setup.mp3",
            contentType: "audio/mpeg",
          },
        ];
        for (const file of files) {
          const res = await f
            .http("post", "/cloudinaries/media", SEED_ACCOUNTS.TEACHER_1)
            .field("folder", f.namespace)
            .attach("file", file.bytes, {
              filename: file.filename,
              contentType: file.contentType,
            });
          log.observe("TEACHER", "POST", "/cloudinaries/media", res);
          if (typeof res.body?.data?.public_id === "string")
            uploaded.push({
              publicId: res.body.data.public_id,
              resourceType: file.contentType.startsWith("audio/")
                ? "video"
                : "image",
            });
          expect(res.status).toBeGreaterThanOrEqual(400);
          expect(res.status).toBeLessThan(500);
        }
      } finally {
        for (const item of uploaded)
          await f
            .http("delete", "/cloudinaries/media", SEED_ACCOUNTS.ADMIN)
            .send(item);
        log.save();
      }
    },
    60000,
  );

  cloudSecurityEnabled(
    "SEC-QST004-04: unauthenticated upload and folder traversal are rejected before storage",
    async () => {
      const f = fixture(),
        log = evidence("SEC-QST004-04");
      const uploaded: string[] = [];
      const route = "/cloudinaries/media";
      try {
        const noAuth = await makeRequest("post", route)
          .field("folder", f.namespace)
          .attach("file", Buffer.from("invalid"), {
            filename: "fixture.png",
            contentType: "image/png",
          });
        log.observeHttp(
          "UNAUTHENTICATED",
          "POST",
          route,
          noAuth.status,
          typeof noAuth.body?.success === "boolean"
            ? noAuth.body.success
            : null,
          noAuth.body?.data != null,
        );
        expect([401, 403]).toContain(noAuth.status);
        const traversal = await f
          .http("post", route, SEED_ACCOUNTS.TEACHER_1)
          .field("folder", "../../admin-private")
          .attach("file", tinyPng, {
            filename: "fixture.png",
            contentType: "image/png",
          });
        log.observe("TEACHER", "POST", route, traversal);
        if (typeof traversal.body?.data?.public_id === "string")
          uploaded.push(traversal.body.data.public_id);
        expect(traversal.status).toBeGreaterThanOrEqual(400);
        expect(traversal.status).toBeLessThan(500);
      } finally {
        for (const publicId of uploaded)
          await f
            .http("delete", route, SEED_ACCOUNTS.ADMIN)
            .send({ publicId, resourceType: "image" });
        log.save();
      }
    },
  );
});
