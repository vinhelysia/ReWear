import React, { useState } from "react";

export const state = JSON.parse(document.getElementById("rewear-state").textContent);

export function Form({ action, children, className }) {
  return <form method="post" action={action} className={className}>
    <input type="hidden" name="csrfmiddlewaretoken" value={state.csrf} />
    {children}
  </form>;
}

export function Title({ children, lead }) {
  return <section className="page-title"><h1>{children}</h1>{lead && <p>{lead}</p>}</section>;
}

export function Choices({ options }) {
  return options.map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export const GARMENT_SIZES = ["S", "M", "L", "XL"];

export function GarmentSize({ label, initial = "", onChange, maxLength = 20 }) {
  const [choice, setChoice] = useState(GARMENT_SIZES.includes(initial) ? initial : "");
  const [custom, setCustom] = useState("");
  function choose(value) {
    setChoice(value);
    onChange?.(value === "other" ? custom : value);
  }
  return <fieldset className="garment-size">
    <legend>{label}</legend>
    <div className="size-options">
      {[...GARMENT_SIZES, "other"].map(value => <label key={value}>
        <input type="radio" name="size_choice" value={value} required
          checked={choice === value} onChange={() => choose(value)}/>
        <span>{value === "other" ? "Khác" : value}</span>
      </label>)}
    </div>
    {choice === "other" ? <label>Cỡ khác trên nhãn
      <input name="size" required maxLength={maxLength} autoCapitalize="characters" placeholder="Ví dụ XS, XXL, 38"
        value={custom} onChange={event => { setCustom(event.target.value); onChange?.(event.target.value); }}/>
    </label> : <input type="hidden" name="size" value={choice}/>}
  </fieldset>;
}

const LOCAL_KEY = "rewear.saved.v1";

function readLocalSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return {
      tickets: Array.isArray(raw.tickets) ? raw.tickets : [],
      bags: Array.isArray(raw.bags) ? raw.bags : [],
    };
  } catch {
    return { tickets: [], bags: [] };
  }
}

export function saveLocalCloset(kind, entry) {
  try {
    const idKey = kind === "tickets" ? "ticket" : "token";
    const cur = readLocalSaved();
    const list = [entry, ...cur[kind].filter(item => item && item[idKey] !== entry[idKey])].slice(0, 8);
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...cur, [kind]: list }));
  } catch { /* storage disabled: session cookie still tracks it */ }
}

export function SavedLinks({ compact = false }) {
  const sessionSaved = state.saved || { tickets: [], bags: [] };
  const localSaved = readLocalSaved();
  const ticketsById = new Map();
  for (const t of [...localSaved.tickets, ...sessionSaved.tickets]) {
    if (t && t.ticket) ticketsById.set(t.ticket, t);
  }
  const bagsById = new Map();
  for (const b of [...localSaved.bags, ...sessionSaved.bags]) {
    if (b && b.token) bagsById.set(b.token, b);
  }
  const tickets = [...ticketsById.values()];
  const bags = [...bagsById.values()];
  if (!tickets.length && !bags.length) return null;
  return <section className={compact ? "saved-bar" : "panel saved-panel"}>
    <h2>Phiếu &amp; túi của bạn trên thiết bị này</h2>
    <ul>
      {tickets.map(t => <li key={t.ticket}>
        <a href={"/tu-ao/phieu/" + t.ticket + "/"}><strong>Phiếu: {t.item}</strong> · {t.label}{t.until ? " (đến " + t.until + ")" : ""}</a>
      </li>)}
      {bags.map(b => <li key={b.token}>
        <a href={"/tu-ao/tui/" + b.token + "/"}><strong>Túi tặng đồ</strong> · {b.received ? "Đã tiếp nhận " + b.counted + " món" : "Chờ kiểm đếm (" + b.declared + " món khai)"}</a>
      </li>)}
    </ul>
  </section>;
}

const icons = {
  hanger: <path d="M9 6a3 3 0 1 1 4 2.83c-.7.25-1 .6-1 1.17v1m0 0L2.7 17.3A1.5 1.5 0 0 0 3.5 20h17a1.5 1.5 0 0 0 .8-2.7Z"/>,
  play: <><circle cx="12" cy="12" r="9.5"/><path d="m10 8 6 4-6 4Z" fill="currentColor" strokeWidth="1"/></>,
  user: <><circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-1a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6v1"/></>,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
  reset: <path d="M3.5 10A8.5 8.5 0 1 1 5 17M3.5 4v6H10"/>,
  code: <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/></>,
  down: <path d="m6 9 6 6 6-6"/>,
  shirt: <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>,
  heart: <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  check: <path d="M20 6 9 17l-5-5"/>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 18v3"/></>,
  pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></>,
  bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></>,
  menu: <><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></>,
  close: <path d="M18 6 6 18M6 6l12 12"/>,
  back: <path d="M19 12H5M12 19l-7-7 7-7"/>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  swap: <path d="m17 3 4 4-4 4M3 7h18M7 21l-4-4 4-4M21 17H3"/>,
  calendar: <><path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/></>,
};

export function Icon({ name, size = 20 }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{icons[name]}</svg>;
}
