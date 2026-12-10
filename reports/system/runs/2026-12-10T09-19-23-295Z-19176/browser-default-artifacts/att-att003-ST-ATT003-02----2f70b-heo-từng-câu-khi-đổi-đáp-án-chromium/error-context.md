# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: att\att003.spec.ts >> ST-ATT003-02 - Bản nháp được ghi đè theo từng câu khi đổi đáp án
- Location: tests\system\att\att003.spec.ts:71:1

# Error details

```
Error: route.fulfill: Route is already handled!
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
            - generic [ref=f1e18]: Test Student One
            - generic [ref=f1e19]: Sinh viên
          - img "user" [ref=f1e21]
    - main [ref=f1e24]:
      - generic [ref=f1e27]:
        - generic [ref=f1e28]:
          - heading "BÀI THI" [level=1] [ref=f1e30]
          - generic [ref=f1e33]:
            - tablist [ref=f1e34]:
              - generic [ref=f1e36]:
                - tab "PHẦN 1" [selected] [ref=f1e38] [cursor=pointer]
                - tab "TỰ LUẬN (1)" [ref=f1e40] [cursor=pointer]
            - tabpanel "PHẦN 1" [ref=f1e43]:
              - generic [ref=f1e44]:
                - generic [ref=f1e45]: Phần 1
                - generic [ref=f1e47]:
                  - generic [ref=f1e48]:
                    - generic [ref=f1e49]: Thông tin nhóm câu hỏi
                    - generic [ref=f1e50]: Nhóm 1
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
                            - radio "D. Lựa chọn D câu 1" [checked] [active] [ref=f1e81]
                            - generic [ref=f1e83]:
                              - generic [ref=f1e84]: D.
                              - text: Lựa chọn D câu 1
                - generic [ref=f1e87]:
                  - generic [ref=f1e88]: "2"
                  - generic [ref=f1e90]:
                    - generic [ref=f1e91]:
                      - generic [ref=f1e92]: Câu 2
                      - generic [ref=f1e93]: Chọn nhiều đáp án
                    - group [ref=f1e95]:
                      - generic [ref=f1e96]:
                        - generic [ref=f1e97] [cursor=pointer]:
                          - checkbox "A. Lựa chọn A câu 2" [checked] [ref=f1e99]
                          - generic [ref=f1e101]:
                            - generic [ref=f1e102]: A.
                            - text: Lựa chọn A câu 2
                        - generic [ref=f1e103] [cursor=pointer]:
                          - checkbox "B. Lựa chọn B câu 2" [ref=f1e105]
                          - generic [ref=f1e107]:
                            - generic [ref=f1e108]: B.
                            - text: Lựa chọn B câu 2
                        - generic [ref=f1e109] [cursor=pointer]:
                          - checkbox "C. Lựa chọn C câu 2" [checked] [ref=f1e111]
                          - generic [ref=f1e113]:
                            - generic [ref=f1e114]: C.
                            - text: Lựa chọn C câu 2
                        - generic [ref=f1e115] [cursor=pointer]:
                          - checkbox "D. Lựa chọn D câu 2" [ref=f1e117]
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
                - generic [ref=f1e159]:
                  - generic [ref=f1e160]: "4"
                  - generic [ref=f1e162]:
                    - generic [ref=f1e163]:
                      - generic [ref=f1e164]: Câu 4
                      - generic [ref=f1e165]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e167]:
                      - generic [ref=f1e168]:
                        - generic [ref=f1e169] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 4" [ref=f1e171]
                          - generic [ref=f1e173]:
                            - generic [ref=f1e174]: A.
                            - text: Lựa chọn A câu 4
                        - generic [ref=f1e175] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 4" [ref=f1e177]
                          - generic [ref=f1e179]:
                            - generic [ref=f1e180]: B.
                            - text: Lựa chọn B câu 4
                        - generic [ref=f1e181] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 4" [ref=f1e183]
                          - generic [ref=f1e185]:
                            - generic [ref=f1e186]: C.
                            - text: Lựa chọn C câu 4
                        - generic [ref=f1e187] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 4" [ref=f1e189]
                          - generic [ref=f1e191]:
                            - generic [ref=f1e192]: D.
                            - text: Lựa chọn D câu 4
                - generic [ref=f1e195]:
                  - generic [ref=f1e196]: "5"
                  - generic [ref=f1e198]:
                    - generic [ref=f1e199]:
                      - generic [ref=f1e200]: Câu 5
                      - generic [ref=f1e201]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e203]:
                      - generic [ref=f1e204]:
                        - generic [ref=f1e205] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 5" [ref=f1e207]
                          - generic [ref=f1e209]:
                            - generic [ref=f1e210]: A.
                            - text: Lựa chọn A câu 5
                        - generic [ref=f1e211] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 5" [ref=f1e213]
                          - generic [ref=f1e215]:
                            - generic [ref=f1e216]: B.
                            - text: Lựa chọn B câu 5
                        - generic [ref=f1e217] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 5" [ref=f1e219]
                          - generic [ref=f1e221]:
                            - generic [ref=f1e222]: C.
                            - text: Lựa chọn C câu 5
                        - generic [ref=f1e223] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 5" [ref=f1e225]
                          - generic [ref=f1e227]:
                            - generic [ref=f1e228]: D.
                            - text: Lựa chọn D câu 5
                - generic [ref=f1e231]:
                  - generic [ref=f1e232]: "6"
                  - generic [ref=f1e234]:
                    - generic [ref=f1e235]:
                      - generic [ref=f1e236]: Câu 6
                      - generic [ref=f1e237]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e239]:
                      - generic [ref=f1e240]:
                        - generic [ref=f1e241] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 6" [ref=f1e243]
                          - generic [ref=f1e245]:
                            - generic [ref=f1e246]: A.
                            - text: Lựa chọn A câu 6
                        - generic [ref=f1e247] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 6" [ref=f1e249]
                          - generic [ref=f1e251]:
                            - generic [ref=f1e252]: B.
                            - text: Lựa chọn B câu 6
                        - generic [ref=f1e253] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 6" [ref=f1e255]
                          - generic [ref=f1e257]:
                            - generic [ref=f1e258]: C.
                            - text: Lựa chọn C câu 6
                        - generic [ref=f1e259] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 6" [ref=f1e261]
                          - generic [ref=f1e263]:
                            - generic [ref=f1e264]: D.
                            - text: Lựa chọn D câu 6
                - generic [ref=f1e267]:
                  - generic [ref=f1e268]: "7"
                  - generic [ref=f1e270]:
                    - generic [ref=f1e271]:
                      - generic [ref=f1e272]: Câu 7
                      - generic [ref=f1e273]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e275]:
                      - generic [ref=f1e276]:
                        - generic [ref=f1e277] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 7" [ref=f1e279]
                          - generic [ref=f1e281]:
                            - generic [ref=f1e282]: A.
                            - text: Lựa chọn A câu 7
                        - generic [ref=f1e283] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 7" [ref=f1e285]
                          - generic [ref=f1e287]:
                            - generic [ref=f1e288]: B.
                            - text: Lựa chọn B câu 7
                        - generic [ref=f1e289] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 7" [ref=f1e291]
                          - generic [ref=f1e293]:
                            - generic [ref=f1e294]: C.
                            - text: Lựa chọn C câu 7
                        - generic [ref=f1e295] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 7" [ref=f1e297]
                          - generic [ref=f1e299]:
                            - generic [ref=f1e300]: D.
                            - text: Lựa chọn D câu 7
                - generic [ref=f1e303]:
                  - generic [ref=f1e304]: "8"
                  - generic [ref=f1e306]:
                    - generic [ref=f1e307]:
                      - generic [ref=f1e308]: Câu 8
                      - generic [ref=f1e309]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e311]:
                      - generic [ref=f1e312]:
                        - generic [ref=f1e313] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 8" [ref=f1e315]
                          - generic [ref=f1e317]:
                            - generic [ref=f1e318]: A.
                            - text: Lựa chọn A câu 8
                        - generic [ref=f1e319] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 8" [ref=f1e321]
                          - generic [ref=f1e323]:
                            - generic [ref=f1e324]: B.
                            - text: Lựa chọn B câu 8
                        - generic [ref=f1e325] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 8" [ref=f1e327]
                          - generic [ref=f1e329]:
                            - generic [ref=f1e330]: C.
                            - text: Lựa chọn C câu 8
                        - generic [ref=f1e331] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 8" [ref=f1e333]
                          - generic [ref=f1e335]:
                            - generic [ref=f1e336]: D.
                            - text: Lựa chọn D câu 8
                - generic [ref=f1e339]:
                  - generic [ref=f1e340]: "9"
                  - generic [ref=f1e342]:
                    - generic [ref=f1e343]:
                      - generic [ref=f1e344]: Câu 9
                      - generic [ref=f1e345]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e347]:
                      - generic [ref=f1e348]:
                        - generic [ref=f1e349] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 9" [ref=f1e351]
                          - generic [ref=f1e353]:
                            - generic [ref=f1e354]: A.
                            - text: Lựa chọn A câu 9
                        - generic [ref=f1e355] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 9" [ref=f1e357]
                          - generic [ref=f1e359]:
                            - generic [ref=f1e360]: B.
                            - text: Lựa chọn B câu 9
                        - generic [ref=f1e361] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 9" [ref=f1e363]
                          - generic [ref=f1e365]:
                            - generic [ref=f1e366]: C.
                            - text: Lựa chọn C câu 9
                        - generic [ref=f1e367] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 9" [ref=f1e369]
                          - generic [ref=f1e371]:
                            - generic [ref=f1e372]: D.
                            - text: Lựa chọn D câu 9
        - generic [ref=f1e374]:
          - generic [ref=f1e376]:
            - paragraph [ref=f1e377]: Thời gian còn lại
            - generic [ref=f1e378]: 00:59:51
          - generic [ref=f1e381]:
            - generic [ref=f1e382]: Tiến độ làm bài
            - generic [ref=f1e385]:
              - generic [ref=f1e386]:
                - tablist [ref=f1e387]:
                  - generic [ref=f1e389]:
                    - tab "P.1" [selected] [ref=f1e391] [cursor=pointer]
                    - tab "T.LUẬN" [ref=f1e393] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e396]:
                  - generic [ref=f1e397]:
                    - button "1" [ref=f1e398]
                    - button "2" [ref=f1e399]
                    - button "3" [ref=f1e400]
                    - button "4" [ref=f1e401]
                    - button "5" [ref=f1e402]
                    - button "6" [ref=f1e403]
                    - button "7" [ref=f1e404]
                    - button "8" [ref=f1e405]
                    - button "9" [ref=f1e406]
              - generic [ref=f1e407]:
                - generic [ref=f1e408]:
                  - generic [ref=f1e409]: "Đã làm: 3"
                  - generic [ref=f1e410]: "Tổng: 10"
                - status [ref=f1e411]: Đã lưu
                - button "NỘP BÀI THI" [ref=f1e412] [cursor=pointer]
  - generic [ref=f1e418] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e419]
    - generic [ref=f1e423]:
      - button "Open issues overlay" [ref=f1e424]:
        - generic [ref=f1e425]:
          - generic [aria-hidden] [ref=f1e426]: "4"
          - generic [ref=f1e427]: "5"
        - generic [ref=f1e428]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e429]: s
      - button "Collapse issues badge" [ref=f1e430]
  - alert [ref=f1e433]
```

