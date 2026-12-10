# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: res\res005.spec.ts >> ST-RES005-04b - Tải lại kết quả và mở tab mới vẫn đúng 8 điểm, 8/10, 80%
- Location: tests\system\res\res005.spec.ts:49:1

# Error details

```
Test timeout of 180000ms exceeded.
```

```
Error: page.waitForResponse: Target page, context or browser has been closed
```

# Page snapshot

```yaml
- generic [ref=f1e1]:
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
            - generic [ref=f1e18]: Test Student Two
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
                        - generic [ref=f1e54]: Câu kiểm thử 1
                        - generic [ref=f1e55]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e57]:
                        - generic [ref=f1e58]:
                          - generic [ref=f1e59] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 1" [checked] [ref=f1e61]
                            - generic [ref=f1e63]:
                              - generic [ref=f1e64]: A.
                              - text: Lựa chọn A câu 1
                          - generic [ref=f1e65] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 1" [ref=f1e67]
                            - generic [ref=f1e69]:
                              - generic [ref=f1e70]: B.
                              - text: Lựa chọn B câu 1
                - generic [ref=f1e73]:
                  - generic [ref=f1e74]: "2"
                  - generic [ref=f1e76]:
                    - generic [ref=f1e77]:
                      - generic [ref=f1e78]: Câu kiểm thử 2
                      - generic [ref=f1e79]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e81]:
                      - generic [ref=f1e82]:
                        - generic [ref=f1e83] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 2" [checked] [ref=f1e85]
                          - generic [ref=f1e87]:
                            - generic [ref=f1e88]: A.
                            - text: Lựa chọn A câu 2
                        - generic [ref=f1e89] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 2" [ref=f1e91]
                          - generic [ref=f1e93]:
                            - generic [ref=f1e94]: B.
                            - text: Lựa chọn B câu 2
                - generic [ref=f1e97]:
                  - generic [ref=f1e98]: "3"
                  - generic [ref=f1e100]:
                    - generic [ref=f1e101]:
                      - generic [ref=f1e102]: Câu kiểm thử 3
                      - generic [ref=f1e103]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e105]:
                      - generic [ref=f1e106]:
                        - generic [ref=f1e107] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 3" [checked] [ref=f1e109]
                          - generic [ref=f1e111]:
                            - generic [ref=f1e112]: A.
                            - text: Lựa chọn A câu 3
                        - generic [ref=f1e113] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 3" [ref=f1e115]
                          - generic [ref=f1e117]:
                            - generic [ref=f1e118]: B.
                            - text: Lựa chọn B câu 3
                - generic [ref=f1e121]:
                  - generic [ref=f1e122]: "4"
                  - generic [ref=f1e124]:
                    - generic [ref=f1e125]:
                      - generic [ref=f1e126]: Câu kiểm thử 4
                      - generic [ref=f1e127]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e129]:
                      - generic [ref=f1e130]:
                        - generic [ref=f1e131] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 4" [checked] [ref=f1e133]
                          - generic [ref=f1e135]:
                            - generic [ref=f1e136]: A.
                            - text: Lựa chọn A câu 4
                        - generic [ref=f1e137] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 4" [ref=f1e139]
                          - generic [ref=f1e141]:
                            - generic [ref=f1e142]: B.
                            - text: Lựa chọn B câu 4
                - generic [ref=f1e145]:
                  - generic [ref=f1e146]: "5"
                  - generic [ref=f1e148]:
                    - generic [ref=f1e149]:
                      - generic [ref=f1e150]: Câu kiểm thử 5
                      - generic [ref=f1e151]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e153]:
                      - generic [ref=f1e154]:
                        - generic [ref=f1e155] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 5" [checked] [ref=f1e157]
                          - generic [ref=f1e159]:
                            - generic [ref=f1e160]: A.
                            - text: Lựa chọn A câu 5
                        - generic [ref=f1e161] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 5" [ref=f1e163]
                          - generic [ref=f1e165]:
                            - generic [ref=f1e166]: B.
                            - text: Lựa chọn B câu 5
                - generic [ref=f1e169]:
                  - generic [ref=f1e170]: "6"
                  - generic [ref=f1e172]:
                    - generic [ref=f1e173]:
                      - generic [ref=f1e174]: Câu kiểm thử 6
                      - generic [ref=f1e175]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e177]:
                      - generic [ref=f1e178]:
                        - generic [ref=f1e179] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 6" [checked] [ref=f1e181]
                          - generic [ref=f1e183]:
                            - generic [ref=f1e184]: A.
                            - text: Lựa chọn A câu 6
                        - generic [ref=f1e185] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 6" [ref=f1e187]
                          - generic [ref=f1e189]:
                            - generic [ref=f1e190]: B.
                            - text: Lựa chọn B câu 6
                - generic [ref=f1e193]:
                  - generic [ref=f1e194]: "7"
                  - generic [ref=f1e196]:
                    - generic [ref=f1e197]:
                      - generic [ref=f1e198]: Câu kiểm thử 7
                      - generic [ref=f1e199]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e201]:
                      - generic [ref=f1e202]:
                        - generic [ref=f1e203] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 7" [checked] [ref=f1e205]
                          - generic [ref=f1e207]:
                            - generic [ref=f1e208]: A.
                            - text: Lựa chọn A câu 7
                        - generic [ref=f1e209] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 7" [ref=f1e211]
                          - generic [ref=f1e213]:
                            - generic [ref=f1e214]: B.
                            - text: Lựa chọn B câu 7
                - generic [ref=f1e217]:
                  - generic [ref=f1e218]: "8"
                  - generic [ref=f1e220]:
                    - generic [ref=f1e221]:
                      - generic [ref=f1e222]: Câu kiểm thử 8
                      - generic [ref=f1e223]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e225]:
                      - generic [ref=f1e226]:
                        - generic [ref=f1e227] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 8" [checked] [ref=f1e229]
                          - generic [ref=f1e231]:
                            - generic [ref=f1e232]: A.
                            - text: Lựa chọn A câu 8
                        - generic [ref=f1e233] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 8" [ref=f1e235]
                          - generic [ref=f1e237]:
                            - generic [ref=f1e238]: B.
                            - text: Lựa chọn B câu 8
                - generic [ref=f1e241]:
                  - generic [ref=f1e242]: "9"
                  - generic [ref=f1e244]:
                    - generic [ref=f1e245]:
                      - generic [ref=f1e246]: Câu kiểm thử 9
                      - generic [ref=f1e247]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e249]:
                      - generic [ref=f1e250]:
                        - generic [ref=f1e251] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 9" [ref=f1e253]
                          - generic [ref=f1e255]:
                            - generic [ref=f1e256]: A.
                            - text: Lựa chọn A câu 9
                        - generic [ref=f1e257] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 9" [checked] [ref=f1e259]
                          - generic [ref=f1e261]:
                            - generic [ref=f1e262]: B.
                            - text: Lựa chọn B câu 9
                - generic [ref=f1e265]:
                  - generic [ref=f1e266]: "10"
                  - generic [ref=f1e268]:
                    - generic [ref=f1e269]:
                      - generic [ref=f1e270]: Câu kiểm thử 10
                      - generic [ref=f1e271]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e273]:
                      - generic [ref=f1e274]:
                        - generic [ref=f1e275] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 10" [ref=f1e277]
                          - generic [ref=f1e279]:
                            - generic [ref=f1e280]: A.
                            - text: Lựa chọn A câu 10
                        - generic [ref=f1e281] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 10" [checked] [ref=f1e283]
                          - generic [ref=f1e285]:
                            - generic [ref=f1e286]: B.
                            - text: Lựa chọn B câu 10
        - generic [ref=f1e288]:
          - generic [ref=f1e290]:
            - paragraph [ref=f1e291]: Thời gian còn lại
            - generic [ref=f1e292]: 01:27:08
          - generic [ref=f1e295]:
            - generic [ref=f1e296]: Tiến độ làm bài
            - generic [ref=f1e299]:
              - generic [ref=f1e300]:
                - tablist [ref=f1e301]:
                  - tab "P.1" [selected] [ref=f1e305] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e308]:
                  - generic [ref=f1e309]:
                    - button "1" [ref=f1e310]
                    - button "2" [ref=f1e311]
                    - button "3" [ref=f1e312]
                    - button "4" [ref=f1e313]
                    - button "5" [ref=f1e314]
                    - button "6" [ref=f1e315]
                    - button "7" [ref=f1e316]
                    - button "8" [ref=f1e317]
                    - button "9" [ref=f1e318]
                    - button "10" [ref=f1e319]
              - generic [ref=f1e320]:
                - generic [ref=f1e321]:
                  - generic [ref=f1e322]: "Đã làm: 10"
                  - generic [ref=f1e323]: "Tổng: 10"
                - status [ref=f1e324]: Đã lưu
                - button "loading NỘP BÀI THI" [active] [ref=f1e325] [cursor=pointer]:
                  - generic:
                    - img "loading"
                  - generic [ref=f1e326]: NỘP BÀI THI
  - generic [ref=f1e331] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e332]
    - generic [ref=f1e336]:
      - button "Open issues overlay" [ref=f1e337]:
        - generic [ref=f1e338]:
          - generic [aria-hidden] [ref=f1e339]: "5"
          - generic [ref=f1e340]: "6"
        - generic [ref=f1e341]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e342]: s
      - button "Collapse issues badge" [ref=f1e343]
  - alert [ref=f1e346]
```

