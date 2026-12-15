# ReWear · Nghiệm thu UX/UI V2

[Báo cáo kiểm định ngày 15/12/2026](FRONTEND_AUDIT.md) ghi nhận 42/42 bài web và 1/1 bài PWA đạt. TypeScript, ESLint và build production thành công. Đã đo 33 màn hình ở 390, 768, 1024 và 1440 px trên Chrome và kiểm tra riêng bố cục kiểm duyệt có dữ liệu. Các số liệu theo mốc ở cuối tài liệu phản ánh những lần chạy trước.

Bản React nằm trong `apps/web`. Từ gốc dự án chạy `npm run dev:demo` rồi mở địa chỉ Vite hiển thị. Chế độ minh họa dùng IndexedDB trên cùng trình duyệt và origin. Mỗi tab có phiên đăng nhập riêng. Mở ba tab, chọn Mai cho hoạt động quyên góp, Lan cho hoạt động nhận đồ và CLB cho điều phối. Có thể đăng ký tài khoản thành viên mới để thử từ dữ liệu cá nhân trống.

## Phạm vi và nguồn thiết kế

Đã lưu [đặc tả V2.0](PRODUCT_SPECIFICATION_V2.md) thành tệp riêng, đối chiếu đủ 3.217 dòng với [bản Pages](https://chatgpt.com/space/page_832fbb8db0ac8191ac3347a1ade182be). Theo quyết định của chủ sản phẩm, mục 08 áp dụng đăng ký một biểu mẫu. Thành viên chọn hoạt động sau đăng nhập, có thể đổi giữa tặng và nhận. Tài khoản tổ chức do quản trị viên cấp.

Đã đọc trang Landing Page — Desktop + Mobile, khung hero 2:11 và canvas FigJam 0:1 của hai tệp trong đặc tả. Trang chủ dùng bố cục hai cột, chữ Be Vietnam Pro, màu rừng xanh và hình trang phục gấp từ thiết kế. Ảnh tĩnh được tạo cho ReWear, đóng gói trong ứng dụng. Các ví dụ về số lượng trong Figma được thay bằng dữ liệu dịch vụ. Màn hình nghiệp vụ dựa trên quy trình FigJam và đặc tả V2.

Django pilot có các trang HTML nghiệp vụ, session Django và API JSON riêng cho Tủ áo. Các URL đó có hợp đồng và quy tắc phân bổ khác workspace V2. Đối với workspace này, adapter HTTP yêu cầu API JSON V2. Bản build production dùng HTTP. Bộ chọn tài khoản và hộp thư thử chỉ có trong chế độ minh họa khi phát triển.

## Tiến độ theo khu vực

| Khu vực | Điểm vào | Chức năng có thể thao tác |
|---|---|---|
| Công khai | `/`, `/about`, `/how-it-works`, `/community-needs[/:id]` | Trang chủ và hướng dẫn dùng chung sáu bước từ đăng nhu cầu tới ghi nhận tác động. Tìm theo loại/cỡ, lọc danh mục, số món còn thiếu và tiến độ, xem số kết quả, xóa bộ lọc, quyên góp theo nhu cầu tổng hợp ẩn danh. |
| Tài khoản | `/login`, `/register`, `/activities`, `/forgot-password`, `/reset-password` | Đăng ký trên một biểu mẫu gồm họ tên, email, mật khẩu và xác nhận mật khẩu. Sau đăng nhập, thành viên chọn “Tôi muốn quyên góp” hoặc “Tôi cần quần áo”. Vào menu tài khoản → Chọn hoạt động để đổi qua lại và giữ lịch sử. Demo lưu mật khẩu đăng ký dưới dạng dẫn xuất PBKDF2 với salt riêng. Liên kết đặt lại thử nghiệm dùng một lần trong 15 phút. |
| Người quyên góp | `/donor/dashboard`, `/donor/donations[/new\|/:id]`, `/donor/impact` | Biểu mẫu bốn bước, nhiều loại/cỡ tách lô, ảnh theo lô, xem trước/gỡ/thay ảnh, giữ nội dung chữ khi rời biểu mẫu, lưu/sửa/xóa nháp, gửi trực tiếp, mã phiếu, lý do từ chối, số món đã kiểm và đã trao. |
| Người nhận | `/receiver/dashboard`, `/receiver/needs[/new\|/:id]`, `/receiver/matches[/:id]`, `/receiver/distributions[/:id]` | Yêu cầu ba bước, ghi chú riêng, ưu tiên tự đề nghị, sửa nhu cầu mở đủ điều kiện, theo dõi số đã trao và số đang giữ, đồng ý/từ chối phân bổ, xem lịch nhận, lịch sử. |
| Kiểm duyệt và kho | `/organization/dashboard`, `/organization/verification[/:id]`, `/organization/inventory[/:id]` | Hàng đợi có bộ lọc, đối chiếu khai báo với kết quả kiểm trực tiếp, duyệt một phần, từ chối có lý do, tồn khả dụng/giữ/đã trao, vị trí lưu và truy vết nguồn quyên góp. |
| Ghép nối và phân phối | `/organization/needs[/:id]`, `/organization/matching[/:id]`, `/organization/distributions[/:id]`, `/organization/analytics` | Xét ưu tiên, đề xuất từ nguồn đã kiểm, hiển thị điểm và lý do, đối chiếu số dư sau giữ kho, duyệt/từ chối, lên lịch/đổi lịch/hủy, xác nhận bàn giao thực tế, báo cáo theo thời gian. |
| Dùng chung | `/notifications`, `/profile`, `/settings`, `/privacy`, `/terms`, `/403`, đường dẫn không tồn tại | Thông báo có số chưa đọc, thời gian, liên kết, đánh dấu một mục hoặc tất cả. Đổi tên hiển thị, cỡ chữ trên thiết bị, giải thích phạm vi hiển thị thông tin và điều kiện tham gia. |

## Quy tắc dữ liệu và các quyết định của bản thử

- Màn hình kiểm duyệt đối chiếu khai báo và kết quả thực tế theo hai cột từ 1024 px, xếp dọc ở cỡ nhỏ. Hộp xác nhận ghi số khai báo, số đạt, số chưa đạt, loại, cỡ, tình trạng và vị trí nhập kho. Từ chi tiết nhu cầu có thể xem các lô phù hợp và quay lại ghép nối.
- Người nhận chỉ thấy phân bổ đã công bố. Từ chối thành công đưa người dùng về phiếu nhu cầu. Khi hết hạn, trang tải lại và ngừng nhận xác nhận. Chỉ báo đã trả kho khi dịch vụ xác nhận hủy. Lịch quá giờ hẹn được tách khỏi lịch sắp tới và vẫn cho phép đối chiếu.
- Một lần gửi có thể chứa nhiều loại quần áo. Mỗi dòng có mã riêng, cùng mã nhóm, cho phép duyệt số lượng và theo dõi từng lô. Thông tin kiểm duyệt được giữ riêng với khai báo ban đầu.
- Các đề xuất cùng lô có thể chồng lên nhau trước khi duyệt. Khi duyệt, transaction IndexedDB kiểm lại lượng kho và nhu cầu còn trống. Hai tab không thể giữ cùng một món cuối. Tổ chức duyệt mới bắt đầu giữ kho.
- Bản minh họa có một tổ chức tiếp nhận và một hình thức đưa đồ trực tiếp. Giữ đồ chờ người nhận có hạn 72 giờ. Dịch vụ kiểm tra hạn trước khi đọc/ghi và trả đồ về kho. Trang đang mở cũng làm mới định kỳ. Hủy lịch và từ chối phân bổ giải phóng hàng.
- Tác động lấy từ bàn giao hoàn tất. Người nhận được hỗ trợ là số tài khoản nhận riêng biệt. Người tặng thấy tổng số món của mình và diễn biến quyên góp. Bảng công khai chỉ đọc dữ liệu tổng hợp. Hành động có khóa chống gửi lặp và làm mới các tab đang mở.
- Biểu mẫu đang nhập lưu nội dung chữ trong tab theo tài khoản và nhu cầu mục tiêu. Ảnh cần chọn lại nếu tải lại trang trước khi lưu. Dữ liệu bản nháp đã lưu và ảnh của nháp nằm trong dịch vụ.
- PWA lưu bộ giao diện tĩnh, font và ảnh biên tập. API và ảnh riêng tư từ dịch vụ nằm ngoài bộ nhớ đệm của service worker.

## Kịch bản nghiệm thu liên tục

1. Lan tạo nhu cầu ba áo sơ mi trắng cỡ M. Phiếu mở với số đã trao bằng 0.
2. Mai mở đúng nhu cầu công khai và gửi năm áo. Phiếu chờ kiểm duyệt.
3. CLB kiểm tra trực tiếp và duyệt bốn áo. Kho khả dụng là 4.
4. CLB tạo đề xuất ba áo. Sau khi duyệt, kho còn 1 khả dụng, 3 đang giữ và 0 đã trao.
5. Lan đồng ý nhận. CLB hẹn giờ và địa điểm. Phiếu nhu cầu vẫn ghi 0/3 đã trao.
6. CLB xác nhận bàn giao. Kho còn 1 khả dụng, 0 đang giữ và 3 đã trao. Nhu cầu đạt 3/3.
7. Tài khoản người tặng, báo cáo tổ chức và trang công khai cùng ghi nhận ba món. Số người nhận và lượt trao hoàn tất đều là 1. Lịch sử quyên góp có sự kiện bàn giao.

## Kiểm tra trên máy

```powershell
npm.cmd run typecheck -w @rewear/web
npm.cmd run lint -w @rewear/web
$env:REWEAR_BROWSER_CHANNEL = "chrome"
npm.cmd test -w @rewear/web
npm.cmd run test:pwa -w @rewear/web
```

Bộ kiểm thử dùng dữ liệu cô lập. Kịch bản V2 nằm trong `apps/web/tests/v2.spec.ts`. Kiểm thử trình duyệt dùng các API mô phỏng hoặc IndexedDB. Bài kiểm tra PWA dùng bản build production.

### Kiểm tra đăng ký và đổi hoạt động ngày 15/12/2026

- Từ `/register`, nhập thông tin một lần và nhấn **Tạo tài khoản**. Nếu máy chủ chưa tạo phiên, đăng nhập để tiếp tục. Tài khoản tổ chức vào thẳng khu vực điều phối.
- Chọn **Tôi cần quần áo**, tạo một nhu cầu, rồi mở **Menu tài khoản → Chọn hoạt động → Tôi muốn quyên góp**. Khi quay lại phần nhận đồ, kiểm tra phiếu vừa tạo vẫn có cùng mã. Trên điện thoại dùng **Menu → Chọn hoạt động**.
- Chrome đã chạy thành công 22/22 bài kiểm tra web, 1 bài ngoại tuyến của bản build và 1 hành trình trao nhận của Django pilot. TypeScript, ESLint và cả hai bản build đều đạt. Đã xem giao diện chọn hoạt động ở 320, 390 và 1366 px. Bài kiểm tra đăng ký với API V2 dùng phản hồi HTTP giả lập.

### Kết quả ngày 11/12/2026

| Kiểm tra | Kết quả quan sát |
|---|---|
| TypeScript strict và ESLint | Đạt. Bản build production chạy lại TypeScript trước Vite. |
| Playwright workspace | 20/20 đạt trên Chrome. Gồm hành trình 5 gửi → 4 đạt → 3 trao, phân bổ một phần, tranh chấp món cuối giữa hai tab, chống gửi lặp, giải phóng kho khi hết hạn/từ chối/hủy, sửa lịch, thông báo có liên kết và khôi phục mật khẩu dùng một lần. |
| PWA production | 1/1 đạt. Tải lại trang đã cài service worker khi ngoại tuyến thành công. Kiểm tra cache không chứa phản hồi API. |
| Bố cục | Trang chủ và tổng quan tổ chức được đo ở 390, 768, 1024 và 1440 px. Chiều rộng tài liệu nằm trong viewport ở cả bốn cỡ. Đã xem ảnh chụp bản desktop và mobile. Bài kiểm tra `workspaces.spec.ts` đi qua các trang điều phối và trang chi tiết ở 390 px. |
| Django pilot hiện hữu | 27 bài đạt. Bộ chạy SQLite bỏ qua 4 bài yêu cầu khóa dòng PostgreSQL. Đây là bộ kiểm tra riêng của pilot. |

Vite tạo `apps/web/dist` và service worker thành công. Trình đóng gói có cảnh báo về kích thước gói JavaScript chính và chỉ thị `use client` trong thư viện. Cần đo thêm tốc độ tải trên mạng di động thực. Bản build production đã kiểm tra không chứa tên cơ sở dữ liệu IndexedDB của bộ demo.

## Phụ thuộc trước vận hành

Máy chủ phải xác thực session, giới hạn truy cập theo tài khoản và tổ chức, lưu ảnh, gửi email, xử lý hết hạn và ghi nhận bàn giao nguyên tử. Hợp đồng trong `FRONTEND_INTEGRATION.md`. Cần nghiệm thu API thật với nhiều tổ chức, kiểm tra trên điện thoại thực tế và xác minh quy trình bàn giao tại điểm tiếp nhận. Các bài kiểm tra cục bộ chưa thay thế các bước này.
