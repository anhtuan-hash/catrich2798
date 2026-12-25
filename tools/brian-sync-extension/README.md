# Brian Sync — PEK
1. Giải nén extension. Chrome → chrome://extensions → bật Developer mode → Load unpacked → chọn thư mục chứa manifest.json.
2. Mở https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3 hoặc trang frame trực tiếp https://cm.pek.edu.vn/vi/thoikhoabieu/main/frame/3/.
3. Chờ trang tải danh sách, bấm biểu tượng Brian Sync, chọn tuần và phạm vi. Không thao tác trang khác trong lúc xuất. Mỗi yêu cầu cách nhau tối thiểu 800 ms.
4. Khi hoàn tất, tải JSON, CSV hoặc XLSX. Nếu lỗi/dừng, file được đánh dấu partial; tải lại VietSchool trước khi thử lại. Brian từ chối JSON partial.
5. Sau khi triển khai trang Brian và migration, vào #/timetable, nhập JSON, xác minh rồi bấm Lưu lịch sử. Dữ liệu được lưu riêng theo tài khoản, không tự công khai.
Chỉ đọc nguồn được nhà trường cho phép; không đọc cookie, không gửi dữ liệu tới bên thứ ba, không sử dụng API key. Không cài lịch đồng bộ nền.
