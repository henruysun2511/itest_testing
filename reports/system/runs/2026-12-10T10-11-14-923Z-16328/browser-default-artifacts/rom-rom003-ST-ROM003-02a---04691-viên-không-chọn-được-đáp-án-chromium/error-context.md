# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: rom\rom003.spec.ts >> ST-ROM003-02a - Giám thị tạm dừng ca, sinh viên không chọn được đáp án
- Location: tests\system\rom\rom003.spec.ts:8:1

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected: predicate to succeed
Received: "http://localhost:3001/auth/login"
Timeout:  30000ms

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - generic [ref=f1e3]:
    - banner [ref=f1e4]:
      - generic [ref=f1e6]:
        - generic [ref=f1e7]: i
        - generic [ref=f1e8]: iTEST STUDENT
      - generic [ref=f1e9]:
        - generic [ref=f1e10]:
          - img "bell" [ref=f1e11] [cursor=pointer]
          - superscript [ref=f1e14]
        - generic [ref=f1e16] [cursor=pointer]:
          - generic [ref=f1e17]:
            - generic [ref=f1e18]: Test Student One
            - generic [ref=f1e19]: Sinh viên
          - img "user" [ref=f1e21]
    - main [ref=f1e24]:
      - generic [ref=f1e27]:
        - generic [ref=f1e28]:
          - heading "BÀI THI" [level=1] [ref=f1e30]
          - generic [ref=f1e33]:
            - tablist [ref=f1e34]:
              - tab "PHẦN 1" [selected] [ref=f1e38] [cursor=pointer]
            - tabpanel "PHẦN 1" [ref=f1e41]:
              - generic [ref=f1e42]:
                - generic [ref=f1e43]: Test
                - generic [ref=f1e45]:
                  - generic [ref=f1e46]:
                    - generic [ref=f1e47]: Thông tin nhóm câu hỏi
                    - generic [ref=f1e48]: Test
                  - generic [ref=f1e49]:
                    - generic [ref=f1e50]: "1"
                    - generic [ref=f1e52]:
                      - generic [ref=f1e53]:
                        - generic [ref=f1e54]: 1+1?
                        - generic [ref=f1e55]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e57]:
                        - generic [ref=f1e58]:
                          - generic [ref=f1e59] [cursor=pointer]:
                            - radio "A. Đáp án A" [ref=f1e61]
                            - generic [ref=f1e63]:
                              - generic [ref=f1e64]: A.
                              - text: Đáp án A
                          - generic [ref=f1e65] [cursor=pointer]:
                            - radio "B. Đáp án B" [ref=f1e67]
                            - generic [ref=f1e69]:
                              - generic [ref=f1e70]: B.
                              - text: Đáp án B
        - generic [ref=f1e72]:
          - generic [ref=f1e74]:
            - paragraph [ref=f1e75]: Thời gian còn lại
            - generic [ref=f1e76]: 01:29:17
          - generic [ref=f1e79]:
            - generic [ref=f1e80]: Tiến độ làm bài
            - generic [ref=f1e83]:
              - generic [ref=f1e84]:
                - tablist [ref=f1e85]:
                  - tab "P.1" [selected] [ref=f1e89] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e92]:
                  - button "1" [ref=f1e94]
              - generic [ref=f1e95]:
                - generic [ref=f1e96]:
                  - generic [ref=f1e97]: "Đã làm: 0"
                  - generic [ref=f1e98]: "Tổng: 1"
                - status
                - button "NỘP BÀI THI" [ref=f1e99] [cursor=pointer]
  - generic [ref=f1e105] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e106]
    - generic [ref=f1e110]:
      - button "Open issues overlay" [ref=f1e111]:
        - generic [ref=f1e112]:
          - generic [aria-hidden] [ref=f1e113]: "5"
          - generic [ref=f1e114]: "6"
        - generic [ref=f1e115]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e116]: s
      - button "Collapse issues badge" [ref=f1e117]
  - alert [ref=f1e120]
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