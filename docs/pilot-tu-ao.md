# Thử nghiệm Tủ áo phỏng vấn tại một trường

Chọn một CLB phụ trách tủ, một địa điểm thử áo và một người trực từng ca. In QR trỏ tới đường dẫn `/tu-ao/` trên tên miền của đội. Trước khi mở đăng ký, tình nguyện viên tạo ca tại `/ban-tu-ao/` và kiểm tra từ điện thoại rằng người đăng ký nhìn thấy đúng giờ và địa điểm.

## Chuẩn bị vận hành

- Triển khai lên môi trường thử, chạy migration, mở bảng nhu cầu, đăng ký thử, nhập một túi và trao bằng mã trong giờ của ca. Dùng cơ sở dữ liệu tách riêng cho buổi demo. Với dữ liệu thật, chọn gói PostgreSQL có thời hạn và sao lưu phù hợp, thử khôi phục một bản sao trước ngày mở tủ.
- Đặt lịch chạy `python manage.py process_closet_holds` mỗi phút bằng tài khoản dịch vụ có cùng cấu hình và cơ sở dữ liệu với web. Lệnh giải phóng áo hết hạn và phân bổ lại kể cả khi mọi người đã đóng trang.
- Để bật đăng ký nhận thư, cấu hình `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` cho cả web và tác vụ định kỳ. `EMAIL_USE_TLS=1` dùng STARTTLS. Chọn cổng được cả dịch vụ lưu trữ và nhà cung cấp thư hỗ trợ. Gửi thử đến hộp thư của đội trước khi mở đăng ký. Email đầu báo ca và địa điểm. Trong vòng một giờ trước ca, hệ thống gửi lời nhắc, hoặc gộp lời nhắc vào thư đầu nếu áo vừa được giữ.
- Nhận áo sạch, nguyên vẹn và phù hợp phỏng vấn. Kiểm đếm số thực nhận theo cỡ trước khi xác nhận túi. Khi sinh viên đến, kiểm tra mã, cho thử và đổi cỡ nếu cần rồi mới xác nhận trao.
- Mời người nhận lưu đường dẫn phiếu riêng. Sau khi nhận, họ có thể phản hồi áo có vừa hay không và có mặc đi phỏng vấn hay chưa. Hai câu hỏi độc lập và tự nguyện.

## Đo kết quả trong 2–4 tuần

Trước đợt thử, ghi số phút xử lý một lượt bằng quy trình CLB đang dùng. Trong đợt thử, ghi cùng số liệu tại từng ca. Cuối đợt, tổng hợp theo bảng dưới đây và ghi rõ số mẫu.

| Câu hỏi | Cách đo |
|---|---|
| Sinh viên có áo kịp phỏng vấn không? | Hỏi tự nguyện sau khi nhận. Báo số trả lời “kịp” trên tổng số trả lời câu này. |
| Áo có vừa không? | Lấy số xác nhận vừa và số phản hồi từ bảng công khai. Ghi thêm tổng lượt nhận. |
| Người đăng ký chờ bao lâu? | Với các phiếu đã nhận, lấy trung vị khoảng từ đăng ký đến trao. Ghi riêng số phiếu còn chờ cuối đợt. |
| Chi phí vận hành bao nhiêu? | Chia chi phí giặt, vận chuyển, lưu trữ và hạ tầng cho số lượt trao thành công. Ghi riêng giờ tình nguyện. |
| Ai sẵn sàng duy trì? | Đưa kết quả và ngân sách cho CLB, nhà trường hoặc nhà tài trợ. Ghi mức hỗ trợ họ thực sự cam kết cho đợt kế tiếp. |

Khi trình diễn, dùng dữ liệu mẫu để minh họa tình huống còn áo L nhưng thiếu áo M. Khi báo cáo kết quả, ghi thời gian, địa điểm, số liệu thực tế và phản hồi có sự đồng ý của người tham gia.
