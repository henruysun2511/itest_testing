# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon001.spec.ts >> ST-MON001-02c - WINDOW_BLUR cập nhật giám sát và nhật ký không reload
- Location: tests\system\mon\mon001.spec.ts:4:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Giám sát vi phạm: SV02 (WINDOW_BLUR)', { exact: true })
Expected: visible
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Giám sát vi phạm: SV02 (WINDOW_BLUR)', { exact: true }) with timeout 20000ms
  - waiting for getByText('Giám sát vi phạm: SV02 (WINDOW_BLUR)', { exact: true })

```

```yaml
- banner:
  - text: i iTEST TEACHER
  - menu:
    - menuitem "solution Quản lý thi":
      - img "solution"
      - text: Quản lý thi
    - menuitem "database Ngân hàng đề":
      - img "database"
      - text: Ngân hàng đề
    - menuitem "form Chấm tự luận":
      - img "form"
      - text: Chấm tự luận
  - img "bell"
  - superscript
  - text: Test Teacher One Giảng viên
  - img "user"
- main:
  - 'heading "team Ca thi: STMON-cb6cae6c-f4c27c62 Trực tuyến" [level=4]':
    - img "team"
    - text: "Ca thi: STMON-cb6cae6c-f4c27c62 Trực tuyến"
  - text: "Phòng: P.A101 • Giám thị: Test Teacher One IN_PROGRESS"
  - button "lock Khóa ca thi":
    - img "lock"
    - text: Khóa ca thi
  - button "pause-circle Tạm dừng":
    - img "pause-circle"
    - text: Tạm dừng
  - button "stop Kết thúc & Thu bài":
    - img "stop"
    - text: Kết thúc & Thu bài
  - main:
    - tablist:
      - tab "thunderbolt Theo dõi trực tuyến" [selected]:
        - img "thunderbolt"
        - text: Theo dõi trực tuyến
      - tab "file-text Danh sách chi tiết (Table)":
        - img "file-text"
        - text: Danh sách chi tiết (Table)
      - tab "warning Nhật ký vi phạm":
        - img "warning"
        - text: Nhật ký vi phạm
      - tab "user Danh sách thí sinh":
        - img "user"
        - text: Danh sách thí sinh
      - tab "file-text Đề thi":
        - img "file-text"
        - text: Đề thi
    - tabpanel "thunderbolt Theo dõi trực tuyến":
      - img "team"
      - text: Tổng số
      - heading "1" [level=4]
      - img "thunderbolt"
      - text: Đang thi
      - heading "1" [level=4]
      - img "warning"
      - text: Có vi phạm
      - heading "1" [level=4]
      - img "check-circle"
      - text: Đã nộp
      - heading "0" [level=4]
      - status:
        - img "warning"
        - text: "Thí sinh cần chú ý: 1"
      - heading "Tất cả thí sinh trực tuyến" [level=5]
      - strong: STMON
      - text: "SV02 IP: 127.0.0.1 Đang làm bài"
      - img "warning"
      - text: "Vi phạm: 1 lần"
      - list:
        - listitem:
          - img "pause-circle"
        - listitem:
          - img "logout"
        - listitem:
          - img "save"
        - listitem:
          - img "thunderbolt"
        - listitem:
          - img "alert"
      - img "history"
      - text: Vi phạm mới nhất
      - superscript: "1"
      - list:
        - listitem:
          - strong: Test Student Two
          - text: 04:22:11 Mất kết nối mạng SV02
- alert
```

```
Tearing down "actorPage" exceeded the test timeout of 120000ms.
```