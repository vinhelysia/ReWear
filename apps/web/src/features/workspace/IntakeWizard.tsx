import { useEffect, useRef, useState } from "react";
import { useBlocker, useFetcher } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import { organizationName, type CommunityNeed } from "@/services/platform";
import { PhotoField,PhotoPreview } from "./PhotoField";
import { conditions, groups } from "./ItemFields";

const blank = {title:"",group:"Áo",category:"",size:"",quantity:"1",condition:"GOOD",description:""};
type Line=typeof blank;
const defaults={notes:"",requirements:"",area:"",requestedPriority:"LOW"};
function GarmentFields({line,change,donor,locked}:{line:Line;change:(next:Line)=>void;donor:boolean;locked:boolean}) {
  const field=(key:keyof Line)=>({value:line[key],onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>change({...line,[key]:e.target.value})});
  return <div className="field-grid">
    {donor && <label className="wide">Tên món đồ<input {...field("title")} maxLength={100} placeholder="Ví dụ: Áo sơ mi đi học"/></label>}
    <label>Danh mục<select {...field("group")} disabled={locked}>{groups.map(g=><option key={g}>{g}</option>)}</select></label>
    <label>Loại đồ<input {...field("category")} required readOnly={locked} maxLength={80} placeholder="Áo sơ mi trắng"/></label>
    <label>Cỡ<input {...field("size")} required readOnly={locked} maxLength={15} placeholder="M"/></label>
    <label>Số lượng<input {...field("quantity")} required type="number" min="1" max="999"/></label>
    {donor && <><label>Tình trạng tự đánh giá<select {...field("condition")}>{Object.entries(conditions).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
    <label className="wide">Mô tả bổ sung<textarea {...field("description")} maxLength={600} rows={2}/></label></>}
  </div>;
}
export function IntakeWizard({donor,target:originalTarget,targetId,targetClosed,owner}:{donor:boolean;target?:CommunityNeed|null;targetId?:string|null;targetClosed:boolean;owner:string}) {
  const [general,setGeneral]=useState(false);
  const target=general ? null : originalTarget;
  const kind=donor ? "donate" : "request";
  const key="rewear.intake."+owner+"."+kind+"."+(targetId || "general");
  const steps=donor ? ["Trang phục","Hình ảnh","Bàn giao","Kiểm tra"] : ["Trang phục","Thông tin thêm","Kiểm tra"];
  const [draft,setDraft]=useState(()=>{
    const initial={lines:[{...blank,category:target?.category ?? "",size:target?.size ?? "",group:target?.group ?? blank.group}],extra:defaults};
    try { const saved=JSON.parse(sessionStorage.getItem(key) || "null"); return saved?.lines?.length ? saved as typeof initial : initial; } catch {return initial;}
  });
  const [step,setStep]=useState(0),[dirty,setDirty]=useState(false),[photos,setPhotos]=useState<(File|undefined)[]>([]),[percent,setPercent]=useState(0);
  const [error,setError]=useState(""),[operation,setOperation]=useState<string>(()=>{
    try {return JSON.parse(sessionStorage.getItem(key) || "null")?.operation || crypto.randomUUID();} catch{return crypto.randomUUID();}
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(()=>{
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  },[step]);
  const fetcher=useFetcher<{error?:string}>();
  const sending=useRef(false);
  const busy=fetcher.state!=="idle";
  const blocker=useBlocker(dirty && !busy && !sending.current);
  useEffect(()=>{if(blocker.state==="blocked") {
    if(window.confirm("Rời biểu mẫu? Nội dung chữ được giữ trong tab này. Khi quay lại, hãy chọn lại ảnh.")) blocker.proceed(); else blocker.reset();
  }},[blocker]);
  useEffect(()=>{
    if(!dirty) return;
    try { sessionStorage.setItem(key,JSON.stringify({...draft,operation})); } catch { /* the form remains in memory */ }
    const warn=(e:BeforeUnloadEvent)=>{if(!sending.current) e.preventDefault();};
    window.addEventListener("beforeunload",warn);return ()=>window.removeEventListener("beforeunload",warn);
  },[draft,key,dirty,operation]);
  useEffect(()=>{
    const progress=(event:Event)=>{const update=(event as CustomEvent<{key:string;percent:number}>).detail;if(update.key===operation)setPercent(update.percent);};
    window.addEventListener("rewear-upload",progress);return ()=>window.removeEventListener("rewear-upload",progress);
  },[operation]);
  useEffect(()=>{if(fetcher.state==="idle") sending.current=false;},[fetcher.state]);
  function change(next:typeof draft) {setDraft(next);setDirty(true);setOperation(crypto.randomUUID());setError("");}
  const last=step===steps.length-1;
  const lines=draft.lines;
  function advance(event:React.FormEvent) {
    event.preventDefault();
    if(busy || sending.current) return;
    if (!last) {
      if (step===0 && lines.some(l=>!l.category.trim() || !l.size.trim())) {
        setError("Nhập loại đồ và cỡ cho từng nhóm trang phục.");
        return;
      }
      if (!error) setStep(step+1);
      return;
    }
    const submitter=(event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;
    const data=new FormData();
    for(const [name,value] of Object.entries(lines[0])) data.set(name,value);
    for(const [name,value] of Object.entries(draft.extra)) data.set(name,value);
    data.set("intent",kind);data.set("key",operation);data.set("draftKey",key);data.set("send",submitter?.value ?? "pending");
    photos.forEach((photo,i)=>{if(photo)data.set(i ? "photo-"+i : "photo",photo);});
    setPercent(0);
    if(target) data.set("target",target.id);
    data.set("additional",JSON.stringify(lines.slice(1).map(l=>({...l,title:l.title.trim() || l.category,quantity:Number(l.quantity)}))));
    sending.current=true;void fetcher.submit(data,{method:"post",encType:"multipart/form-data"});
  }
  function pick(index:number,next?:File) {
    function update(file?:File) {setPhotos(current=>{const result=[...current];result[index]=file;return result;});}
    setError("");setOperation(crypto.randomUUID());setDirty(true);
    if(next && (!["image/jpeg","image/png","image/webp"].includes(next.type) || next.size>2*1024*1024)) {
      setError("Chọn ảnh JPG, PNG hoặc WebP tối đa 2 MB.");update();return;
    }
    update(next);
  }
  return <section className="panel stack wizard">
    <ol className="stepper" aria-label="Các bước">{steps.map((s,i)=><li key={s} aria-current={i===step ? "step" : undefined} className={i<=step ? "reached" : ""}>
      <span>{i<step ? <Check size={15}/> : i+1}</span>{s}</li>)}</ol>
    <h2 tabIndex={-1} ref={heading}>{steps[step]}</h2>{target && <div className="callout">
      <p>Nhu cầu {target.category} · Cỡ {target.size} · Còn thiếu {target.quantity-target.fulfilled} món.</p>
      <p>Tổ chức sẽ kiểm tra quần áo và duyệt ghép theo nhu cầu thực tế. Bạn không cần chọn người nhận.</p>
    </div>}
    {targetClosed && !general && <div className="stack"><Feedback kind="empty">Nhu cầu đã đóng. Bạn có thể chuyển các món đã nhập sang quyên góp chung.</Feedback><Button variant="secondary" onClick={()=>setGeneral(true)}>Chuyển sang quyên góp chung</Button></div>}
    <form className="stack" onSubmit={advance}>
      {step===0 && <>{lines.map((line,index)=><fieldset key={index} className="stack">
        {donor && <legend>Nhóm trang phục {index+1}</legend>}
        <GarmentFields line={line} donor={donor} locked={!!target && !index} change={next=>change({...draft,lines:lines.map((l,i)=>i===index ? next : l)})}/>
        {index>0 && <Button variant="secondary" onClick={()=>{change({...draft,lines:lines.filter((_,i)=>i!==index)});setPhotos(photos.filter((_,i)=>i!==index));}}><Trash2 size={16}/> Bỏ nhóm này</Button>}
      </fieldset>)}{donor && lines.length<20 && <Button variant="secondary" onClick={()=>change({...draft,lines:[...lines,{...blank}]})}><Plus size={16}/> Thêm loại hoặc cỡ khác</Button>}</>}
      {step===0 && error && <Feedback kind="error">{error}</Feedback>}
      {step===1 && (donor ? <><p>Thêm ảnh cho từng nhóm để tổ chức đối chiếu khi kiểm tra trực tiếp.</p>
        {lines.map((line,i)=><PhotoField key={i} label={"Ảnh trang phục · "+line.category+" · "+line.size+" (tùy chọn, tối đa 2 MB)"} file={photos[i]} onPick={f=>pick(i,f)}/>)}
        {error && <><Feedback kind="error">{error}</Feedback><Button variant="secondary" onClick={()=>setError("")}>Tiếp tục không kèm ảnh</Button></>}
      </> : <>{(["notes","requirements","area"] as const).map((k,i)=><label key={k}>{["Ghi chú","Yêu cầu bổ sung","Khu vực muốn nhận"][i]} (tùy chọn)
        <input maxLength={600} value={draft.extra[k]} onChange={e=>change({...draft,extra:{...draft.extra,[k]:e.target.value}})}/></label>)}
        <label>Mức ưu tiên mong muốn<select value={draft.extra.requestedPriority} onChange={e=>change({...draft,extra:{...draft.extra,requestedPriority:e.target.value}})}><option value="LOW">Thông thường</option><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option></select></label>
        <p>Tổ chức sẽ xem xét mức ưu tiên. Thông tin cá nhân và ghi chú chỉ hiển thị trong không gian được cấp quyền.</p></>)}
      {donor && step===2 && <><h3>{organizationName}</h3><p>Mang quần áo sạch, khô và mã quyên góp đến bàn tiếp nhận của tổ chức. Tình nguyện viên kiểm tra từng loại, cỡ và số lượng thực nhận.</p><p>Hình thức bàn giao trực tiếp tại tổ chức.</p></>}
      {last && <><ul className="stack">{lines.map((l,i)=><li className="callout" key={i}><strong>{l.title || l.category}</strong> · {l.group} · {l.category} · Cỡ {l.size} · {l.quantity} món
        {donor && <p>{conditions[l.condition as keyof typeof conditions]} {l.description}</p>}</li>)}</ul>
        {photos.map((f,i)=>f && <PhotoPreview key={i} file={f} alt={"Ảnh sẽ gửi · "+lines[i].category}/>)}
        <p>{donor ? organizationName+" · Bàn giao trực tiếp. Quần áo sẽ được tổ chức kiểm duyệt trước khi đưa vào phân phối." : "ReWear sẽ tìm quần áo phù hợp từ nguồn đã được kiểm duyệt. Thông tin cá nhân của bạn sẽ không được công khai trên danh sách nhu cầu cộng đồng."}</p>
        {!donor && <p>{[draft.extra.area,draft.extra.notes,draft.extra.requirements].filter(Boolean).join(" · ")}</p>}</>}
      {fetcher.data?.error && <div><Feedback kind="error">{fetcher.data.error}</Feedback>{target && <Button variant="secondary" onClick={()=>{setGeneral(true);setOperation(crypto.randomUUID());}}>Chuyển sang quyên góp chung</Button>}</div>}
      {busy && photos.some(Boolean) && <label>Đang gửi ảnh · {percent}%<progress max={100} value={percent}/></label>}
      <div className="actions">{step>0 && <Button disabled={busy} variant="secondary" onClick={()=>{setStep(step-1);setError("");}}><ArrowLeft size={16}/>Quay lại</Button>}
      {last && donor && <Button variant="secondary" type="submit" value="draft" disabled={targetClosed && !general} loading={busy}>Lưu bản nháp</Button>}
      <Button type="submit" value="pending" disabled={!!error || (targetClosed && !general)} loading={busy}>{last ? donor ? "Gửi quyên góp" : "Gửi nhu cầu" : "Tiếp tục"}<ArrowRight size={16}/></Button></div>
    </form>
  </section>;
}
