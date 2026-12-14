import { Form,Link,redirect,useActionData,useLoaderData,useLocation,useNavigation,type ActionFunctionArgs,type LoaderFunctionArgs } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import { platform,demo } from "@/services/client";
import { errorMessage } from "@/services/http-platform";

export async function loadAccount({request}:LoaderFunctionArgs) {
  const user=await (await platform).current(request.signal);
  if(!user) throw redirect("/login?"+new URLSearchParams({next:new URL(request.url).pathname}));
  return user;
}
export async function saveAccount({request}:ActionFunctionArgs) {
  const api=await platform,user=await api.current();
  if(!user) throw redirect("/login?next=/profile");
  const fields=await request.formData();
  try {
    if(new URL(request.url).pathname==="/settings") {
      const large=fields.get("large")==="on";
      localStorage.setItem("rewear.text.large",String(large));document.documentElement.classList.toggle("large-text",large);
    } else {
      const name=String(fields.get("name") || "").trim();
      if(!name || name.length>100) throw new Error("Nhập tên hiển thị từ 1 đến 100 ký tự.");
      await api.updateProfile(name);
    }
    return {success:true};
  } catch(error) {return {error:errorMessage(error)};}
}
export function AccountPage() {
  const user=useLoaderData<typeof loadAccount>(),result=useActionData<typeof saveAccount>(),busy=useNavigation().state!=="idle";
  const settings=useLocation().pathname==="/settings";
  return <section className="detail-page stack"><h1>{settings ? "Cài đặt tài khoản" : "Hồ sơ cá nhân"}</h1>
    <Form method="post" className="panel stack">{settings ? <><h2>Hiển thị trên thiết bị</h2><label className="check-field"><input name="large" type="checkbox" defaultChecked={localStorage.getItem("rewear.text.large")==="true"}/>Dùng cỡ chữ lớn</label>
    <Link to="/forgot-password">Khôi phục mật khẩu</Link><Link to="/privacy">Quyền riêng tư</Link></> : <><label>Tên hiển thị<input required maxLength={100} name="name" defaultValue={user.name}/></label>
    {user.email && <p>Email · {user.email}</p>}<p>Hoạt động hiện tại · {user.role==="ORGANIZATION" ? "Tổ chức" : user.role==="DONOR" ? "Quyên góp" : user.role==="RECEIVER" ? "Nhận quần áo" : "Chưa chọn"}</p>
    {user.role!=="ORGANIZATION" && <Link to="/activities">Đổi hoạt động</Link>}</>}
    <Button type="submit" loading={busy}>Lưu thay đổi</Button>{result?.success && <Feedback kind="success">Đã lưu thay đổi.</Feedback>}{result?.error && <Feedback kind="error">{result.error}</Feedback>}</Form></section>;
}
export function InfoPage() {
  const privacy=useLocation().pathname==="/privacy";
  return <article className="detail-page stack"><h1>{privacy ? "Quyền riêng tư" : "Điều khoản tham gia"}</h1>
    {privacy ? <><h2>Thông tin hiển thị công khai</h2><p>Bảng nhu cầu tổng hợp loại trang phục, cỡ và số lượng. Tên, email, ghi chú và lịch nhận thuộc khu vực có đăng nhập.</p>
    <h2>Người có thể xem hồ sơ</h2><p>Người tặng theo dõi tiến độ món đã gửi. Người nhận xem phân bổ của mình. Tổ chức phụ trách được xem thông tin cần thiết cho kiểm tra và bàn giao.</p>
    {demo && <p>Dữ liệu minh họa được lưu trong trình duyệt này. Dùng thông tin thử nghiệm khi trải nghiệm trên máy dùng chung.</p>}</> :
    <><h2>Quyên góp và tiếp nhận</h2><p>Quần áo được trao miễn phí. Hãy khai đúng loại, cỡ, số lượng và tình trạng. Tổ chức kiểm tra trực tiếp trước khi đưa đồ vào kho.</p>
    <h2>Ghép nối và bàn giao</h2><p>Người nhận có thể đồng ý hoặc từ chối phân bổ. Sau xác nhận, tổ chức sắp xếp thời gian và địa điểm. Số lượng đã trao được ghi nhận khi hoàn tất bàn giao thực tế.</p></>}
    <Link to="/">Về trang chủ</Link></article>;
}
