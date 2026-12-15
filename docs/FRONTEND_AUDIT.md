# Kiểm định frontend ReWear · 15/12/2026

Phạm vi là `apps/web`, gồm React, adapter HTTP, demo IndexedDB và PWA. Đối chiếu [đặc tả V2.0](PRODUCT_SPECIFICATION_V2.md), [FigJam trang 0:1](https://www.figma.com/board/uIdwb6uI4HH6aW5362T4hT) và [khung đầu trang Figma 2:11](https://www.figma.com/design/s16BuwaasZUIJC98aD2P7P?node-id=2-11). Giữ yêu cầu mới nhất của chủ sản phẩm về một tài khoản thành viên dùng cả hai hoạt động sau đăng nhập.

**Kết luận** — Đã chạy được hành trình chính trong Chrome với dịch vụ demo. Chưa nghiệm thu vận hành thật. IndexedDB dùng chung theo origin, còn phiên demo thuộc từng tab. Phản hồi HTTP trong kiểm thử do Playwright hoặc Axios mô phỏng. Chưa kiểm tra được một máy chủ V2 lưu dữ liệu vào PostgreSQL.

## Đối chiếu hành trình 3–5–4–3

Bài `tests/v2.spec.ts` mở bốn tab trong cùng ngữ cảnh trình duyệt. Lan gửi nhu cầu 3 áo sơ mi trắng cỡ M và ghi chú riêng. Khách mở nhu cầu công khai, xác nhận ghi chú không xuất hiện. Mai dùng đúng đường dẫn từ thẻ nhu cầu để gửi 5 áo. CLB nhập vị trí kho, kiểm tra trực tiếp và duyệt 4 áo. CLB tạo đề xuất, duyệt giữ 3, Lan đồng ý, CLB hẹn lịch và xác nhận đã trao thực tế.

| Mốc | Có thể phân bổ | Đang giữ | Đã trao | Đã đáp ứng | Còn thiếu |
|---|---:|---:|---:|---:|---:|
| Đã duyệt và đề xuất 3 | 4 | 0 | 0 | 0 | 3 |
| Tổ chức duyệt giữ 3 | 1 | 3 | 0 | 0 | 3 |
| Người nhận đồng ý, đã hẹn lịch | 1 | 3 | 0 | 0 | 3 |
| Hoàn tất bàn giao | **1** | **0** | **3** | **3** | **0** |

Ở mốc cuối, bài thử đọc lại dữ liệu theo mã phiếu từ adapter và đối chiếu giao diện kho, nhu cầu, đóng góp và báo cáo tổ chức. Nhu cầu `FULFILLED`, phân bổ `COMPLETED`, duy nhất một bàn giao `COMPLETED` với 3 món. Bảng công khai hết nhu cầu tương ứng. Tác động từ 0 tăng lên 3 món, 1 lượt, 1 nhu cầu đủ và 1 người nhận. Phép đối chiếu kho là 4 món đạt = 1 khả dụng + 0 giữ + 3 đã trao. Một món chưa đạt nằm ngoài kho. Mốc hẹn lịch được kiểm tra bằng tiến độ 0/3 và tác động 0 trước bàn giao.

## Những lỗi đã sửa

Bốn trong năm bài hồi quy đầu tiên của `tests/audit.spec.ts` thất bại trên mã ban đầu. Kiểm tra tự ghép, quyền và hủy đã đạt từ đầu. Các bài bổ sung kiểm tra những trường hợp khác bên dưới.

| Mức | Bằng chứng và ảnh hưởng | Xử lý trong frontend |
|---|---|---|
| P0 | Đề xuất 3 món bị tính lại thành 2 sau khi lô hàng được giữ cho phiếu khác. Lệnh duyệt với mã cũ vẫn thành công. | Demo thu hồi đề xuất cũ và cấp mã mới khi số lượng thay đổi. Duyệt lại phải khớp lượng khả dụng và nhu cầu chưa phân bổ. |
| P0 | Kiểm tra trước duyệt từng cho phép giữ 2 khi lô có 4, bộ đếm báo đã giữ 3 và danh sách ghép thiếu dữ liệu. | Dùng chung phép tính kho, kiểm tra danh mục, loại, cỡ, số lượng và trạng thái. Chặn dữ liệu HTTP không khớp, phiếu trùng hoặc sai số lượng. Demo đối chiếu lô, phân bổ và nhu cầu lần nữa trước khi hoàn tất. |
| P0 | Bài kiểm thử HTTP tái hiện phân bổ còn giữ cho phiếu đã hủy. Bộ đếm đã đáp ứng cũng có thể lệch tổng bàn giao hoàn tất. | Adapter kiểm tra số lượng giữ theo trạng thái phiếu, tổng đã trao theo phân bổ hoàn tất, từng phân bổ và phiếu bàn giao tương ứng. Chặn thao tác khi dữ liệu lệch và yêu cầu tải lại. |
| P1 | Người nhận có thể thấy quyết định nội bộ hoặc tiếp tục thao tác khi thời hạn xác nhận đã qua mà máy chủ chưa cập nhật. | Lọc danh sách theo nhu cầu của người nhận và trạng thái công bố. Tải lại khi đến hạn, ẩn thao tác và chờ dịch vụ xác nhận giải phóng kho. Từ chối thành công dẫn về nhu cầu tương ứng. |
| P1 | Đường dẫn chi tiết kết thúc bằng `/new` có thể mở sai biểu mẫu. Lịch quá giờ vẫn được tính vào nhóm sắp tới. | Chỉ cho tạo mới trên route đã khai báo. Có bộ lọc quá giờ và liên kết đối chiếu từ trang tổng quan. |
| P1 | Chi tiết người tặng có cả ghi chú nội bộ và vị trí lưu kho. | Lọc dữ liệu trả cho người tặng ở cả hai adapter, giữ kết quả kiểm tra cần thiết. Máy chủ cũng phải lọc trước khi gửi. |
| P1 | Hai áo và hai quần cùng tên “Thể thao”, cùng cỡ M hiển thị thành bốn áo. | Tách tổng hợp công khai theo danh mục, loại và cỡ. Giữ khả năng gửi bản nháp cũ theo mã hai trường khi còn nhu cầu phù hợp. |
| P1 | Bản nháp theo nhu cầu cho sửa cỡ rồi bị từ chối khi lưu. | Khóa các trường định danh của nhóm đã chọn, cho sửa số lượng, ảnh và mô tả. |
| P1 | Khi bỏ đề xuất, tổ chức không có nơi ghi lý do. Vị trí kho được điền sẵn dù chưa có kiểm tra. | Yêu cầu lý do, lưu và đọc lại sau tải trang. Yêu cầu nhập vị trí thực và chọn danh mục trước khi duyệt. |
| P1 | Lỗi thông báo hoặc nhu cầu công khai có thể làm mất toàn bộ trang tổng quan. Đánh dấu từng thông báo dùng sai phương thức theo đặc tả. | Tách lỗi theo khu vực, giữ thao tác chính, dùng PATCH cho từng thông báo và POST cho tất cả. |
| P2 | Khó so sánh thông tin khai báo và thực nhận. Trên điện thoại, thanh truy cập nhanh có thể che ô vị trí kho. | Đối chiếu hai cột trên desktop, xếp dọc trên mobile, nhắc số đạt và chưa đạt trước khi duyệt. Thanh truy cập nhanh trở về cuối trang khi nhập liệu. Từ nhu cầu có thể tra kho phù hợp. |
| P2 | Thành viên tổ chức gặp nút dẫn vào quyên góp cá nhân. Tổng quan thiếu hàng chờ lên lịch. Tìm bàn giao theo loại đồ không khớp. | Hiện lối vào kiểm duyệt và phiếu nhu cầu cho tổ chức. Bổ sung hàng chờ, liên kết lô và phiếu, sửa tìm kiếm, bộ lọc ưu tiên và ngày địa phương. |
| P2 | Chuông và số chưa đọc xuống hai hàng, menu điện thoại thiếu tên hiển thị. Biểu mẫu nhận chuỗi chỉ có khoảng trắng ở bước đầu. | Tăng vùng nhấn, thêm nhãn, điều chỉnh lớp hiển thị hộp thoại, chuyển tiêu điểm theo trang và bước, báo lỗi sớm. Dùng chung danh mục và nhãn tình trạng quyên góp. |

## Phạm vi kiểm tra 27 tiêu chí

| Nhóm tiêu chí | Màn hình, thao tác và kết quả |
|---|---|
| 1–2 · Sản phẩm, cấu trúc thông tin | Trang chủ, giới thiệu, cách hoạt động, danh sách và chi tiết nhu cầu công khai. Trang chủ và hướng dẫn cùng trình bày sáu bước. Danh sách hỗ trợ lọc danh mục và số lượng còn thiếu, đếm và xóa bộ lọc. Giữ ảnh trang phục hiện có ở vị trí hình minh họa trong Figma. |
| 3–4 · Vai trò và xác thực | Khách được chuyển sang đăng nhập khi mở trang riêng. Đăng ký một biểu mẫu, mật khẩu không khớp, tạo phiên ngay hoặc đăng nhập sau, đổi hoạt động và giữ phiếu cũ, khôi phục một lần, vai trò tổ chức riêng, trang 403/404. Đã mở hồ sơ, cài đặt, quyền riêng tư và điều khoản. |
| 5–7 · Ba không gian làm việc | Tạo, lưu, chỉnh sửa và gửi quyên góp, nhiều nhóm và ảnh. Tạo và theo dõi nhu cầu, xem phân bổ và lịch nhận. Tổ chức mở tổng quan, kiểm duyệt, kho, nhu cầu, ghép, lịch và báo cáo. |
| 8–10 · Kiểm duyệt, kho, ghép | Chưa xác nhận kiểm tra thì chưa duyệt. Từ chối có lý do, người tặng nhận thông báo, kho vẫn 0. Không tự ghép. Bỏ đề xuất không giữ kho và vẫn ghép được người khác. Hai tab tranh món cuối chỉ một lần duyệt thành công. |
| 11–14 · Xác nhận, bàn giao, tác động, đồng bộ | Từ chối nhận hoặc hết hạn trả kho. Hủy khi đang giữ bị chặn. Hủy phiếu chờ lịch, đổi và hủy lịch đã hẹn, trao một phần 3/5, trao đủ 3/3. Lệnh trùng cùng khóa ghi một lần, khóa khác không thể hoàn tất lại. Tiến độ trên tab người nhận và tác động công khai thay đổi sau bàn giao. |
| 15–18 · Dữ liệu nhập và trạng thái | Kiểm tra mật khẩu, chuỗi trống, loại ảnh sai, lý do, số lượng và kiểm tra thực tế. Thử phản hồi chậm, lỗi 503, danh sách trống, đọc lại sau lỗi và phản hồi ghi chưa xác nhận. Thử lại giữ khóa chống trùng. |
| 19 · Thông báo | Kiểm tra đếm chưa đọc, đọc một hoặc tất cả, đi tới chi tiết lịch đã hủy và kết quả kiểm duyệt. |
| 20–23 · Responsive, tiếp cận, thiết kế, liên kết | Đo chiều rộng tài liệu và kiểm tra tiêu đề, nhãn, đích liên kết tĩnh trên 33 màn hình ở 390, 768, 1024, 1440 px. Thử bàn phím, Escape và trả tiêu điểm, mở menu, đường dẫn sâu và các nút trong luồng chính. Đối chiếu ảnh chụp trang chủ, ghép, kiểm duyệt, menu và tổng quan tổ chức. Chưa nhấn từng liên kết ở mọi trạng thái hoặc kiểm định WCAG đầy đủ. |
| 24–27 · Kỹ thuật | Kiểm tra TypeScript, ESLint, Vite, PWA, thành phần dùng chung, Zod và tách HTTP khỏi demo. Dịch vụ demo chỉ được nạp động trong chế độ phát triển. Kiểm tra tệp JS production và bộ nhớ đệm của service worker. |

## Giới hạn và việc còn lại

- **P0 trước vận hành** — `pilot/flows.py` của Django vẫn tính `PROPOSED` trong `COMMITTED` khi tạo đề xuất. Quy tắc này khác với V2. Phạm vi lần này chỉ sửa frontend. Cần API V2 thực thi quyền sở hữu, phân tách tổ chức, khóa và ghi nhận giao dịch đúng một lần trong cơ sở dữ liệu. Không dùng dữ liệu cá nhân thật trong IndexedDB demo.
- **P1 tích hợp** — Cần xác nhận các phụ thuộc trong [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md), đặc biệt mã đề xuất bất biến, phản hồi kho cùng thời điểm, ẩn ghi chú, lý do bỏ đề xuất, đánh dấu thông báo, email và lưu ảnh. Adapter hiện đọc nhiều danh sách để tính tồn và báo cáo. Khi nguồn dữ liệu thay đổi giữa các lần đọc, giao diện có thể yêu cầu tải lại.
- **P2** — Demo có một tổ chức, dữ liệu ban đầu chỉ có hai nhu cầu. Tạo thêm dữ liệu bằng luồng kiểm thử. Hạn giữ 72 giờ được xử lý khi đọc/ghi demo, chưa có tác vụ định kỳ từ máy chủ. Luồng đính kèm cần chọn lại ảnh khi rời biểu mẫu. Chưa kiểm thử bằng thiết bị thật, trình đọc màn hình, Safari, Firefox, cài PWA và nâng phiên bản trên điện thoại.
- **P3** — Đo tốc độ khởi động trên mạng di động, cân nhắc tách gói JS chính và phân trang phía máy chủ. Còn cảnh báo gói lớn của Vite và chỉ thị `use client` trong Radix. Chưa đo được ngưỡng hiệu năng thực tế.

## Kết quả lần chạy cuối

| Kiểm tra | Kết quả ngày 15/12/2026 |
|---|---|
| TypeScript và ESLint | Cả hai thoát với mã 0. |
| Bộ kiểm thử web | **42/42 đạt** trong 2,1 phút. Gồm 6 bài adapter, 12 bài kiểm định, 5 bài nền tảng, 3 bài vòng đời, 5 bài tái phân phối, 2 bài màn hình, 6 bài bổ sung theo đặc tả V2.0, 2 bài hành trình V2 và 1 bài điều phối trên điện thoại. Bộ này gồm kiểm thử hàm, dữ liệu mô phỏng và tương tác Chrome. |
| Màn hình | 132 tổ hợp màn hình và chiều rộng. Không phát hiện tràn ngang ở các trạng thái đã đo. Quét được 49 đích liên kết khác nhau, chưa bấm từng đích. Kiểm tra riêng trang đối chiếu ở cả bốn chiều rộng và vị trí ô nhập khi nhận tiêu điểm ở 390 px. |
| Build production | Vite thành công. JS chính 591.638 byte, gzip 185.291 byte khi đo bằng Node.js. Không tìm thấy tên IndexedDB, khóa phiên và nút đăng nhập demo trong JS đầu ra khi dò chuỗi. |
| PWA | **1/1 đạt**. Tải lại `/about` khi ngoại tuyến, thấy thông báo mất mạng. Bộ nhớ đệm ở phiên thử không có đường dẫn `/api/`. |

Các bài bổ sung theo đặc tả nằm ở [spec-v2.spec.ts](../apps/web/tests/spec-v2.spec.ts). Các tệp kiểm thử còn lại gồm [audit.spec.ts](../apps/web/tests/audit.spec.ts) và [screens.spec.ts](../apps/web/tests/screens.spec.ts). Kịch bản chính ở [v2.spec.ts](../apps/web/tests/v2.spec.ts). Kịch bản tranh kho và đáp ứng một phần ở [redistribution.spec.ts](../apps/web/tests/redistribution.spec.ts).

## Cách chạy lại

Từ thư mục gốc trên PowerShell, sau khi cài phụ thuộc và có Chrome.

```powershell
$env:REWEAR_BROWSER_CHANNEL = "chrome"
npm.cmd run typecheck -w @rewear/web
npm.cmd run lint -w @rewear/web
npm.cmd test -w @rewear/web -- --reporter=list
npm.cmd run test:pwa -w @rewear/web
```

Playwright tự mở máy chủ HTTP ở cổng 4178 và demo ở 4180. Lệnh PWA chạy `tsc --noEmit`, build production bằng Vite rồi thử ngoại tuyến trên cổng 4182. Để thử thủ công, chạy `npm.cmd run dev:demo`, mở địa chỉ được in ra ở các tab riêng, chọn Lan, Mai và Câu lạc bộ. Dùng cùng địa chỉ gốc cho cả ba tab.
