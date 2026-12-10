# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: rom\rom001.spec.ts >> ST-ROM001-01 - Thí sinh vào thi, giám thị nhận cập nhật trực tuyến
- Location: tests\system\rom\rom001.spec.ts:7:1

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected: predicate to succeed
Received: "http://localhost:3001/auth/login"
Timeout:  30000ms

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e5]:
    - generic [ref=e6]:
      - img "Logo" [ref=e8]
      - heading "HỌC VIỆN NGÂN HÀNG" [level=1] [ref=e9]
      - paragraph [ref=e10]: Hệ thống thi trực tuyến
    - generic [ref=e11]:
      - generic [ref=e17]:
        - img "user" [ref=e19]
        - textbox "Tên đăng nhập" [ref=e22]: sv01
      - generic [ref=e28]:
        - img "lock" [ref=e30]
        - textbox "Mật khẩu" [ref=e33]: Passw0rd!
        - img "eye-invisible" [ref=e35] [cursor=pointer]
      - button "Đăng nhập" [active] [ref=e44] [cursor=pointer]
    - separator [ref=e46]:
      - generic [ref=e48]: hoặc
    - button "Google Đăng nhập với Google" [ref=e50] [cursor=pointer]:
      - img "Google" [ref=e52]
      - generic [ref=e53]: Đăng nhập với Google
  - button "Open Next.js Dev Tools" [ref=e59] [cursor=pointer]
  - alert [ref=e63]
```

# Test source

```ts
  1  | import { expect, type Page } from '@playwright/test';
  2  | 
  3  | export async function loginInBrowser(page: Page, username: string, password: string,
  4  |   role?: 'admin' | 'teacher' | 'student'): Promise<void> {
  5  |   await page.goto('/auth/login');
  6  |   await page.getByPlaceholder('Tên đăng nhập', { exact: true }).fill(username);
  7  |   await page.getByPlaceholder('Mật khẩu', { exact: true }).fill(password);
  8  |   await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
> 9  |   await expect(page).toHaveURL(url => role
     |                      ^ Error: expect(page).toHaveURL(expected) failed
  10 |     ? url.pathname === '/' + role || url.pathname.startsWith('/' + role + '/')
  11 |     : /^\/(admin|teacher|student)(\/|$)/.test(url.pathname), { timeout: 30000 });
  12 | }
  13 | 
```