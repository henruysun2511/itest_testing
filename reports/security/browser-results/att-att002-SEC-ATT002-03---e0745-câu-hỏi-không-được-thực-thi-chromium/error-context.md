# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: att\att002.spec.ts >> SEC-ATT002-03 - XSS lưu trữ qua hướng dẫn nhóm câu hỏi không được thực thi
- Location: tests\security-browser\att\att002.spec.ts:5:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 0
Received: 2
```

```
Error: expect(received).toBeUndefined()

Received: 1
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
                - generic [ref=f1e43]: Phần 1
                - generic [ref=f1e45]:
                  - generic [ref=f1e46]:
                    - generic [ref=f1e47]: Thông tin nhóm câu hỏi
                    - generic [ref=f1e48]: Hướng dẫn nhóm 1
                  - generic [ref=f1e51]:
                    - generic [ref=f1e52]: "1"
                    - generic [ref=f1e54]:
                      - generic [ref=f1e55]:
                        - generic [ref=f1e56]: Câu 1
                        - generic [ref=f1e57]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e59]:
                        - generic [ref=f1e60]:
                          - generic [ref=f1e61] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 1" [ref=f1e63]
                            - generic [ref=f1e65]:
                              - generic [ref=f1e66]: A.
                              - text: Lựa chọn A câu 1
                          - generic [ref=f1e67] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 1" [ref=f1e69]
                            - generic [ref=f1e71]:
                              - generic [ref=f1e72]: B.
                              - text: Lựa chọn B câu 1
                          - generic [ref=f1e73] [cursor=pointer]:
                            - radio "C. Lựa chọn C câu 1" [ref=f1e75]
                            - generic [ref=f1e77]:
                              - generic [ref=f1e78]: C.
                              - text: Lựa chọn C câu 1
                          - generic [ref=f1e79] [cursor=pointer]:
                            - radio "D. Lựa chọn D câu 1" [ref=f1e81]
                            - generic [ref=f1e83]:
                              - generic [ref=f1e84]: D.
                              - text: Lựa chọn D câu 1
                - generic [ref=f1e87]:
                  - generic [ref=f1e88]: "2"
                  - generic [ref=f1e90]:
                    - generic [ref=f1e91]:
                      - generic [ref=f1e92]: Câu 2
                      - generic [ref=f1e93]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e95]:
                      - generic [ref=f1e96]:
                        - generic [ref=f1e97] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 2" [ref=f1e99]
                          - generic [ref=f1e101]:
                            - generic [ref=f1e102]: A.
                            - text: Lựa chọn A câu 2
                        - generic [ref=f1e103] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 2" [ref=f1e105]
                          - generic [ref=f1e107]:
                            - generic [ref=f1e108]: B.
                            - text: Lựa chọn B câu 2
                        - generic [ref=f1e109] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 2" [ref=f1e111]
                          - generic [ref=f1e113]:
                            - generic [ref=f1e114]: C.
                            - text: Lựa chọn C câu 2
                        - generic [ref=f1e115] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 2" [ref=f1e117]
                          - generic [ref=f1e119]:
                            - generic [ref=f1e120]: D.
                            - text: Lựa chọn D câu 2
                - generic [ref=f1e123]:
                  - generic [ref=f1e124]: "3"
                  - generic [ref=f1e126]:
                    - generic [ref=f1e127]:
                      - generic [ref=f1e128]: Câu 3
                      - generic [ref=f1e129]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e131]:
                      - generic [ref=f1e132]:
                        - generic [ref=f1e133] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 3" [ref=f1e135]
                          - generic [ref=f1e137]:
                            - generic [ref=f1e138]: A.
                            - text: Lựa chọn A câu 3
                        - generic [ref=f1e139] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 3" [ref=f1e141]
                          - generic [ref=f1e143]:
                            - generic [ref=f1e144]: B.
                            - text: Lựa chọn B câu 3
                        - generic [ref=f1e145] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 3" [ref=f1e147]
                          - generic [ref=f1e149]:
                            - generic [ref=f1e150]: C.
                            - text: Lựa chọn C câu 3
                        - generic [ref=f1e151] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 3" [ref=f1e153]
                          - generic [ref=f1e155]:
                            - generic [ref=f1e156]: D.
                            - text: Lựa chọn D câu 3
        - generic [ref=f1e158]:
          - generic [ref=f1e160]:
            - paragraph [ref=f1e161]: Thời gian còn lại
            - generic [ref=f1e162]: 00:59:56
          - generic [ref=f1e165]:
            - generic [ref=f1e166]: Tiến độ làm bài
            - generic [ref=f1e169]:
              - generic [ref=f1e170]:
                - tablist [ref=f1e171]:
                  - tab "P.1" [selected] [ref=f1e175] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e178]:
                  - generic [ref=f1e179]:
                    - button "1" [ref=f1e180]
                    - button "2" [ref=f1e181]
                    - button "3" [ref=f1e182]
              - generic [ref=f1e183]:
                - generic [ref=f1e184]:
                  - generic [ref=f1e185]: "Đã làm: 0"
                  - generic [ref=f1e186]: "Tổng: 3"
                - button "NỘP BÀI THI" [ref=f1e187] [cursor=pointer]
  - generic [ref=f1e193] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e194]
    - generic [ref=f1e198]:
      - button "Open issues overlay" [ref=f1e199]:
        - generic [ref=f1e200]:
          - generic [aria-hidden] [ref=f1e201]: "3"
          - generic [ref=f1e202]: "4"
        - generic [ref=f1e203]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e204]: s
      - button "Collapse issues badge" [ref=f1e205]
  - alert [ref=f1e208]
```

# Test source

```ts
  1  | import { createAttemptSystemTest, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
  2  | 
  3  | const test = createAttemptSystemTest('SECATT');
  4  | 
  5  | test('SEC-ATT002-03 - XSS lưu trữ qua hướng dẫn nhóm câu hỏi không được thực thi', async ({ page, att }) => {
  6  |   test.setTimeout(120000);
  7  |   // Fixture vô hại: chỉ đặt cờ cục bộ window.__xss nếu được thực thi; không đọc cookie/localStorage/token.
  8  |   const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script><svg onload="window.__xss=1"></svg>Hướng dẫn nhóm 1';
  9  |   const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  10 |   await att.db.questionGroup.updateMany({ where: { part: { exam: { examSetId: set.examSetId } } }, data: { instruction: payload } });
  11 |   const session = await att.session(set.examSetId, { duration: 60 });
  12 |   const sv = att.students[0];
  13 |   await att.register(session.examSessionId, sv);
  14 | 
  15 |   const consoleErrors: string[] = [];
  16 |   page.on('pageerror', (e) => consoleErrors.push(e.message));
  17 |   await page.addInitScript(() => { (window as any).__xss = undefined; });
  18 |   await enterExam(page, att, session, sv.username);
  19 | 
  20 |   await test.step('Hướng dẫn hiển thị dạng văn bản/đã làm sạch', async () => {
  21 |     await expect(page.getByText('Hướng dẫn nhóm 1').first()).toBeVisible();
  22 |     expect.soft(await page.locator('img[src="x"], svg[onload], [onerror]').count()).toBe(0);
  23 |   });
  24 |   await test.step('Mã script không được thực thi', async () => {
  25 |     await page.waitForTimeout(1500);
> 26 |     expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
     |                                                              ^ Error: expect(received).toBeUndefined()
  27 |   });
  28 | });
  29 | 
```