// Mock Redis Client cho Unit Testing
export const redisMock = {
  get: async () => null,
  set: async () => 'OK',
  del: async () => 1,
};
