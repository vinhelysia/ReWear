import type { Donation, CommunityNeed } from "@/services/platform";

export const conditions = { NEW:"Mới", GOOD:"Còn tốt", WORN:"Đã sử dụng nhiều" };
export function ItemFields({ donor, existing, target }: { donor: boolean; existing?: Donation; target?: CommunityNeed | null }) {
  return <>
    {donor && <label>Tên quyên góp<input name="title" maxLength={100} defaultValue={existing?.title}/></label>}
    <label>Danh mục<select name="group" defaultValue={existing?.group ?? target?.group ?? ""}><option value="">Chọn theo loại đồ</option>{["Áo","Quần","Váy","Bộ đồ","Khác"].map(g=><option key={g}>{g}</option>)}</select></label>
    <label>Loại đồ<input name="category" required maxLength={80} defaultValue={existing?.category ?? target?.category} readOnly={!!target}/></label>
    <label>Cỡ<input name="size" required maxLength={15} defaultValue={existing?.size ?? target?.size} readOnly={!!target}/></label>
    <label>Số lượng<input name="quantity" required type="number" min="1" max="999" defaultValue={existing?.quantity ?? 1}/></label>
    {donor && <><label>Tình trạng tự đánh giá<select name="condition" required defaultValue={existing?.condition ?? ""}>
      <option value="">Chọn tình trạng</option>{Object.entries(conditions).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Mô tả<input name="description" maxLength={600} defaultValue={existing?.description}/></label>
      {existing?.photoUrl && <label><input type="checkbox" name="removePhoto"/> Gỡ ảnh hiện tại</label>}
      <label>Ảnh trang phục (tùy chọn, tối đa 2 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"/></label></>}
  </>;
}
