import { environment } from '@config/environment';

export interface LoginResponse {
  accessToken: string;
}

export async function loginViaApi(username: string, password: string): Promise<string> {
  const res = await fetch(`${environment.backendUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API login failed (${res.status}): ${text}`);
  }

  const json = (await res.json()) as { data?: LoginResponse; accessToken?: string };
  const token = json.data?.accessToken ?? json.accessToken;
  if (!token) {
    throw new Error('Missing accessToken in login response');
  }
  return token;
}