# Test source

```ts
  1   | import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
  2   | import { draftKey } from '../../integration/att/att.helper';
  3   | 
  4   | async function setup(att: any) {
  5   |   const set = await att.set([{ codes: ['101'], layout: [[10]], richOptions: true, hasEssay: true, types: { 2: 'MULTIPLE_CHOICE', 10: 'ESSAY' } }]);
  6   |   const session = await att.session(set.examSetId, { duration: 60 });
  7   |   const sv = att.students[0];
  8   |   await att.register(session.examSessionId, sv);
  9   |   return { set, session, sv, q: set.exams[0].questionIds as string[] };
  10  | }
  11  | 
  12  | async function answerFirstDraft(page: any, ui: any) {
  13  |   await ui.choose(1, 'A');
  14  |   await ui.choose(2, 'A');
  15  |   await ui.choose(2, 'C');
  16  |   await page.getByRole('tab', { name: /TỰ LUẬN/ }).click();
  17  |   await page.locator('textarea').first().fill('Kiểm thử hộp đen là...');
  18  | }
  19  | 
  20  | const readDraft = async (att: any, sessionId: string, studentId: string) => {
  21  |   const hash: Record<string, string> = await att.redis.hgetall(draftKey(sessionId, studentId));
  22  |   return Object.fromEntries(Object.entries(hash).map(([k, v]) => [k, JSON.parse(v).answer]));
  23  | };
  24  | 
  25  | test('ST-ATT003-01 - Tự động lưu bản nháp khi chọn hoặc nhập đáp án', async ({ page, att }) => {
  26  |   test.setTimeout(150000);
  27  |   const { session, sv, q } = await setup(att);
  28  |   att.track(draftKey(session.examSessionId, sv.studentId));
  29  |   const ui = await enterExam(page, att, session, sv.username);
  30  | 
  31  |   const saved = ui.waitDraftSaved();
  32  |   await answerFirstDraft(page, ui);
  33  |   const res = await saved;
  34  |   expect(res.ok()).toBe(true);
  35  |   expect((await res.json()).success).toBe(true);
  36  |   await expect.poll(async () => {
  37  |     const latest = await readDraft(att, session.examSessionId, sv.studentId);
  38  |     return [latest[`qid:${q[0]}`], [...(latest[`qid:${q[1]}`] ?? [])].sort(), latest[`qid:${q[9]}`]?.content];
  39  |   }, { timeout: 25000 }).toEqual(['A', ['A', 'C'], 'Kiểm thử hộp đen là...']);
  40  | 
  41  |   await ui.assertDraftSaved();
  42  |   const draft = await readDraft(att, session.examSessionId, sv.studentId);
  43  |   expect(draft[`qid:${q[0]}`]).toBe('A');
  44  |   expect([...(draft[`qid:${q[1]}`] ?? [])].sort()).toEqual(['A', 'C']);
  45  |   expect(draft[`qid:${q[9]}`]).toMatchObject({ content: 'Kiểm thử hộp đen là...' });
  46  |   await page.getByRole('tab', { name: /PHẦN 1/ }).click();
  47  |   expect(await ui.isChosen(1, 'A')).toBe(true);
  48  |   expect(await ui.isChosen(2, 'C')).toBe(true);
  49  |   await page.getByRole('tab', { name: /TỰ LUẬN/ }).click();
  50  |   await expect(page.locator('textarea').first()).toHaveValue('Kiểm thử hộp đen là...');
  51  | 
  52  |   await test.step('Lưu lỗi mạng một lần, không báo đã lưu trước khi retry thành công',async()=>{
  53  |     const pattern='**/exam-attempts/draft';
  54  |     let aborted=false;
  55  |     const failOnce=async(route: import('@playwright/test').Route)=>{
  56  |       if(route.request().method()==='POST'&&!aborted){aborted=true;await route.abort('failed');}
  57  |       else await route.continue();
  58  |     };
  59  |     await page.route(pattern,failOnce);
  60  |     try{
  61  |       await page.locator('textarea').first().fill('Kiểm thử lại sau lỗi mạng');
  62  |       await expect(ui.draftSaveStatus()).toHaveAttribute('data-draft-save-status','error',{timeout:15000});
  63  |       expect(aborted).toBe(true);
  64  |       expect((await readDraft(att,session.examSessionId,sv.studentId))[`qid:${q[9]}`]?.content).toBe('Kiểm thử hộp đen là...');
  65  |       await ui.assertDraftSaved(30000);
  66  |       await expect.poll(async()=>(await readDraft(att,session.examSessionId,sv.studentId))[`qid:${q[9]}`]?.content).toBe('Kiểm thử lại sau lỗi mạng');
  67  |     }finally{await page.unroute(pattern,failOnce);}
  68  |   });
  69  | });
  70  | 
  71  | test('ST-ATT003-02 - Bản nháp được ghi đè theo từng câu khi đổi đáp án', async ({ page, att }) => {
  72  |   test.setTimeout(150000);
  73  |   const { session, sv, q } = await setup(att);
  74  |   att.track(draftKey(session.examSessionId, sv.studentId));
  75  |   const ui = await enterExam(page, att, session, sv.username);
  76  |   await answerFirstDraft(page, ui);
  77  |   await expect.poll(async () => (await readDraft(att, session.examSessionId, sv.studentId))[`qid:${q[9]}`]?.content, { timeout: 25000 }).toBe('Kiểm thử hộp đen là...');
  78  | 
  79  |   await page.getByRole('tab', { name: /PHẦN 1/ }).click();
  80  |   // Hold the real first request in flight while changing the answer again.
  81  |   // The request is forwarded to BE; no success response or Redis data is mocked.
  82  |   let release!: () => void;
  83  |   let started!: () => void;
  84  |   const inFlight = new Promise<void>(resolve => { started=resolve; });
  85  |   const hold = new Promise<void>(resolve => { release=resolve; });
  86  |   let first = true;
  87  |   const routePattern = '**/exam-attempts/draft';
  88  |   const holdFirst = async (route: import('@playwright/test').Route) => {
  89  |     if (route.request().method()==='POST' && first) {
  90  |       first=false;
  91  |       const response = await route.fetch();
  92  |       started();
  93  |       await hold;
> 94  |       await route.fulfill({ response });
      |                   ^ Error: route.fulfill: Route is already handled!
  95  |       return;
  96  |     }
  97  |     await route.continue();
  98  |   };
  99  |   await ui.assertDraftSaved();
  100 |   await page.route(routePattern,holdFirst);
  101 |   try {
  102 |     await ui.choose(1, 'B');
  103 |     let timeout: ReturnType<typeof setTimeout> | undefined;
  104 |     try { await Promise.race([inFlight, new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('No draft request started')),15000);})]); }
  105 |     finally { clearTimeout(timeout); }
  106 |     await expect(ui.draftSaveStatus()).toHaveAttribute('data-draft-save-status','saving');
  107 |     await ui.choose(1,'D');
  108 |     await expect(ui.draftSaveStatus()).toHaveAttribute('data-draft-save-status','saving');
  109 |   } finally {
  110 |     release();
  111 |     await page.unroute(routePattern,holdFirst);
  112 |   }
  113 |   await expect.poll(async () => (await readDraft(att, session.examSessionId, sv.studentId))[`qid:${q[0]}`], { timeout: 25000 }).toBe('D');
  114 |   const draft = await readDraft(att, session.examSessionId, sv.studentId);
  115 |   await ui.assertDraftSaved();
  116 |   expect([...(draft[`qid:${q[1]}`] ?? [])].sort()).toEqual(['A', 'C']);
  117 |   expect(draft[`qid:${q[9]}`]).toMatchObject({ content: 'Kiểm thử hộp đen là...' });
  118 | });
  119 | 
```