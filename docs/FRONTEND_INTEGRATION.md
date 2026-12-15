# Tích hợp frontend ReWear với API vận hành

Tài liệu này mô tả giả định của adapter trong `apps/web` để hai phía rà soát. API Django hiện hữu và schema dữ liệu chưa được thay đổi. Chạy demo bằng `npm run dev:demo -w @rewear/web` từ gốc repo. Với HTTP, cấu hình `VITE_API_BASE_URL` và chạy `npm run dev -w @rewear/web`. Biến môi trường Vite là cấu hình công khai.

## Đọc dữ liệu

| Endpoint dự kiến dưới /api/v1 | Dữ liệu frontend sử dụng |
|---|---|
| GET /auth/me | Phiên gồm id dạng chuỗi và role DONOR, RECEIVER, ORGANIZATION hoặc null nếu thành viên chưa chọn hoạt động. HTTP 401 cho phiên khách. |
| GET /community-needs | Tổng hợp theo danh mục, loại và cỡ, với id công khai, group, category, size, quantity và fulfilled. Không gộp hai danh mục khác nhau khi tên loại đồ và cỡ trùng nhau. Máy chủ chịu trách nhiệm ẩn danh. |
| GET /analytics/public | items, handovers, fulfilled, beneficiaries. beneficiaries đếm tài khoản đã nhận riêng biệt. Nếu máy chủ cũ chỉ gửi members, giao diện hiển thị dấu gạch cho số người nhận. |
| GET /analytics/donor | items, handovers của người tặng hiện tại. |
| GET /donations, /needs, /matches, /distributions | Danh sách theo quyền và tổ chức. Shape cùng enum được kiểm tra ở src/services/platform.ts. Các trang kho và ghép cần một tập dữ liệu đủ để đối chiếu. Trang chi tiết nhu cầu và quyên góp đọc GET /needs/:id và /donations/:id, có thể kèm history gồm label, role và at. |
| GET /notifications | id, title, createdAt, readAt và href trỏ tới chi tiết được phép xem của tài khoản hiện tại. |

Các danh sách nhận một mảng hoặc đối tượng có items và nextCursor. Adapter dùng query cursor cho trang kế tiếp, phát hiện cursor hoặc ID lặp và dừng với lỗi. Máy chủ cần đảm bảo thứ tự và snapshot nhất quán khi phân trang. Các kiểm tra ở trình duyệt nhằm phát hiện dữ liệu lỗi trước khi hiển thị.

## Ghi dữ liệu

