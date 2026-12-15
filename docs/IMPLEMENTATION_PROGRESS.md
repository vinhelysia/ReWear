# Tiến độ frontend ReWear

## Kiểm định V2 ngày 15/12/2026

[Báo cáo kiểm định frontend](FRONTEND_AUDIT.md) ghi kết quả 27 tiêu chí, luồng 3–5–4–3 và các lỗi theo mức độ. Sau khi trao, lô còn 1 khả dụng, 0 giữ và 3 đã trao. Nhu cầu đạt 3/3. TypeScript, ESLint và build production đạt. Bộ web đạt 42/42, PWA đạt 1/1. Đo 33 màn hình ở 4 chiều rộng trong Chrome.

- Đã đối chiếu [đặc tả V2.0](PRODUCT_SPECIFICATION_V2.md), giữ đăng ký một bước và chọn hoạt động sau đăng nhập. Sáu bài kiểm thử bổ sung kiểm tra quy trình công khai và bộ lọc, đối chiếu nhập kho và tra lô, từ chối nhận, giới hạn hiển thị và thời hạn phân bổ, số liệu HTTP mâu thuẫn và lịch quá giờ.

- Đã sửa tính lại đề xuất, đối chiếu tồn và bàn giao, ẩn thông tin kho, nhóm nhu cầu theo danh mục, khóa trường theo nhu cầu, lý do từ chối, thông báo, điều hướng và lỗi dữ liệu phụ trên trang tổng quan.
- Còn phụ thuộc [API V2](FRONTEND_INTEGRATION.md), phân quyền nhiều tổ chức, giao dịch PostgreSQL, kiểm tra trên thiết bị thật và tối ưu gói JS. Django pilot có quy tắc riêng về lượng đã cam kết.

Danh sách màn hình nằm trong [UI_UX_PROGRESS.md](UI_UX_PROGRESS.md). Các mốc dưới đây ghi lại giai đoạn xây dựng nền tảng trước V2.

## FE-01 · Nền tảng

Workspace `@rewear/web` nằm trong `apps/web`, dùng React, TypeScript strict, Vite và React Router. Trang mẫu ở `/design-system`. Đường dẫn gốc của workspace mở trang chủ. Frontend Django hiện hữu tiếp tục dùng lệnh build ở thư mục gốc.

