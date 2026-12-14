import { useEffect,useRef,useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PhotoPreview({file,alt}:{file:File;alt:string}) {
  const [url,setUrl]=useState("");
  useEffect(()=>{const src=URL.createObjectURL(file);setUrl(src);return ()=>URL.revokeObjectURL(src);},[file]);
  return url ? <img className="preview" alt={alt} src={url}/> : null;
}
export function PhotoField({label,file,onPick}:{label:string;file?:File;onPick:(file?:File)=>void}) {
  const input=useRef<HTMLInputElement>(null);
  return <div className="stack"><label><Upload aria-hidden size={20}/>{label}<input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>onPick(e.target.files?.[0])}/></label>
    {file && <><PhotoPreview file={file} alt="Ảnh đã chọn"/><Button variant="secondary" onClick={()=>{onPick();if(input.current)input.current.value="";}}>Gỡ ảnh</Button></>}</div>;
}