- POST /auth/register chỉ nhận email, password và fullName. Frontend kiểm tra xác nhận mật khẩu ngay trên biểu mẫu. Sau khi đăng ký, frontend đọc GET /auth/me. Nếu chưa có phiên, người dùng được chuyển sang /login. Đăng nhập và đăng xuất dùng POST /auth/login và POST /auth/logout.
- Khi đã có phiên thành viên, /activities hiển thị “Tôi muốn quyên góp” và “Tôi cần quần áo”. Chỉ khi người dùng nhấn một trong hai nút, frontend mới gửi POST /auth/activity với activity bằng DONOR hoặc RECEIVER. GET /auth/me phải xác nhận cùng id và hoạt động vừa chọn. Nếu đường dẫn ban đầu thuộc hoạt động khác của thành viên, mở trang tổng quan của hoạt động vừa chọn. Quyền ORGANIZATION do quản trị viên cấp và tài khoản tổ chức vào thẳng khu vực điều phối.
- POST /auth/profile cập nhật name. GET /auth/me có thể trả name và email. Khôi phục dùng POST /auth/forgot-password và /auth/reset-password. Cần phía máy chủ cấp token, hạn dùng, giới hạn thử và gửi email. Bản Django pilot dùng /dang-ky/, /dang-nhap/ và /hoat-dong/ với session và CSRF.
- POST /donations nhận dòng chính và mảng additional. Mỗi dòng tạo một lô riêng trong cùng giao dịch. submitNow chọn gửi thẳng hoặc lưu nháp. Trả id dòng chính để mở trang chi tiết. PATCH /donations/:id sửa nháp, removePhoto yêu cầu gỡ ảnh. POST /donations/:id/delete xóa nháp. POST /donations/:id/submit gửi kiểm duyệt. general cho phép người tặng chủ động gỡ tham chiếu nhu cầu đã đóng.
- Khi có ảnh, multipart gồm metadata JSON, photo của dòng chính và photo-1, photo-2… cho từng dòng tiếp theo. UI giới hạn 2 MB mỗi ảnh JPEG, PNG hoặc WebP. Máy chủ cần xác thực nội dung, lưu ảnh và kiểm soát quyền đọc. Một lần gửi trả thành công khi toàn bộ các dòng và ảnh đã lưu. Lô có thể trả groupId chung, createdAt, inspection, reserved và distributed.
- POST /verification/:id/approve nhận verifiedQuantity và inspection gồm physical, category, group, size, condition, notes, storage. Lưu riêng thông tin khai báo và thông tin kiểm duyệt. POST /verification/:id/reject nhận reason. Với pilot một lô, id quyên góp được dùng để đối chiếu lượng trong kho. Nếu backend tách một quyên góp thành nhiều lô, cần đổi adapter theo inventoryId.
- POST /needs tạo nhu cầu. POST /needs/:id/cancel hủy khi đủ điều kiện. PATCH /needs/:id của tổ chức xác nhận priority. Cùng endpoint cho người nhận sửa phiếu OPEN của mình khi chưa giữ đồ, đồng thời thu hồi đề xuất cũ. requestedPriority lưu nguyện vọng người nhận, priority lưu kết quả tổ chức xác minh. notes, requirements và area chỉ phục vụ lượt đọc riêng tư. Chốt chính sách ưu tiên, chuẩn hóa loại đồ, cỡ và thuật toán xếp hạng với backend. Điểm trong dịch vụ minh họa dùng mức hợp lệ 70, ưu tiên 5/12/20 và tối đa 10 điểm theo ngày chờ.
- POST /matching/generate tạo đề xuất. Các hành động /matches/:id/approve, /reject, /confirm, /decline dùng POST. Tổ chức duyệt mới giữ kho. Bên nhận từ chối hoặc hết expiresAt sẽ giải phóng kho. Máy chủ cần trả score, explanation và hạn xác nhận cho từng phân bổ.
- POST /distributions nhận matchId, scheduledAt (ISO có múi giờ), pickupLocation và instructions để lên lịch cho phân bổ đã xác nhận. Demo tạo phiếu PENDING khi người nhận đồng ý, sau đó chuyển SCHEDULED trên cùng phiếu. completedAt là thời điểm hoàn tất thực tế. Đổi lịch, hủy, hoàn tất dùng /distributions/:id/reschedule, /cancel, /complete. Backend cần thống nhất thao tác tạo lịch nguyên tử này.
- POST /notifications/read-all hoặc PATCH /notifications/:id/read đánh dấu toàn bộ hoặc một thông báo trong adapter. Mục 24 của [đặc tả V2.0](PRODUCT_SPECIFICATION_V2.md) mô tả tương tác. Cần phía API V2 xác nhận phương thức HTTP trước triển khai.
- Form nghiệp vụ gắn Idempotency-Key. Thử lại cùng biểu mẫu sau lỗi dùng lại khóa. Máy chủ cần ghi receipt và thay đổi nghiệp vụ trong cùng giao dịch. Phản hồi đã hoàn tất là 204, JSON có ok bằng true hoặc JSON tài nguyên có id. 202 hoặc dữ liệu sai định dạng dẫn đến yêu cầu đối chiếu lại. Lỗi 409 cần tải lại dữ liệu.

## Các phụ thuộc cần phối hợp với API V2 sau rà soát 15/12/2026