Tại thư mục gốc, dùng Node 24 và PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev -w @rewear/web
```

Mở địa chỉ Vite in trong terminal. Để kiểm tra:

```powershell
npm.cmd run typecheck -w @rewear/web
npm.cmd run lint -w @rewear/web
npm.cmd run build -w @rewear/web
$env:REWEAR_BROWSER_CHANNEL = "chrome"
npm.cmd test -w @rewear/web
```

Trên máy dùng Chromium của Playwright, cài bằng `npx playwright install chromium` và bỏ biến chọn Chrome. Playwright tự tạo và đóng Vite tại cổng 4178. Bản build nằm ở `apps/web/dist`. Máy chủ triển khai SPA cần trả index.html cho các deep link của workspace.

### Ranh giới dữ liệu

- `src/features/auth/session.ts` mô tả interface frontend. `src/services/client.ts` chọn adapter. Trang mẫu chỉ minh họa component nên không gọi mạng.
- Axios lấy URL từ `VITE_API_BASE_URL` (mặc định `/api/v1`). Có thể sao chép `.env.example` thành `.env.local`. Chỉ trong dev, đặt `VITE_SERVICE_MODE=mock` để mở dịch vụ minh họa với ba vai trò. Adapter HTTP dùng cookie, hỗ trợ AbortSignal, kiểm tra JSON bằng Zod, trả phiên khách cho 401 và giữ các lỗi khác.
- **Phụ thuộc FE-06**. Đặc tả đề xuất GET /auth/me nhưng chưa chốt envelope và kiểu ID. Adapter hiện giả định phản hồi trực tiếp gồm id chuỗi và role DONOR, RECEIVER hoặc ORGANIZATION. Trước khi tích hợp đăng nhập, hai phía cần thống nhất cấu trúc, phương thức phiên, CSRF và xử lý 401/403. Kiểm thử adapter dùng dữ liệu cô lập. Backend Django hiện hữu phục vụ các luồng riêng.
- Các mô-đun nghiệp vụ sẽ được thêm theo tính năng. Tách kiểu miền, adapter và component tại nơi sử dụng. Khi bổ sung PWA ở FE-13, rà soát chiến lược cache dữ liệu riêng tư.

## FE-02 · Hệ thống giao diện

- Token màu, typography, khoảng cách và bo góc trong `src/styles/theme.css`. Be Vietnam Pro đóng gói cùng ứng dụng. Các mức chữ chuyển theo breakpoint desktop.
- `src/components/ui` chứa các primitive theo cấu trúc shadcn/ui, cấu hình alias trong `components.json`. Button có trạng thái bận/vô hiệu hóa. Input nối nhãn và lỗi bằng ID. Modal dùng Radix để quản lý focus, Escape và tiêu đề truy cập được.
- `src/components/common` chứa nhãn trạng thái quyên góp tiếng Việt và phản hồi tải/trống/lỗi/thành công. Trang mẫu cho phép thử nhập liệu, đổi trạng thái và mở hộp thoại bằng bàn phím.
- Đã đọc cấu trúc file Figma Landing Page — Desktop + Mobile, đối chiếu nút Join ReWear (2:9) với rừng xanh #234B3B, chữ trắng, bo 12px và Be Vietnam Pro SemiBold. FigJam xác nhận ba vai trò và quy trình kiểm duyệt. Trang chủ và danh sách nhu cầu nay dùng bộ token này.
- Thanh điều hướng, thẻ nhu cầu, số liệu kho và mẫu hẹn lịch được dùng trong các trang nghiệp vụ.

## FE-03 đến FE-12 · Luồng đang chạy trong apps/web

Để chạy thử trên Windows từ thư mục gốc:

```powershell
npm.cmd run dev:demo -w @rewear/web
```

Vào trang đăng nhập và chọn tài khoản minh họa. Mai và Lan đều có thể quyên góp hoặc đăng nhu cầu bằng cùng tài khoản. Mỗi tab giữ một phiên riêng, IndexedDB dùng chung trong cùng trình duyệt và origin. Tạo ba tab bằng cách truy cập URL trực tiếp rồi đăng nhập Mai, Lan và câu lạc bộ. Chọn hoạt động cho từng thành viên. Trang chủ hiển thị rõ dữ liệu minh họa. Chế độ HTTP dùng `npm.cmd run dev -w @rewear/web` và cần cấu hình URL API hoạt động. Bản production chỉ dùng HTTP.

| Khu vực | Chức năng đã có |
|---|---|
| Công khai | Trang chủ, giới thiệu, quy trình, nhu cầu ẩn danh, tìm theo loại/cỡ, chi tiết và quyên góp theo nhu cầu. Số liệu hiển thị sau phản hồi hợp lệ. |
| Tài khoản | Đăng ký tài khoản thành viên và chọn hoạt động sau đăng nhập, đăng nhập, đăng xuất, quay lại hành động đúng quyền, trang 403. Form khôi phục mật khẩu dùng HTTP. Demo dùng tài khoản mẫu, không lưu mật khẩu. |
| Người tặng | Tạo và sửa bản nháp, tình trạng tự khai, ảnh tùy chọn, gửi kiểm duyệt, xem kết quả và số món đã trao. |
| Người nhận | Tạo, theo dõi và hủy nhu cầu đủ điều kiện, chấp nhận hoặc từ chối phân bổ, xem địa điểm và giờ nhận. |
| Tổ chức | Duyệt số lượng thực tế hoặc từ chối có lý do, xem kho, xác minh ưu tiên, tạo đề xuất, duyệt giữ đồ, lên lịch, đổi lịch, hủy và xác nhận bàn giao. |
| Kết quả | Thông báo theo tài khoản, đánh dấu đã đọc, số lượt bàn giao, số món đã trao và nhu cầu được đáp ứng. Demo tính tác động sau bàn giao. |

Kịch bản nghiệm thu: tặng 5 áo, duyệt 3, tạo đề xuất, xem kho vẫn còn 3, duyệt giữ 3, người nhận đồng ý, lên lịch rồi xác nhận bàn giao. Nhu cầu 5 món chuyển sang đã đáp ứng một phần. Hai tổ chức viên thao tác cùng lúc trong demo dùng transaction IndexedDB. Việc từ chối hoặc hủy bàn giao giải phóng hàng. Phiếu đã hoàn tất chặn thao tác lặp. Nhấn đóng/hủy trên hộp xác nhận sẽ giữ dữ liệu hiện tại.

## FE-13 và FE-14 · PWA và kiểm thử

Service worker precache HTML, JS, CSS, font và icon tĩnh. Khi ngoại tuyến, giao diện hiện trạng thái kết nối. Request API, ảnh riêng tư được trả bởi API và các thao tác ghi nằm ngoài cache. Khi có bản cập nhật, người dùng chọn thời điểm tải lại. Icon là phiên bản chữ ReWear trên nền xanh.

```powershell
$env:REWEAR_BROWSER_CHANNEL = "chrome"
npm.cmd run lint -w @rewear/web
npm.cmd run typecheck -w @rewear/web
npm.cmd test -w @rewear/web
npm.cmd run test:pwa -w @rewear/web
```

Bộ test PWA tự build và chạy trên Vite Preview. Workflow `.github/workflows/web.yml` cấu hình kiểm tra với thay đổi frontend và lockfile. Kiểm thử áp dụng cho Chrome/Chromium và dữ liệu trình duyệt hoặc HTTP giả lập. CI từ xa và thiết bị iOS thực cần xác minh riêng.

## Phụ thuộc tích hợp và việc còn lại

- Xem [hợp đồng adapter và điều kiện chạy thật](FRONTEND_INTEGRATION.md). Thay đổi của đợt này chỉ thuộc frontend, kiểm thử và tài liệu.
- Backend hiện hữu có luồng Django riêng và tính đề xuất chưa duyệt trong lượng đã cam kết. Cần thống nhất quy tắc chỉ giữ khi duyệt trước khi dùng giao diện mới với dữ liệu vận hành. Test frontend không chứng minh được khóa PostgreSQL, phân quyền hoặc tính nguyên tử phía máy chủ.
- Cần chốt quy trình hết hạn giữ theo chính sách của tổ chức, nguồn sự kiện lịch sử cho API thật, cách định danh lô kho và phạm vi nhiều tổ chức, API hồ sơ cá nhân, số liệu người thụ hưởng duy nhất và quy trình upload bền vững. Demo hiện đại diện một tổ chức.
- Figma trả giới hạn lượt đọc Starter khi đối chiếu minh họa hero của đợt này. Các màn hình dùng token và tham chiếu đã kiểm tra ở FE-02. Chưa xác minh độ khớp thị giác toàn bộ trên bản Figma hiện tại.

### Kết quả xác minh cục bộ

TypeScript strict, ESLint, build workspace và build frontend pilot đã đạt. Bộ Playwright frontend đạt 14/14, gồm luồng ba vai trò với ảnh, phân bổ một phần, cuộc đua hai tab trên một món, từ chối, hủy, gửi lặp, phân trang, điều hướng di động và lỗi xác nhận HTTP. Bài kiểm tra PWA trên bản production đạt 1/1, thử tải lại khi mất mạng và kiểm tra danh sách cache. Tổng cộng 15 bài kiểm tra frontend đạt.
