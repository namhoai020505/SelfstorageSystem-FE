# Nhật Ký Lỗi & Lưu Ý Phòng Tránh FE (`ER/errorCode.md`)

> File này ghi lại các lỗi đã gặp hoặc các bẫy kỹ thuật đã phát hiện trong quá trình tích hợp `SelfstorageSystem-FE` với `SelfStorageSystem-BE` để quét lại trước khi code các bước tiếp theo, tránh lặp lại sai sót.

---

## 1. `edit_file` thay thế hàng loạt ngoài ý muốn khi `Target` không duy nhất
- **Vị trí:** `FE/src/pages/CustomerStoragePass.jsx` (Wave 2)
- **Nguyên nhân:** Truyền `Target` quá ngắn/chung chung (`    </div>`) vào `edit_file`. Tool sẽ thay thế **toàn bộ** mọi vị trí khớp trong file (đã xảy ra 66 lần thay thế nhầm trong file, phải `git checkout` để làm lại).
- **Cách phòng tránh:**
  - Luôn lấy `Target` đủ dài và duy nhất (bao gồm cả dòng trước/sau hoặc phần kết thúc component `);\n}`).
  - Kiểm tra kỹ số lượng `Made X replacement(s)` trong kết quả trả về của `edit_file`.

---

## 2. Lệch prefix route giữa `/v1/staff/...` và `/staff/...` khi gọi `apiClient`
- **Vị trí:** `FE/src/services/api/staffRentalApi.js` (Wave 2)
- **Nguyên nhân:** `apiClient` (`FE/src/api/apiClient.js`) đã gắn sẵn `/api` trong `baseURL`. Một số endpoint cũ trong `staffRentalApi.js` dùng `/v1/staff/...` (`StaffV1Controller`), nhưng các endpoint `agreements/{agreementId}/items`, `items/history`, `items/{itemId}/verify` trên BE nằm ở `StaffController` với `[Route("api/staff")]` (không có `v1`). Nếu gọi `/v1/staff/agreements/...` sẽ bị `404`.
- **Cách phòng tránh:**
  - Trước khi thêm method API mới ở FE, luôn kiểm tra `[Route(...)]` và `[HttpGet/Post/Put(...)]` trực tiếp trong `SelfStorageSystem-BE/BE/SelfStorageSystem/Controllers/`.

---

## 3. Bẫy UX: Bọc `Inventory (storedItems)` trong `{isUnitUnlocked ? ...}`
- **Vị trí:** `FE/src/pages/CustomerStoragePass.jsx` (Wave 2)
- **Nguyên nhân:** Trước đây khối danh mục đồ đạc bị bọc trong điều kiện mở khóa PIN (`isUnitUnlocked`), khiến khách hàng chỉ muốn xem/sửa danh sách đồ ở nhà cũng phải nhập PIN mở khóa và vô tình bắn `POST .../unlock` ghi nhận nhầm lượt ra/vào kho vào `core.access_events` (làm sai lệch thống kê Peak Hours G7).
- **Cách phòng tránh:**
  - Tuyệt đối không gắn luồng xem/quản lý `storedItems` hay các thao tác thông tin với nút mở khóa PIN (`isUnitUnlocked`).
  - Ở Wave 3 (G6), cũng tuyệt đối không tạo nút tự check-in, remote check-in hay mở PIN trước khi Staff check-in tại quầy.

---

## 4. Lệch +7 giờ khi hiển thị khung giờ ca trực (`staff_shifts.startsAt` / `endsAt`)
- **Vị trí:** `FE/src/components/ShiftCoverageNotice.jsx`
- **Nguyên nhân:** Hệ thống phân ca (`ManagerShifts.jsx` và `StaffShiftSchedule.jsx`) lưu giờ bắt đầu/kết thúc ca trực theo dạng giờ mặt đồng hồ với offset `+00:00` (`Date.UTC(year, month - 1, day, startHour, 0)` — ví dụ `Afternoon Shift` `14:00 – 22:00` được lưu thành `2026-12-10T14:00:00+00:00` đến `2026-12-10T22:00:00+00:00`) và đọc lại bằng `timeZone: "UTC"`. Khi `ShiftCoverageNotice.jsx` format bằng `timeZone: "Asia/Ho_Chi_Minh"`, trình duyệt cộng thêm `+7` tiếng biến `14:00 – 22:00` thành `21:00 – 05:00`.
- **Cách phòng tránh:**
  - Với dữ liệu `staff_shifts` (`startsAt`, `endsAt`), luôn trích trực tiếp `HH:mm` trên chuỗi ISO (hoặc format với `timeZone: "UTC"` như `ManagerShifts.jsx` & `StaffShiftSchedule.jsx`), tuyệt đối không truyền `Asia/Ho_Chi_Minh` lần thứ hai.
