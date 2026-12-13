# King Fishing ERP – Website trình diễn

Đây là website trình diễn giao diện **King Fishing ERP**, dựng theo **Quy chuẩn giao diện thống nhất V2.1**, chạy trên GitHub Pages.

**Mở website:** https://ngotungdl68-a11y.github.io/king-fishing-erp-web/

Mật khẩu cho mọi tài khoản là `demo`.

| Tài khoản | Vai trò |
|---|---|
| `hung` | Giám đốc, kiêm Quản lý xưởng X01 và Kế toán |
| `ha` | Phó giám đốc, được ủy quyền duyệt xuất vật tư |
| `tung` | Quản lý xưởng X01 |
| `chau` | Kế toán và Thủ kho X01 |
| `an` | Nhân viên sản xuất |
| `bao` | Trưởng phòng kế hoạch |
| `admin` | Quản trị hệ thống |
| `lan` | QC, nghiệm thu |
| `mai` / `duc` | Quản lý xưởng phao / trục |
| `duy` | Thủ kho xưởng trục, phao |

## Có gì trong bản này

- Bộ khung theo V2.1: menu 12 nhóm, cảnh báo, phê duyệt, ủy quyền, nhật ký.
- Danh mục nền; tài khoản và phân quyền; kho.
- Phân hệ **02. Kế hoạch & Sản xuất** theo đặc tả V2.2 với đủ 9 mục con: kế hoạch, lệnh, lịch, cấp vật tư, phân công, báo cáo sản lượng, nhập thành phẩm, tiến độ, thống kê.

Website chạy **chính mã máy chủ** của kho `king-fishing-erp` ngay trong trình duyệt (SQLite bản web), nên quy tắc nghiệp vụ giống hệt bản thật.

## Lưu ý

- Đây là **bản trình diễn với dữ liệu mẫu**. Dữ liệu được lưu ngay trong trình duyệt của từng người. Nút "Đặt lại dữ liệu mẫu" đưa dữ liệu về trạng thái ban đầu.
- Mọi kiểm tra chạy trong trình duyệt của người xem, nên **không dùng bản này cho dữ liệu thật**.
- Bản dùng thật có máy chủ kiểm tra quyền và nằm ở kho riêng tư `king-fishing-erp`.
