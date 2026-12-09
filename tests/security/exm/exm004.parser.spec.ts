import type { ConfigService } from "@nestjs/config";
import { GeminiService } from "@be/modules/gemini/gemini.service";

describe("EXM004 - Security: untrusted AI response parsing", () => {
  it("SEC-EXM004-03: malformed AI response is rejected at the parser boundary without a live model call", async () => {
    const service = new GeminiService({
      get: () => "security-test-key",
    } as unknown as ConfigService);
    jest
      .spyOn(service as any, "fetchPdf")
      .mockResolvedValue(Buffer.from("untrusted PDF fixture"));
    jest.spyOn(service as any, "getPdfPageCount").mockResolvedValue(1);
    const generateRawContent = jest
      .spyOn(service as any, "generateRawContent")
      .mockResolvedValue({
        hasParts: true,
        parts: [{ partIndex: 1, questions: "malformed" }],
      });

    await expect(
      service.generateText(
        "extract exam content",
        "https://local.test/security.pdf",
      ),
    ).rejects.toThrow("Gemini returned an invalid exam structure");
    expect(generateRawContent).toHaveBeenCalledTimes(1);
  });
});
