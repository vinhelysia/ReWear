import type { Donation, Need, Match, Distribution, Role, Notice } from "../platform";
export type DemoState = {
  donations: (Donation & { owner: string; target?: string })[];
  needs: (Need & { owner: string })[]; matches: (Match & { withdrawn?: boolean })[]; distributions: Distribution[];
  receipts: Record<string, string>;
  results?:Record<string,string>;
  accounts?:{id:string;email:string;name:string;salt:string;hash:string;reset?:{token:string;expires:number}}[];
  profiles?:Record<string,string>;
  notices?: (Notice & { owner:string })[];
};
function seed(): DemoState {
  return { donations: [], matches: [], distributions: [], receipts: {}, needs: [
    { id: "need-m", owner: "demo-RECEIVER", category: "Áo sơ mi", size: "M", quantity: 5, fulfilled: 0, status: "OPEN" },
    { id: "need-l", owner: "demo-RECEIVER", category: "Áo khoác", size: "L", quantity: 2, fulfilled: 0, status: "OPEN" },
  ] };
}
let opening: Promise<IDBDatabase> | undefined;
function open() {
  return opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("rewear-development-v1", 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore("platform");
      store.add(seed(), "state");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opening = undefined; reject(req.error); };
  });
}
export async function access<T>(mode: IDBTransactionMode, operation: (state: DemoState) => T): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("platform", "readwrite");
    const store = tx.objectStore("platform");
    const req = store.get("state");
    let result: T;
    req.onsuccess = () => {
      try {
        const state: DemoState = req.result;
        let expired = false;
        for (const m of state.matches) {
          if (m.status !== "APPROVED" || !m.expiresAt || Date.parse(m.expiresAt)>Date.now()) continue;
          m.status="CANCELLED"; m.expired=true; m.withdrawn=true; expired=true;
          const n=state.needs.find(n=>n.id===m.needId);
          const at=new Date().toISOString();
          const event={role:"ORGANIZATION" as const,at,label:"Hết hạn xác nhận · Đã trả đồ về kho"};
          if(n) {
            (n.history??=[]).push(event);
            (state.notices??=[]).push({id:crypto.randomUUID(),owner:n.owner,title:event.label,readAt:null,createdAt:at,href:"/receiver/needs/"+n.id});
          }
          const d=state.donations.find(d=>d.id===m.donationId);
          if(d) (d.history??=[]).push(event);
        }
        if(expired) store.put(state,"state");
        result = operation(state);
        if (mode === "readwrite") store.put(state, "state");
      } catch (error) { reject(error); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? new Error("Thao tác chưa được lưu."));
  });
}
export { garmentKey as demandId } from "../../features/workspace/garments";
export const demoIdentity = (role: Role) => ({ id: "demo-" + role, role });
