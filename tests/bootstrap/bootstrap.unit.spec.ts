import { environment } from '@config/environment';
import { bearerHeader } from '@helpers/auth/token.helper';
import { jwtMock } from '@mocks/jwt.mock';

describe('Bootstrap Jest Runner', () => {
  it('đọc được cấu hình môi trường và path aliases', () => {
    expect(environment.frontendUrl).toBeTruthy();
    expect(environment.backendUrl).toBeTruthy();
    expect(bearerHeader(jwtMock.sign())).toEqual({
      Authorization: 'Bearer mock.jwt.token',
    });
  });
});
