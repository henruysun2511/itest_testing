# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst002.spec.ts >> ST-QST002-01a - Admin creates an exam from PDF with AI
- Location: tests\system\qst\qst002.spec.ts:9:1

# Error details

```
Test timeout of 180000ms exceeded.
```

```
Error: page.waitForResponse: Target page, context or browser has been closed
```

```
Error: apiRequestContext.delete: Target page, context or browser has been closed
```

# Page snapshot

```yaml
- generic [ref=f1e1]:
  - generic [ref=f1e3]:
    - complementary [ref=f1e4]:
      - generic [ref=f1e6]:
        - generic [ref=f1e8]:
          - generic [ref=f1e9]: i
          - generic [ref=f1e10]: iTEST ADMIN
        - menu [ref=f1e12]:
          - menuitem "dashboard Tổng quan" [ref=f1e13] [cursor=pointer]:
            - img "dashboard" [ref=f1e14]
            - generic [ref=f1e17]: Tổng quan
          - menuitem "user Quản lý người dùng" [ref=f1e18] [cursor=pointer]:
            - img "user" [ref=f1e19]
            - generic [ref=f1e22]: Quản lý người dùng
          - menuitem "bank Quản lý chung" [ref=f1e23] [cursor=pointer]:
            - img "bank" [ref=f1e24]
            - generic [ref=f1e27]: Quản lý chung
          - menuitem "database Ngân hàng đề thi" [ref=f1e28] [cursor=pointer]:
            - img "database" [ref=f1e29]
            - generic [ref=f1e32]: Ngân hàng đề thi
          - menuitem "schedule Quản lý thi" [ref=f1e33] [cursor=pointer]:
            - img "schedule" [ref=f1e34]
            - generic [ref=f1e37]: Quản lý thi
          - menuitem "form Phân công chấm tự luận" [ref=f1e38] [cursor=pointer]:
            - img "form" [ref=f1e39]
            - generic [ref=f1e43]: Phân công chấm tự luận
          - menuitem "setting Cài đặt chung" [ref=f1e44] [cursor=pointer]:
            - img "setting" [ref=f1e45]
            - generic [ref=f1e48]: Cài đặt chung
        - button [ref=f1e50] [cursor=pointer]:
          - img "logout" [ref=f1e51]
          - text: Đăng xuất
    - generic [ref=f1e54]:
      - banner [ref=f1e55]:
        - button [ref=f1e56] [cursor=pointer]:
          - img "menu-fold" [ref=f1e58]
      - main [ref=f1e61]:
        - generic [ref=f1e63]:
          - generic [ref=f1e64]:
            - tablist [ref=f1e65]:
              - generic [ref=f1e67]:
                - tab "Danh sách đề thi" [ref=f1e69] [cursor=pointer]
                - tab "Tạo đề thi mới" [selected] [ref=f1e71] [cursor=pointer]
            - generic:
              - generic:
                - tabpanel "Tạo đề thi mới"
          - generic [ref=f1e74]:
            - generic [ref=f1e75]:
              - generic [ref=f1e76]:
                - heading "Tạo đề thi mới" [level=1] [ref=f1e77]
                - paragraph [ref=f1e78]: Upload PDF và để AI hỗ trợ bạn phân tích câu hỏi
              - generic [ref=f1e79]:
                - button "delete Xóa dữ liệu cũ" [ref=f1e80] [cursor=pointer]:
                  - img "delete" [ref=f1e82]
                  - generic [ref=f1e85]: Xóa dữ liệu cũ
                - button "save Lưu toàn bộ đề thi" [ref=f1e86] [cursor=pointer]:
                  - img "save" [ref=f1e88]
                  - generic [ref=f1e91]: Lưu toàn bộ đề thi
            - generic [ref=f1e92]:
              - generic [ref=f1e95]:
                - heading [level=3] [ref=f1e97]:
                  - img "edit" [ref=f1e98]
                  - text: Thông tin cơ bản
                - generic [ref=f1e101]:
                  - generic [ref=f1e103]:
                    - generic [ref=f1e105]:
                      - text: "*"
                      - generic [ref=f1e106]: Tiêu đề đề thi
                    - textbox "* Tiêu đề đề thi" [ref=f1e110]:
                      - /placeholder: "Ví dụ: Đề thi THPT Quốc Gia 2024"
                      - text: STQST-8f08ec09-ai-created-exam
                  - generic [ref=f1e112]:
                    - generic [ref=f1e114]:
                      - text: "*"
                      - generic [ref=f1e115]: Mã đề (Nhiều mã)
                      - img "question-circle" [ref=f1e116]
                    - generic [ref=f1e123]:
                      - generic [ref=f1e124]:
                        - generic "STQ2" [ref=f1e126]:
                          - generic [aria-hidden] [ref=f1e128] [cursor=pointer]
                        - combobox "* Mã đề (Nhiều mã) question-circle" [ref=f1e133]
                      - img "down" [ref=f1e135]
                  - generic [ref=f1e139]:
                    - generic [ref=f1e141]:
                      - text: "*"
                      - generic [ref=f1e142]: Bộ đề thi
                    - generic [ref=f1e146] [cursor=pointer]:
                      - generic [ref=f1e147]:
                        - generic "STQST-8f08ec09-set" [ref=f1e148]
                        - combobox "* Bộ đề thi" [ref=f1e149]
                      - img "down" [ref=f1e151]
                  - generic [ref=f1e159] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [ref=f1e161]
                    - generic [ref=f1e163]: Đề thi có phần tự luận (Essay)
                  - generic [ref=f1e164]:
                    - generic [ref=f1e165]: File đề thi (PDF)
                    - generic [ref=f1e166]:
                      - button "file-pdf Chọn file PDF" [ref=f1e169] [cursor=pointer]:
                        - img "file-pdf" [ref=f1e171]
                        - generic [ref=f1e174]: Chọn file PDF
                      - generic [ref=f1e177]:
                        - img "paper-clip" [ref=f1e179]
                        - generic "system-ai-fixture.pdf" [ref=f1e182]
                        - button [ref=f1e184] [cursor=pointer]:
                          - img "delete" [ref=f1e186]
                    - paragraph [ref=f1e189]: ✓ Đã sẵn sàng để phân tích
                  - button "robot Phân tích bằng AI" [ref=f1e190] [cursor=pointer]:
                    - img "robot" [ref=f1e192]
                    - generic [ref=f1e195]: Phân tích bằng AI
              - generic [ref=f1e197]:
                - generic [ref=f1e198]: Chế độ chỉnh sửa đang bật
                - generic [ref=f1e202]:
                  - generic [ref=f1e203]:
                    - generic [ref=f1e204]:
                      - generic [ref=f1e205]:
                        - img "book" [ref=f1e206]
                        - text: Phần số 1
                      - 'textbox "Tiêu đề phần (vd: Listening Section 1)" [ref=f1e209]': "PART 1: READING COMPREHENSION"
                    - button "delete Xóa Part" [ref=f1e210] [cursor=pointer]:
                      - img "delete" [ref=f1e212]
                      - generic [ref=f1e215]: Xóa Part
                  - generic [ref=f1e216]:
                    - generic [ref=f1e217]:
                      - img "info-circle" [ref=f1e218]
                      - generic [ref=f1e222]: Hướng dẫn làm bài
                    - textbox "Mô tả hướng dẫn cho thí sinh..." [ref=f1e223]
                  - generic [ref=f1e224]:
                    - generic [ref=f1e225]: Media của Part (Audio/Hình ảnh chung)
                    - button "upload Thêm file (Ảnh/Audio)" [ref=f1e229] [cursor=pointer]:
                      - img "upload" [ref=f1e231]
                      - generic [ref=f1e234]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e235]:
                    - generic [ref=f1e236]:
                      - heading "Nhóm câu hỏi" [level=4] [ref=f1e237]
                      - button "plus Thêm nhóm" [ref=f1e238] [cursor=pointer]:
                        - img "plus" [ref=f1e240]
                        - generic [ref=f1e244]: Thêm nhóm
                    - generic [ref=f1e245]:
                      - generic [ref=f1e246]:
                        - generic [ref=f1e247]:
                          - generic [ref=f1e248]:
                            - img "tags" [ref=f1e249]
                            - generic [ref=f1e252]: "Nhóm câu:"
                          - generic [ref=f1e253]:
                            - generic [ref=f1e254]:
                              - generic "1" [ref=f1e256]:
                                - generic [aria-hidden] [ref=f1e258] [cursor=pointer]
                              - generic "2" [ref=f1e263]:
                                - generic [aria-hidden] [ref=f1e265] [cursor=pointer]
                              - generic "3" [ref=f1e270]:
                                - generic [aria-hidden] [ref=f1e272] [cursor=pointer]
                              - combobox [ref=f1e277]
                            - img "down" [ref=f1e279]
                        - button "delete Xóa nhóm" [ref=f1e282] [cursor=pointer]:
                          - img "delete" [ref=f1e284]
                          - generic [ref=f1e287]: Xóa nhóm
                      - textbox "Hướng dẫn hoặc văn bản đọc hiểu cho nhóm câu hỏi này..." [ref=f1e288]: "Group 1: Read the passage and answer Questions 1-3. Lan has two red books and one blue book. She studies at home."
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e293] [cursor=pointer]:
                        - img "upload" [ref=f1e295]
                        - generic [ref=f1e298]: Thêm file (Ảnh/Audio)
                    - generic [ref=f1e299]:
                      - generic [ref=f1e300]:
                        - generic [ref=f1e301]:
                          - generic [ref=f1e302]:
                            - img "tags" [ref=f1e303]
                            - generic [ref=f1e306]: "Nhóm câu:"
                          - generic [ref=f1e307]:
                            - generic [ref=f1e308]:
                              - generic "4" [ref=f1e310]:
                                - generic [aria-hidden] [ref=f1e312] [cursor=pointer]
                              - generic "5" [ref=f1e317]:
                                - generic [aria-hidden] [ref=f1e319] [cursor=pointer]
                              - combobox [ref=f1e324]
                            - img "down" [ref=f1e326]
                        - button "delete Xóa nhóm" [ref=f1e329] [cursor=pointer]:
                          - img "delete" [ref=f1e331]
                          - generic [ref=f1e334]: Xóa nhóm
                      - textbox "Hướng dẫn hoặc văn bản đọc hiểu cho nhóm câu hỏi này..." [ref=f1e335]: "Group 2: Read the passage and answer Questions 4-5. Minh rides a bicycle and visits the library on Monday."
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e340] [cursor=pointer]:
                        - img "upload" [ref=f1e342]
                        - generic [ref=f1e345]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e347]:
                    - generic [ref=f1e348]:
                      - generic [ref=f1e349]:
                        - generic [ref=f1e350]:
                          - generic [ref=f1e351]: CÂU 1
                          - generic [ref=f1e354] [cursor=pointer]:
                            - generic [ref=f1e355]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e356]
                              - combobox [ref=f1e357]
                            - img "setting" [ref=f1e359]
                        - generic [ref=f1e362]:
                          - button "plus Thêm câu phía trên" [ref=f1e363] [cursor=pointer]:
                            - img "plus" [ref=f1e365]
                            - generic [ref=f1e369]: Thêm câu phía trên
                          - button [ref=f1e370] [cursor=pointer]:
                            - img "delete" [ref=f1e372]
                      - generic [ref=f1e375]:
                        - generic [ref=f1e376]:
                          - img "question-circle" [ref=f1e377]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e381]: How many red books does Lan have?
                      - generic [ref=f1e382]:
                        - generic [ref=f1e383]:
                          - generic [ref=f1e384]: A
                          - textbox [ref=f1e385]: Two
                        - generic [ref=f1e386]:
                          - generic [ref=f1e387]: B
                          - textbox [ref=f1e388]: One
                        - generic [ref=f1e389]:
                          - generic [ref=f1e390]: C
                          - textbox [ref=f1e391]: Three
                        - generic [ref=f1e392]:
                          - generic [ref=f1e393]: D
                          - textbox [ref=f1e394]: Four
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e400] [cursor=pointer]:
                        - img "upload" [ref=f1e402]
                        - generic [ref=f1e405]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e407]:
                        - generic [ref=f1e408]:
                          - generic [ref=f1e409]: Đáp án đúng
                          - generic [ref=f1e410] [cursor=pointer]:
                            - generic [ref=f1e411]:
                              - generic "A. Two" [ref=f1e412]
                              - combobox [ref=f1e413]
                            - img "down" [ref=f1e415]
                        - generic [ref=f1e418]:
                          - generic [ref=f1e419]: Điểm
                          - spinbutton "0.0" [ref=f1e420]: "2"
                    - generic [ref=f1e421]:
                      - generic [ref=f1e422]:
                        - generic [ref=f1e423]:
                          - generic [ref=f1e424]: CÂU 2
                          - generic [ref=f1e427] [cursor=pointer]:
                            - generic [ref=f1e428]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e429]
                              - combobox [ref=f1e430]
                            - img "setting" [ref=f1e432]
                        - generic [ref=f1e435]:
                          - button "plus Thêm câu phía trên" [ref=f1e436] [cursor=pointer]:
                            - img "plus" [ref=f1e438]
                            - generic [ref=f1e442]: Thêm câu phía trên
                          - button [ref=f1e443] [cursor=pointer]:
                            - img "delete" [ref=f1e445]
                      - generic [ref=f1e448]:
                        - generic [ref=f1e449]:
                          - img "question-circle" [ref=f1e450]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e454]: What color is her other book?
                      - generic [ref=f1e455]:
                        - generic [ref=f1e456]:
                          - generic [ref=f1e457]: A
                          - textbox [ref=f1e458]: Blue
                        - generic [ref=f1e459]:
                          - generic [ref=f1e460]: B
                          - textbox [ref=f1e461]: Green
                        - generic [ref=f1e462]:
                          - generic [ref=f1e463]: C
                          - textbox [ref=f1e464]: White
                        - generic [ref=f1e465]:
                          - generic [ref=f1e466]: D
                          - textbox [ref=f1e467]: Yellow
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e473] [cursor=pointer]:
                        - img "upload" [ref=f1e475]
                        - generic [ref=f1e478]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e480]:
                        - generic [ref=f1e481]:
                          - generic [ref=f1e482]: Đáp án đúng
                          - generic [ref=f1e483] [cursor=pointer]:
                            - generic [ref=f1e484]:
                              - generic "A. Blue" [ref=f1e485]
                              - combobox [ref=f1e486]
                            - img "down" [ref=f1e488]
                        - generic [ref=f1e491]:
                          - generic [ref=f1e492]: Điểm
                          - spinbutton "0.0" [ref=f1e493]: "2"
                    - generic [ref=f1e494]:
                      - generic [ref=f1e495]:
                        - generic [ref=f1e496]:
                          - generic [ref=f1e497]: CÂU 3
                          - generic [ref=f1e500] [cursor=pointer]:
                            - generic [ref=f1e501]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e502]
                              - combobox [ref=f1e503]
                            - img "setting" [ref=f1e505]
                        - generic [ref=f1e508]:
                          - button "plus Thêm câu phía trên" [ref=f1e509] [cursor=pointer]:
                            - img "plus" [ref=f1e511]
                            - generic [ref=f1e515]: Thêm câu phía trên
                          - button [ref=f1e516] [cursor=pointer]:
                            - img "delete" [ref=f1e518]
                      - generic [ref=f1e521]:
                        - generic [ref=f1e522]:
                          - img "question-circle" [ref=f1e523]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e527]: Where does Lan study?
                      - generic [ref=f1e528]:
                        - generic [ref=f1e529]:
                          - generic [ref=f1e530]: A
                          - textbox [ref=f1e531]: At home
                        - generic [ref=f1e532]:
                          - generic [ref=f1e533]: B
                          - textbox [ref=f1e534]: At school
                        - generic [ref=f1e535]:
                          - generic [ref=f1e536]: C
                          - textbox [ref=f1e537]: At a cafe
                        - generic [ref=f1e538]:
                          - generic [ref=f1e539]: D
                          - textbox [ref=f1e540]: On a bus
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e546] [cursor=pointer]:
                        - img "upload" [ref=f1e548]
                        - generic [ref=f1e551]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e553]:
                        - generic [ref=f1e554]:
                          - generic [ref=f1e555]: Đáp án đúng
                          - generic [ref=f1e556] [cursor=pointer]:
                            - generic [ref=f1e557]:
                              - generic "A. At home" [ref=f1e558]
                              - combobox [ref=f1e559]
                            - img "down" [ref=f1e561]
                        - generic [ref=f1e564]:
                          - generic [ref=f1e565]: Điểm
                          - spinbutton "0.0" [ref=f1e566]: "2"
                    - generic [ref=f1e567]:
                      - generic [ref=f1e568]:
                        - generic [ref=f1e569]:
                          - generic [ref=f1e570]: CÂU 4
                          - generic [ref=f1e573] [cursor=pointer]:
                            - generic [ref=f1e574]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e575]
                              - combobox [ref=f1e576]
                            - img "setting" [ref=f1e578]
                        - generic [ref=f1e581]:
                          - button "plus Thêm câu phía trên" [ref=f1e582] [cursor=pointer]:
                            - img "plus" [ref=f1e584]
                            - generic [ref=f1e588]: Thêm câu phía trên
                          - button [ref=f1e589] [cursor=pointer]:
                            - img "delete" [ref=f1e591]
                      - generic [ref=f1e594]:
                        - generic [ref=f1e595]:
                          - img "question-circle" [ref=f1e596]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e600]: What does Minh ride?
                      - generic [ref=f1e601]:
                        - generic [ref=f1e602]:
                          - generic [ref=f1e603]: A
                          - textbox [ref=f1e604]: A bicycle
                        - generic [ref=f1e605]:
                          - generic [ref=f1e606]: B
                          - textbox [ref=f1e607]: A train
                        - generic [ref=f1e608]:
                          - generic [ref=f1e609]: C
                          - textbox [ref=f1e610]: A bus
                        - generic [ref=f1e611]:
                          - generic [ref=f1e612]: D
                          - textbox [ref=f1e613]: A car
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e619] [cursor=pointer]:
                        - img "upload" [ref=f1e621]
                        - generic [ref=f1e624]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e626]:
                        - generic [ref=f1e627]:
                          - generic [ref=f1e628]: Đáp án đúng
                          - generic [ref=f1e629] [cursor=pointer]:
                            - generic [ref=f1e630]:
                              - generic "A. A bicycle" [ref=f1e631]
                              - combobox [ref=f1e632]
                            - img "down" [ref=f1e634]
                        - generic [ref=f1e637]:
                          - generic [ref=f1e638]: Điểm
                          - spinbutton "0.0" [ref=f1e639]: "2"
                    - generic [ref=f1e640]:
                      - generic [ref=f1e641]:
                        - generic [ref=f1e642]:
                          - generic [ref=f1e643]: CÂU 5
                          - generic [ref=f1e646] [cursor=pointer]:
                            - generic [ref=f1e647]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e648]
                              - combobox [ref=f1e649]
                            - img "setting" [ref=f1e651]
                        - generic [ref=f1e654]:
                          - button "plus Thêm câu phía trên" [ref=f1e655] [cursor=pointer]:
                            - img "plus" [ref=f1e657]
                            - generic [ref=f1e661]: Thêm câu phía trên
                          - button [ref=f1e662] [cursor=pointer]:
                            - img "delete" [ref=f1e664]
                      - generic [ref=f1e667]:
                        - generic [ref=f1e668]:
                          - img "question-circle" [ref=f1e669]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e673]: When does Minh visit the library?
                      - generic [ref=f1e674]:
                        - generic [ref=f1e675]:
                          - generic [ref=f1e676]: A
                          - textbox [ref=f1e677]: Monday
                        - generic [ref=f1e678]:
                          - generic [ref=f1e679]: B
                          - textbox [ref=f1e680]: Tuesday
                        - generic [ref=f1e681]:
                          - generic [ref=f1e682]: C
                          - textbox [ref=f1e683]: Friday
                        - generic [ref=f1e684]:
                          - generic [ref=f1e685]: D
                          - textbox [ref=f1e686]: Sunday
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e692] [cursor=pointer]:
                        - img "upload" [ref=f1e694]
                        - generic [ref=f1e697]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e699]:
                        - generic [ref=f1e700]:
                          - generic [ref=f1e701]: Đáp án đúng
                          - generic [ref=f1e702] [cursor=pointer]:
                            - generic [ref=f1e703]:
                              - generic "A. Monday" [ref=f1e704]
                              - combobox [ref=f1e705]
                            - img "down" [ref=f1e707]
                        - generic [ref=f1e710]:
                          - generic [ref=f1e711]: Điểm
                          - spinbutton "0.0" [active] [ref=f1e712]: "2"
                    - generic [ref=f1e713]:
                      - button "plus Thêm câu hỏi Trắc nghiệm" [ref=f1e714] [cursor=pointer]:
                        - img "plus" [ref=f1e716]
                        - generic [ref=f1e720]: Thêm câu hỏi Trắc nghiệm
                      - button "file-text Thêm câu hỏi Tự luận" [ref=f1e721] [cursor=pointer]:
                        - img "file-text" [ref=f1e723]
                        - generic [ref=f1e726]: Thêm câu hỏi Tự luận
                - button "plus-circle Thêm Part mới (Phần thi mới)" [ref=f1e727] [cursor=pointer]:
                  - img "plus-circle" [ref=f1e729]
                  - generic [ref=f1e733]: Thêm Part mới (Phần thi mới)
  - button "Open Next.js Dev Tools" [ref=f1e739] [cursor=pointer]
  - alert [ref=f1e743]
```

