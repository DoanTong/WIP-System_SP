# S.POWER · Kiểm kê sản phẩm dở dang

Frontend React + Vite, chuyển từ project Vue do bạn gửi. Giao diện có bảy tab theo thứ tự trong bản gốc của dự án, với nhãn tiếng Việt và Trung giản thể. Khi chuyển tab, dữ liệu đang nhập và bộ lọc của từng màn hình được giữ trong phiên làm việc.

## Chạy trên Windows

Dùng Node.js 22 từ phiên bản 22.12 trở lên. Mở PowerShell ở thư mục có `package.json` rồi chạy:

```powershell
npm ci
npm run dev
```

Mở địa chỉ `Local` Vite in ra. Nếu muốn, có thể dùng `npm install` ở bước cài thư viện. Dùng `npm test` để chạy kiểm thử và `npm run build` để tạo bản tĩnh trong `dist/`.

## Các màn hình

| Tab | Thao tác |
| --- | --- |
| Dệt · Sợi | Chọn tháng, tra lệnh dệt, xem chi tiết lệnh, tổng cấp, nhập kho và WIP. |
| Dệt · Vải mộc | Chọn tháng, tra phiếu vải, nhập số lượng, vị trí và ghi chú theo dòng. |
| Nhuộm & hoàn tất | Tra mã mẻ, xem thông tin lệnh và vải, chọn bộ phận và nhập số lượng. |
| Lịch sử kiểm kê sợi | Lọc theo tháng, lệnh gia công và trạng thái. |
| Lịch sử kiểm kê vải mộc | Lọc theo tháng, lệnh gia công và trạng thái. |
| Lịch sử kiểm kê nhuộm | Lọc theo tháng, mã mẻ, bộ phận và trạng thái. |
| Vật liệu khác | Chọn một trong năm loại để mở bộ lọc tháng và bộ phận. Nút Mới thêm dòng ngay trong bảng. Các dòng truy vấn được hiển thị khi bảng không có dòng đang nhập. |

Các bảng lịch sử có phân trang, tùy chọn cột, xuất CSV theo bộ lọc và các thao tác lưu sửa, xác nhận, xóa trên bản ghi phù hợp. Máy quét mã hoạt động ở ô đang lấy tiêu điểm theo chế độ bàn phím, với phím Enter để tra cứu.

## Nối API C#

```text
React → API ASP.NET Core → CSDL kiểm kê
                       ↔ ERP theo đặc tả nội bộ
```

Frontend hiện dùng `src/repository.js` làm điểm nối. Ở bản chờ API, `list` trả về mảng rỗng và các thao tác tra mã, lưu, sửa, xác nhận, xóa hiển thị thông báo chưa cấu hình API.

| Phương thức | Dữ liệu frontend hiện dùng |
| --- | --- |
| `lookup(kind, code)` | Snapshot tra mã gồm `code`, `details` và, với màn Sợi, `orders`, `items`, `received`. |
| `list(kind, filters)` | Mảng bản ghi. Lịch sử gửi tháng, mã, trạng thái và bộ phận theo màn hình. Vật liệu khác gửi `materialType`, `month`, `department`. |
| `create(entries)` | Các dòng mới, kèm phân hệ và tháng. Vật liệu khác gửi thêm loại vật liệu. |
| `edit(items)` | Danh sách đối tượng gồm `id`, `version`, `changes`. |
| `confirm(items)`, `remove(items)` | Danh sách `id` và `version`. |
| `subscribe(listener)` | Đăng ký tải lại lịch sử sau thao tác ghi thành công. Trả về hàm hủy đăng ký. |

Khi nối API, đối chiếu mã bộ phận và loại vật liệu với danh mục thật. Công thức số lượng, khóa chống trùng, quyền chỉnh sửa và trạng thái bản ghi theo đặc tả nghiệp vụ. Cấu hình kết nối CSDL đặt ở backend.

`src/App.jsx` chứa điều hướng và chọn ngôn ngữ. `src/components/EntryView.jsx` và `src/components/HistoryView.jsx` chứa các màn hình. `src/domain.js` chứa nhãn và cấu hình trường. `src/style.css` giữ CSS của project Vue đã gửi.