# Test source

```ts
  17  |     ]);
  18  |     return response;
  19  |   }
  20  | 
  21  |   card(code: string) {
  22  |     return this.page.locator('.ant-card').filter({ has: this.page.getByRole('heading', { name: code, exact: true }) });
  23  |   }
  24  | 
  25  |   /** Nhấn "Vào thi ngay" (tên trợ năng thật: "login Vào thi ngay"). */
  26  |   async join(code: string, sessionId: string) {
  27  |     const button = this.card(code).getByRole('button', { name: /Vào thi ngay/ });
  28  |     await expect(button).toBeEnabled();
  29  |     const [response] = await Promise.all([
  30  |       this.page.waitForResponse((res) => res.request().method() === 'POST'
  31  |         && new URL(res.url()).pathname.endsWith('/exam-sessions/' + sessionId + '/join')),
  32  |       button.click(),
  33  |     ]);
  34  |     return response;
  35  |   }
  36  | 
  37  |   /** Hộp thoại "Yêu cầu chế độ toàn màn hình" xuất hiện khi vào / tải lại trang làm bài. */
  38  |   async acceptFullscreen() {
  39  |     const button = this.page.getByRole('button', { name: 'Xác nhận & Vào thi' });
  40  |     await button.waitFor({ state: 'visible', timeout: 15000 });
  41  |     await button.click();
  42  |     await expect(button).toBeHidden();
  43  |   }
  44  | 
  45  |   /** F5 rồi xác nhận lại chế độ toàn màn hình. */
  46  |   async reload() {
  47  |     await this.page.reload();
  48  |     await expect(this.page.getByText(/Lựa chọn A câu \d+$/).first()).toBeVisible({ timeout: 20000 });
  49  |     await this.acceptFullscreen();
  50  |   }
  51  | 
  52  |   /** Chọn lựa chọn theo nhãn của câu (đề tạo bằng richOptions: "Lựa chọn X câu N"). */
  53  |   async choose(questionNumber: number, label: string) {
  54  |     await this.page.locator('label').filter({ hasText: new RegExp(`Lựa chọn ${label} câu ${questionNumber}$`) }).click();
  55  |   }
  56  | 
  57  |   async isChosen(questionNumber: number, label: string) {
  58  |     const input = this.page.locator('label').filter({ hasText: new RegExp(`Lựa chọn ${label} câu ${questionNumber}$`) }).locator('input');
  59  |     return input.isChecked();
  60  |   }
  61  | 
  62  |   async remainingSeconds() {
  63  |     const text = (await this.page.locator('.ant-statistic-content').first().innerText()).trim();
  64  |     const m = text.match(/(\d{2}):(\d{2}):(\d{2})/);
  65  |     if (!m) throw new Error('Không đọc được đồng hồ: ' + text);
  66  |     return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  67  |   }
  68  | 
  69  |   /** Thứ tự câu hiển thị trong phần đang mở. */
  70  |   async visibleQuestionOrder() {
  71  |     return this.page.locator('.ant-tabs-tabpane-active').getByText(/Lựa chọn A câu \d+$/).allInnerTexts();
  72  |   }
  73  | 
  74  |   draftSaveStatus() {
  75  |     return this.page.locator('[data-draft-save-status]');
  76  |   }
  77  |   async assertDraftSaved(timeout=25000) {
  78  |     await expect(this.draftSaveStatus()).toHaveAttribute('data-draft-save-status', 'saved', { timeout });
  79  |     await expect(this.draftSaveStatus()).toHaveText('Đã lưu');
  80  |   }
  81  |   waitDraftSaved() {
  82  |     return this.page.waitForResponse((res) => res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/exam-attempts/draft'), { timeout: 20000 });
  83  |   }
  84  |   /** ROM: open schedule, join through UI, assert response and enter fullscreen. */
  85  |   async joinFromSchedule(code: string, sessionId: string) {
  86  |     await this.openSchedule();
  87  |     expect((await this.search(code)).ok()).toBe(true);
  88  |     const response = await this.join(code, sessionId);
  89  |     expect(response.ok()).toBe(true);
  90  |     expect((await response.json()).success).toBe(true);
  91  |     await expect(this.page).toHaveURL(url => url.pathname === '/student/examSession/takeExam/' + sessionId);
  92  |     await this.acceptFullscreen();
  93  |     return response;
  94  |   }
  95  |   async answerAllA(count:number) {
  96  |     // One label A per question, all fixture questions in a single part/group.
  97  |     const radios=this.page.locator('input[type=radio][value="A"]');
  98  |     await expect(radios).toHaveCount(count);
  99  |     for(let i=0;i<count;i++){
  100 |       const radio=radios.nth(i);
  101 |       await radio.check();await expect(radio).toBeChecked();
  102 |     }
  103 |   }
  104 |   optionA() {return this.page.locator('input[type=radio][value="A"]').first();}
  105 |   async assertPaused() {
  106 |     await expect(this.page.getByText('BÀI THI ĐANG TẠM DỪNG',{exact:true})).toBeVisible();
  107 |     const radio=this.optionA();
  108 |     await expect(radio).not.toBeChecked();
  109 |     // Actual click, no force: disabled controls or the overlay must prevent selection.
  110 |     await expect(radio.click({timeout:1500})).rejects.toThrow(/timeout/i);
  111 |     await expect(radio).not.toBeChecked();
  112 |   }
  113 |   async submit(sessionId: string) {
  114 |     await this.page.getByRole('button', { name: /NỘP BÀI THI/ }).click();
  115 |     await expect(this.page.locator('.ant-modal-confirm-title')).toHaveText('Xác nhận nộp bài?');
  116 |     const [response] = await Promise.all([
> 117 |       this.page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/exam-attempts/' + sessionId + '/submit')),
      |                 ^ Error: page.waitForResponse: Target page, context or browser has been closed
  118 |       this.page.locator('.ant-modal-confirm').getByRole('button', { name: /OK/i }).click(),
  119 |     ]);
  120 |     expect(response.ok()).toBe(true); expect((await response.json()).success).toBe(true);
  121 |     return response;
  122 |   }
  123 |   async assertResult(sessionId:string,score:number) {
  124 |     await expect(this.page).toHaveURL(url=>url.pathname==='/student/examSession/takeExam/'+sessionId+'/result');
  125 |     const card=this.page.locator('.ant-card').filter({hasText:'Tổng điểm của bạn'});
  126 |     await expect(card).toBeVisible();
  127 |     await expect(card.getByText(String(score),{exact:true})).toBeVisible();
  128 |   }
  129 | }
  130 | 
```