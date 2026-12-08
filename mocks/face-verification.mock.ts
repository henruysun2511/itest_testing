// Mock FastAPI Face Verification Service
export const faceVerificationMock = {
  verify: async () => ({ verified: true, confidence: 0.99 }),
};
