// Mock JWT Service cho Unit Testing
export const jwtMock = {
  sign: () => 'mock.jwt.token',
  verify: () => ({ sub: 'mock-user-id', roleName: 'STUDENT' }),
};