# Test source

```ts
  1  | import { AdminExamListPage } from '../../../playwright/pages/admin/exam-list.page';
  2  | import { readFile } from 'node:fs/promises';
  3  | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  4  | import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  5  | import { environment } from '../../../config/environment';
  6  | import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
  7  | import { test, expect } from '../../../playwright/fixtures/qst.fixture';
  8  | 
  9  | test('ST-QST002-01a - Admin creates an exam from PDF with AI', async ({ page, exm }) => {
  10 |   test.setTimeout(180000);
  11 |   test.skip(process.env.SYSTEM_AI_INTEGRATION !== 'yes', 'Requires the configured Gemini integration and source PDF');
  12 |   test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');
  13 |   const pdfPath = process.env.SYSTEM_QST_EXAM_PDF;
  14 |   test.skip(!pdfPath, 'Set SYSTEM_QST_EXAM_PDF to the approved five-question fixture PDF');
  15 | 
  16 |   const set = await exm.set();
  17 |   const title = `${exm.namespace}-ai-created-exam`;
  18 |   const token = await exm.token(SEED_ACCOUNTS.ADMIN);
  19 |   let objectKey: string | undefined;
  20 |   await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  21 |   const editor = new AdminExamCreatePage(page);
  22 |   await editor.open();
  23 |   await editor.fillBasics({ title, codes: ['STQ2'], examSetName: set.name });
  24 | 
  25 |   try {
  26 |     const upload = await editor.uploadPdf({ name: 'system-ai-fixture.pdf', mimeType: 'application/pdf', buffer: await readFile(pdfPath!) });
  27 |     objectKey = upload.data.objectKey;
  28 |     const parsed = await editor.analyzePdf();
  29 |     expect(parsed.success).toBe(true);
  30 |     const data = parsed.data;
  31 |     expect(data.parts).toHaveLength(1);
  32 |     expect(data.parts[0].questionGroups).toHaveLength(2);
  33 |     expect(data.parts[0].questions).toHaveLength(5);
  34 |     await expect(editor.questionBlocks()).toHaveCount(5);
  35 |     await editor.fillAnswerAndPoints();
  36 |     const response = await editor.save();
  37 |     expect(response.ok()).toBe(true);
  38 |     const body = await response.json();
  39 |     expect(body.success).toBe(true);
  40 |     exm.examIds.push(body.data.examId);
  41 | 
  42 |     const saved = await exm.db.exam.findUniqueOrThrow({
  43 |       where: { examId: body.data.examId },
  44 |       include: { parts: { include: { questionGroup: { include: { questions: { include: { answers: true } } } } } } },
  45 |     });
  46 |     expect(saved.status).toBe('ACCEPTED');
  47 |     expect(saved.parts).toHaveLength(1);
  48 |     expect(saved.parts[0].questionGroup).toHaveLength(2);
  49 |     const questions = saved.parts.flatMap(part => part.questionGroup.flatMap(group => group.questions));
  50 |     expect(questions).toHaveLength(5);
  51 |     questions.forEach(question => exm.questionIds.push(question.questionId));
  52 |     const answers = await exm.db.questionAnswer.findMany({ where: { examId: saved.examId, questionId: { in: questions.map(q => q.questionId) } } });
  53 |     expect(answers).toHaveLength(5);
  54 |     for (const answer of answers) { expect(answer.correctAnswer).toEqual(['A']); expect(answer.points).toBe(2); }
  55 |     const list = new AdminExamListPage(page);
  56 |     await list.find(title);
  57 |     await expect(list.row(saved.examId)).toContainText(title);
  58 |     await expect(list.row(saved.examId)).toContainText('Đã duyệt');
  59 |   } finally {
  60 |     if (objectKey) {
> 61 |       await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
     |                                ^ Error: apiRequestContext.delete: Target page, context or browser has been closed
  62 |         headers: { Authorization: `Bearer ${token}` }, data: { filePath: objectKey },
  63 |       });
  64 |     }
  65 |   }
  66 | });
  67 | 
```