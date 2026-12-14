import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "@/components/ui/button";

export function Connectivity() {
  const [offline,setOffline] = useState(!navigator.onLine);
  const { needRefresh: [update], updateServiceWorker } = useRegisterSW();
  useEffect(() => {
    const online = () => setOffline(false);
    const lost = () => setOffline(true);
    window.addEventListener("online",online); window.addEventListener("offline",lost);
    return () => { window.removeEventListener("online",online); window.removeEventListener("offline",lost); };
  }, []);
  return <>{offline && <aside role="status" className="demo-note">Đang ngoại tuyến. Kết nối lại để đồng bộ dữ liệu và gửi yêu cầu.</aside>}
    {update && <aside className="demo-note" role="status">ReWear có phiên bản mới. <Button onClick={() => void updateServiceWorker(true)}>Tải lại ứng dụng</Button></aside>}</>;
}
