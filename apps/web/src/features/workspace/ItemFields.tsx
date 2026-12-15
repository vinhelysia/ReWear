import type { Donation } from "@/services/platform";

export const conditions = { NEW:"Mới", GOOD:"Còn tốt", WORN:"Đã sử dụng nhiều" };
export const groups=["Áo","Quần","Váy","Bộ đồ","Khác"];
export function ItemFields({existing}: { existing: Donation }) {
  const locked = !!existing.target;
  return <>
    <label>Tên quyên góp<input name="title" maxLength={100} defaultValue={existing.title}/></label>
    {locked ? <><p>Loại đồ và cỡ theo nhu cầu đã chọn.</p>
      <input type="hidden" name="group" value={existing.group ?? ""}/></> :
      <label>Danh mục<select name="group" defaultValue={existing.group ?? ""}><option value="">Chọn theo loại đồ</option>{groups.map(g=><option key={g}>{g}</option>)}</select></label>}
    <label>Loại đồ<input name="category" required maxLength={80} defaultValue={existing.category} readOnly={locked}/></label>
    <label>Cỡ<input name="size" required maxLength={15} defaultValue={existing.size} readOnly={locked}/></label>
    <label>Số lượng<input name="quantity" required type="number" min="1" max="999" defaultValue={existing.quantity}/></label>
    <label>Tình trạng tự đánh giá<select name="condition" required defaultValue={existing.condition ?? ""}>
      <option value="">Chọn tình trạng</option>{Object.entries(conditions).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>Mô tả<input name="description" maxLength={600} defaultValue={existing.description}/></label>
    {existing.photoUrl && <label className="check-field"><input type="checkbox" name="removePhoto"/> Gỡ ảnh hiện tại</label>}
    <label>Ảnh trang phục (tùy chọn, tối đa 2 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"/></label>
  </>;
}