- Trang kho đối chiếu `GET /needs` với lô đã kiểm theo danh mục, loại, cỡ và mã tài khoản. `donorRef` và `receiverRef` trong dữ liệu dành cho tổ chức cần so sánh được để loại trường hợp tự ghép. Máy chủ vẫn phải kiểm lại trước khi tạo hoặc duyệt phân bổ.
- Nhu cầu, phân bổ và bàn giao phải cùng phạm vi và thời điểm. Tổng lượng phân bổ `COMPLETED` phải bằng `fulfilled` của từng phiếu, kể cả đã hủy sau khi nhận một phần. Phiếu đã hủy hoặc đã đủ không được còn lượng giữ. Adapter chặn dữ liệu lệch và yêu cầu tải lại. Nếu API chỉ trả lịch sử gần đây, cần cơ chế đối soát phía máy chủ trước khi thay cách đọc danh sách.
- Chỉ gửi cho người nhận các phân bổ đã công bố cho tài khoản đó. Với `CANCELLED`, adapter hiện nhận biết phân bổ đã từng công bố qua `expiresAt`, `expired` hoặc liên kết bàn giao. Trường hợp đã từ chối mà không có cả ba dấu hiệu cần bên API thống nhất cách phân biệt với đề xuất nội bộ bị thu hồi.
- Khi đến `expiresAt`, giao diện dừng thao tác nhận và tải lại. API chịu trách nhiệm đóng phân bổ, trả số món đang giữ về kho một lần, cập nhật lịch sử và trả trạng thái tương ứng. Đồng hồ trên máy khách có thể lệch. Một phản hồi `APPROVED` quá hạn vẫn được tính vào lượng giữ cho đến khi máy chủ cập nhật.
- Đề xuất thay đổi số lượng cần mã mới hoặc cơ chế phiên bản tương đương. Máy chủ phải từ chối duyệt mã cũ. Với dữ liệu tổ chức, các bộ đếm reserved và distributed nếu trả về phải khớp danh sách phân bổ của cùng phiên bản dữ liệu.
- Đề xuất gửi thêm trường reason khi POST /matches/:id/reject và trả lý do cho tổ chức. Đây là phụ thuộc mới của adapter, chưa có triển khai máy chủ V2 để kiểm chứng. Cần lưu lý do cùng sự kiện từ chối.
- Phản hồi cho người tặng cần loại bỏ vị trí trong kho và ghi chú kiểm tra nội bộ. Frontend chấp nhận kết quả kiểm duyệt thiếu hai trường này. Tổ chức vẫn nhập đủ dữ liệu khi duyệt. Máy chủ chịu trách nhiệm giới hạn dữ liệu trước khi phản hồi.
- Các thay đổi chỉ nằm trong apps/web, dịch vụ demo và tài liệu. Không thay đổi Django, cơ sở dữ liệu hoặc gói hợp đồng dùng chung.

## Điều kiện nghiệm thu trên môi trường thật

1. Ghép đề xuất chưa làm giảm kho. Khi duyệt, máy chủ kiểm tra lại loại, cỡ, tồn có thể phân bổ, nhu cầu còn lại, trạng thái và phạm vi tổ chức trong một giao dịch.
2. Hai yêu cầu duyệt đồng thời cho món cuối chỉ một yêu cầu thành công. Hủy hoặc từ chối giải phóng đúng lượng. Hoàn tất lặp lại chỉ ghi tác động một lần.
3. Tách dữ liệu giữa người dùng và giữa tổ chức tại mọi endpoint. Thiết lập cookie, CSRF, kiểm tra quyền phía máy chủ và chính sách CORS khi chạy web khác origin. Cấu hình hiện tại dùng cookie cùng origin và cặp csrftoken / X-CSRFToken.
4. Phản hồi theo phạm vi tổ chức có thể cung cấp receiverRef ẩn danh ổn định cho các nhu cầu. Báo cáo dùng mã này để đếm người nhận riêng biệt theo kỳ.
5. Bản PWA triển khai trên HTTPS với fallback về index.html cho các route của SPA. Cấu hình reverse proxy ưu tiên API trước SPA. Kiểm tra session hết hạn, lỗi mạng, vòng đời service worker và thông báo email trên thiết bị thật.
