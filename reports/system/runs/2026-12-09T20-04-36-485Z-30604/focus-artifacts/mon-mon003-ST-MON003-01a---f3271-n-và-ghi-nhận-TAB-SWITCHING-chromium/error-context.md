# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon003.spec.ts >> ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING
- Location: tests\system\mon\mon003.spec.ts:4:1

# Error details

```
Error: page.evaluate: ReferenceError: kind is not defined
    at eval (eval at evaluate (:370:30), <anonymous>:1:7)
    at UtilityScript.evaluate (<anonymous>:372:16)
    at UtilityScript.<anonymous> (<anonymous>:1:44)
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
                    - generic [ref=f1e48]: Nhóm 1
                  - generic [ref=f1e49]:
                    - generic [ref=f1e50]: "1"
                    - generic [ref=f1e52]:
                      - generic [ref=f1e53]:
                        - generic [ref=f1e54]: Câu 1
                        - generic [ref=f1e55]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e57]:
                        - generic [ref=f1e58]:
                          - generic [ref=f1e59] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 1" [ref=f1e61]
                            - generic [ref=f1e63]:
                              - generic [ref=f1e64]: A.
                              - text: Lựa chọn A câu 1
                          - generic [ref=f1e65] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 1" [ref=f1e67]
                            - generic [ref=f1e69]:
                              - generic [ref=f1e70]: B.
                              - text: Lựa chọn B câu 1
                          - generic [ref=f1e71] [cursor=pointer]:
                            - radio "C. Lựa chọn C câu 1" [ref=f1e73]
                            - generic [ref=f1e75]:
                              - generic [ref=f1e76]: C.
                              - text: Lựa chọn C câu 1
                          - generic [ref=f1e77] [cursor=pointer]:
                            - radio "D. Lựa chọn D câu 1" [ref=f1e79]
                            - generic [ref=f1e81]:
                              - generic [ref=f1e82]: D.
                              - text: Lựa chọn D câu 1
                - generic [ref=f1e85]:
                  - generic [ref=f1e86]: "2"
                  - generic [ref=f1e88]:
                    - generic [ref=f1e89]:
                      - generic [ref=f1e90]: Câu 2
                      - generic [ref=f1e91]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e93]:
                      - generic [ref=f1e94]:
                        - generic [ref=f1e95] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 2" [ref=f1e97]
                          - generic [ref=f1e99]:
                            - generic [ref=f1e100]: A.
                            - text: Lựa chọn A câu 2
                        - generic [ref=f1e101] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 2" [ref=f1e103]
                          - generic [ref=f1e105]:
                            - generic [ref=f1e106]: B.
                            - text: Lựa chọn B câu 2
                        - generic [ref=f1e107] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 2" [ref=f1e109]
                          - generic [ref=f1e111]:
                            - generic [ref=f1e112]: C.
                            - text: Lựa chọn C câu 2
                        - generic [ref=f1e113] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 2" [ref=f1e115]
                          - generic [ref=f1e117]:
                            - generic [ref=f1e118]: D.
                            - text: Lựa chọn D câu 2
                - generic [ref=f1e121]:
                  - generic [ref=f1e122]: "3"
                  - generic [ref=f1e124]:
                    - generic [ref=f1e125]:
                      - generic [ref=f1e126]: Câu 3
                      - generic [ref=f1e127]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e129]:
                      - generic [ref=f1e130]:
                        - generic [ref=f1e131] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 3" [ref=f1e133]
                          - generic [ref=f1e135]:
                            - generic [ref=f1e136]: A.
                            - text: Lựa chọn A câu 3
                        - generic [ref=f1e137] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 3" [ref=f1e139]
                          - generic [ref=f1e141]:
                            - generic [ref=f1e142]: B.
                            - text: Lựa chọn B câu 3
                        - generic [ref=f1e143] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 3" [ref=f1e145]
                          - generic [ref=f1e147]:
                            - generic [ref=f1e148]: C.
                            - text: Lựa chọn C câu 3
                        - generic [ref=f1e149] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 3" [ref=f1e151]
                          - generic [ref=f1e153]:
                            - generic [ref=f1e154]: D.
                            - text: Lựa chọn D câu 3
        - generic [ref=f1e156]:
          - generic [ref=f1e158]:
            - paragraph [ref=f1e159]: Thời gian còn lại
            - generic [ref=f1e160]: 00:59:20
          - generic [ref=f1e163]:
            - generic [ref=f1e164]: Tiến độ làm bài
            - generic [ref=f1e167]:
              - generic [ref=f1e168]:
                - tablist [ref=f1e169]:
                  - tab "P.1" [selected] [ref=f1e173] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e176]:
                  - generic [ref=f1e177]:
                    - button "1" [ref=f1e178]
                    - button "2" [ref=f1e179]
                    - button "3" [ref=f1e180]
              - generic [ref=f1e181]:
                - generic [ref=f1e182]:
                  - generic [ref=f1e183]: "Đã làm: 0"
                  - generic [ref=f1e184]: "Tổng: 3"
                - button "NỘP BÀI THI" [ref=f1e185] [cursor=pointer]
  - generic [ref=f1e191] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e192]
    - generic [ref=f1e196]:
      - button "Open issues overlay" [ref=f1e197]:
        - generic [ref=f1e198]:
          - generic [aria-hidden] [ref=f1e199]: "3"
          - generic [ref=f1e200]: "4"
        - generic [ref=f1e201]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e202]: s
      - button "Collapse issues badge" [ref=f1e203]
  - alert [ref=f1e206]
```