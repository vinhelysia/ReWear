import React, { useEffect, useRef, useState } from "react";
import { Choices, Form, GARMENT_SIZES, GarmentSize, Icon, SavedLinks, Title, saveLocalCloset, state } from "./shared.jsx";

function usePoll(url, initial, ms = 2500, onData) {
  const [data, setData] = useState(initial);
  const [stale, setStale] = useState(false);
  const onDataRef = useRef(onData);
  onDataRef.current = onData;
  useEffect(() => {
    let active;
    let stopped = false;
    const tick = async () => {
      if (document.hidden || active) return;
      active = new AbortController();
      const timeout = setTimeout(() => active.abort(), 10000);
      try {
        const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store", signal: active.signal });
        if (!response.ok || response.redirected) throw new Error("Refresh failed");
        const next = await response.json();
        if (stopped) return;
        setData(next);
        setStale(false);
        onDataRef.current?.(next);
      } catch {
        if (!stopped) setStale(true);
      } finally {
        clearTimeout(timeout);
        active = null;
      }
    };
    if (initial === null) tick();
    const id = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      clearInterval(id);
      active?.abort();
      document.removeEventListener("visibilitychange", tick);
    };
  }, [url, ms]);
  return [data, stale];
}

function RefreshWarning({ stale }) {
  return stale && <p role="alert" className="notice">Chưa cập nhật được. Đang hiển thị dữ liệu lần trước và thử kết nối lại.</p>;
}

function SizePills({ current, onPick }) {
  const normalized = normalizedSize(current || "");
  return <div className="size-pills" role="group" aria-label="Chọn nhanh cỡ phổ biến">
    {GARMENT_SIZES.map(s => <button key={s} type="button" className="muted" aria-pressed={normalized === s}
      onClick={() => onPick(s)}>{s}</button>)}
  </div>;
}

function cellHeadline(row) {
  if (row.missing > 0) {
    if (row.pledged > 0) {
      return row.netMissing > 0
        ? "Còn thiếu " + row.netMissing + " áo nếu nhận đủ số đã hẹn"
        : "Dự kiến đủ nếu nhận đủ số đã hẹn";
    }
    return "Còn thiếu " + row.missing + " áo";
  }
  if (row.available) return "Có sẵn " + row.available + " món";
  return row.waiting || row.held ? "Đã đủ" : "Chưa có người chờ";
}

export function Board({ board }) {
  const prevRows = useRef(null);
  const [changed, setChanged] = useState({});
  const [liveNote, setLiveNote] = useState("");

  useEffect(() => {
    const nextMap = {};
    const updates = [];
    for (const row of board.rows) {
      const key = row.kind + ":" + row.size;
      const sig = `${row.waiting}|${row.held}|${row.received}|${row.available}|${row.pledged || 0}`;
      nextMap[key] = sig;
      if (prevRows.current && prevRows.current[key] !== sig) {
        updates.push(row.label);
      }
    }
    if (prevRows.current && updates.length) {
      const stamped = {};
      for (const row of board.rows) {
        const key = row.kind + ":" + row.size;
        if (prevRows.current[key] !== nextMap[key]) stamped[key] = true;
      }
      setChanged(stamped);
      setLiveNote("Cập nhật mới: " + updates.join(", "));
    }
    prevRows.current = nextMap;
  }, [board]);

  useEffect(() => {
    if (!liveNote) return;
    const timer = setTimeout(() => {
      setChanged({});
      setLiveNote("");
    }, 2200);
    return () => clearTimeout(timer);
  }, [changed, liveNote]);

  return <section className="panel" aria-live="polite">
    <div className="board-heading">
      <h2>Bảng nhu cầu theo cỡ</h2>
      <span className="live-feed" data-active={!!liveNote}>{liveNote}</span>
    </div>
    {!board.demo && <p className="summary">{board.registered ? board.summary : "Chưa có lượt đăng ký nào. Bạn vẫn có thể gửi tặng áo."}</p>}
    {board.totals && board.totals.pledged > 0 && <p className="pledge-banner">
      {board.pledgedBags} túi đang mang tới ({board.totals.pledged} món chờ kiểm đếm tại bàn)
    </p>}
    <div className="cells">{board.rows.filter(row => !board.demo || row.waiting + row.held + row.received + row.available + row.pledged).map(row => {
      const key = row.kind + ":" + row.size;
      const total = row.waiting + row.held + row.received;
      const done = total ? (row.held + row.received) / total : 0;
      const cls = "cell " + (row.missing ? "short" : total ? "ok" : "idle") + (changed[key] ? " changed" : "");
      return <div key={row.kind + row.size} className={cls}>
        <div className="cell-head"><Icon name="shirt" size={18}/><strong>{row.label}</strong></div>
        <span>{cellHeadline(row)}</span>
        {total > 0 && <div className="meter" role="img" aria-label={Math.round(done * 100) + "% lượt đã được giữ hoặc nhận áo"}><i style={{ "--p": done }}/></div>}
        {(total > 0 || row.pledged > 0) && <small>{row.waiting} chờ · {row.held} chờ thử · {row.received} đã nhận{row.pledged ? " · " + row.pledged + " hẹn mang" : ""}</small>}
      </div>;
    })}</div></section>;
}

function Impact({ board }) {
  const follow = board.followUp;
  return <section className="panel"><h2>Kết quả đến lúc này</h2>
    {board.handover ? <p className="big">{board.handover}</p> : <p>Chưa có bạn nào đăng ký.</p>}
    {board.totals.received > 0 && <p>{board.fit}</p>}
    <p>{board.given} món đã được trao.{follow.answered ? " " + follow.worn + " trong " + follow.answered + " bạn đã trả lời là đã mặc đi phỏng vấn." : ""}</p></section>;
}

function Hanger({ x }) {
  return <g transform={"translate(" + x + " 65)"}>
    <path d="M-10 1a11 11 0 1 1 16 10Q0 14 0 21v11" strokeWidth="3.8"/>
    <path d="M-9 27q9-6 18 0l5 8 62 33q7 9-4 11L0 47l-72 32q-11-2-4-11l62-33Z" fill="#e6a46a"/>
    <path d="M-6 33q6-3 12 0" stroke="#ffdc9e" strokeWidth="3"/>
  </g>;
}

export function Art() {
  return <svg viewBox="0 0 620 472" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <pattern id="pinstripe" width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M1 0v12" stroke="#b5d7e5" strokeWidth="1.6"/>
      </pattern>
      <path id="blouse" d="m245 116-53 24q-12 5-15 24l-29 150 45 10 21-97-5 132q82 29 172-1l-8-131 23 97 45-11-30-155q-2-12-13-17l-55-25q-47 30-98 0Z"/>
      <path id="glint" d="M0-17Q2-2 15 0 2 2 0 17-2 2-15 0-2-2 0-17Z"/>
    </defs>
    <path fill="#ddf3e8" d="M44 284C21 197 64 115 133 108 200 100 209 20 321 19c96-1 123 64 188 90 115 46 90 230 16 274C408 456 51 443 44 284Z"/>
    <ellipse cx="305" cy="419" rx="273" ry="15" fill="#cce7db"/>
    <g stroke="#193f3b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {/* Freestanding rail and hangers */}
      <path d="M107 414V86q0-19 19-19h353q19 0 19 19v328" strokeWidth="13"/>
      <path d="M106 414V86q0-19 19-19h353q19 0 19 19v328" stroke="#779a8f" strokeWidth="7"/>
      <path fill="#41665e" d="M79 416q0-7 10-7h36q10 0 10 7v4H79ZM470 416q0-7 10-7h36q10 0 10 7v4h-56Z"/>
      <Hanger x={187}/><Hanger x={404}/><Hanger x={294}/>
      {/* Golden pullover */}
      <path fill="#ffc250" d="m154 113-44 23q-11 5-14 18L55 309l36 12 30-89-9 103 127 9 12-195-34-36q-28 15-63 0Z"/>
      <path fill="#ea9031" stroke="none" d="m121 226 10-35-3 91 27-133 49-5 23 193-107-6Z"/>
      <path fill="#ffd986" d="m153 109-10 8q19 53 71 7l-5-9q-33 23-56-6ZM56 302l39 13-6 19-39-13Zm56 21 68 6-2 22-68-7Z"/>
      <path d="M104 142q26 15 17 90m-23-20-18 66m-15 32-3 9m11-6-3 9m11-6-3 9m40 9 1-5m9 6 1-5m9 7 1-6" strokeWidth="1.6"/>
      {/* Green jacket */}
      <path fill="#10966d" d="M370 111q34 18 67 0l48 24q15 6 17 28l29 165-43 7-21-92 9 115q-77 14-137 2l4-210Z"/>
      <path fill="#087456" stroke="none" d="m450 154 27 48-5 58-6-19 7 114-104 4 16-151Z"/>
      <path d="m437 110 30 39-15 9 13 10-46 88 12-102Z" fill="#43b98a"/>
      <path d="M484 137q-22 10-17 106m31 59 21-4m-33 25 43-8m-93-22 22-2 2 10-22 2" strokeWidth="2"/>
      <path d="M482 249q1-27 10-44m-2 47 3 14" stroke="#08614d" strokeWidth="2"/>
      <circle fill="#ffda87" cx="518" cy="310" r="3.8" strokeWidth="1.5"/>
      {/* The interview shirt */}
      <use href="#blouse" fill="#fffefa"/>
      <path fill="#c7e2ec" stroke="none" d="m210 180 9 37-4 62 22 52-2 33-24-6 3-131-20 94-19-4Zm145 178 8-120-11-63 20 47 7 135-24 6Zm25-135 7-34 17 91 29 34-35 8Z"/>
      <use href="#blouse" fill="url(#pinstripe)"/>
      <path d="M186 145q21 6 23 36l5 46m187-82q-23 6-24 36l-4 46m-16 64 10 30m-134-87-10 43m-52 5 16-66m223 66-14-65" strokeWidth="2"/>
      <path fill="#fffefa" d="m146 303 51 13-6 25-51-13Zm245 13 51-13 6 25-51 13Z"/>
      <path d="m153 302 4-12 42 11-2 14m198 0-3-12 43-13 3 13" fill="#d9ebf0"/>
      <path d="M213 349q77 28 165-1" strokeWidth="1.6" strokeDasharray="4 4"/>
      <path d="M286 159h16v211h-16Z" fill="#fff" strokeWidth="1.7"/>
      <path fill="#bfdbe3" d="M245 119q49 17 98-1l-49 53Z"/>
      <path d="m245 118 9-14q41 9 80 0l9 14q-48 16-98 0Z" fill="#fff"/>
      <path d="m254 104 40 56-40 27-14-66Zm80 0-40 56 39 27 15-66Z" fill="#fefdf9"/>
      <path d="m243 128 10 60 37-25m49-24-8 43-27-18" stroke="#8fb6bd" strokeWidth="1.3"/>
      <path d="M318 206h43v41l-21 10-22-10Z" fill="#fffefa" strokeWidth="2"/>
      <path d="M319 213h41" strokeWidth="1.7"/>
      {[174,208,242,276,310,344].map(y => <circle key={y} cx="294" cy={y} r="3.6" fill="#f1f8fb" strokeWidth="1.8"/>)}
      <g className="heart-tag">
        <path d="M294 174q-4 27-46 41-12-7 46-41" strokeWidth="1.8"/>
        <g transform="translate(247 210) rotate(16)">
          <path d="m-23 12 13-12h20l13 12v47h-46Z" fill="#ff9369"/>
          <circle cy="9" r="3" fill="#fff" strokeWidth="1.7"/>
          <path d="M0 47c-32-21-9-33 0-20 9-13 32-1 0 20Z" fill="#fff8df" strokeWidth="2"/>
        </g>
      </g>
      {/* Folded clothes */}
      <path d="M57 397q-14 0-14 14t19 13h125l-1-28Z" fill="#78b4d5"/>
      <path d="M67 370q-14 3-7 28h135q18 0 17-16-1-13-17-13Z" fill="#ff9872"/>
      <path d="M76 343q-15 1-15 14 0 14 15 14l106-1q-7-12 0-25Z" fill="#fff9e7"/>
      <path d="M60 410h125m-93-26h104m-104-26h87" strokeWidth="1.8"/>
      <path d="M101 344v26m12-25v24m45 2 1 27m-14-25 1 23" strokeWidth="6" stroke="#235b51"/>
      <path d="m85 396 1 27m9-26 1 26" strokeWidth="2" stroke="#fefcf3"/>
      {/* Plant at the end of the rail */}
      <path d="M514 368q-7-53 37-114m-41 116-39-60m45 65 55-55"/>
      <path fill="#14966d" d="M523 321q-23-46 36-85 11 57-36 85Z"/>
      <path fill="#66c68c" d="M501 350q-52 4-65-54 60 1 65 54Z"/>
      <path fill="#2ca273" d="M525 361q6-52 62-60-13 56-62 60Z"/>
      <path d="m523 321 22-52m-44 81-43-36m67 47 41-39" strokeWidth="2"/>
      <path fill="#f48a60" d="m474 363 11 59q28 7 56 0l11-59Z"/>
      <path fill="#ffb181" d="M469 357h87v18h-87Z"/>
      <path d="m488 384 5 25m7-23 2 12" stroke="#ffd29c" strokeWidth="4"/>
      {/* Small ink accents */}
      <g className="glints" fill="#ffca57" strokeWidth="2">
        <use href="#glint" x="58" y="136"/><use href="#glint" x="545" y="105"/>
        <use href="#glint" transform="translate(569 79) scale(.54)"/>
        <use href="#glint" transform="translate(36 167) scale(.54)"/>
      </g>
      <path d="m59 68 20 10M83 43l9 17m455 118 17-16m-12 32 23-6" strokeWidth="4" stroke="#167b5d"/>
      <path d="M356 391q12 15 27 0m-18 11q15 11 29-4" stroke="#85bfa9" strokeWidth="2.8"/>
    </g>
  </svg>;
}

function WalkthroughNotes() {
  return <div className="walk-notes">
    <details>
      <summary><Icon name="mic"/>Gợi ý cho người thuyết trình<Icon name="down"/></summary>
      <ol>
        <li><strong>Phút 1 · Đưa ra tình huống</strong> “Sáng mai mình phỏng vấn. Tối nay tới trường, liệu có áo vừa để thử không?” Cho cả phòng thấy 5 bạn đang chờ cỡ M. Hẹn tặng 8 áo rồi hỏi vì sao chưa ai được giữ áo.</li>
        <li><strong>Phút 2 · Mở túi áo</strong> Bấm kiểm đếm. “Có đến 8 chiếc nhưng chỉ 3 chiếc đúng cỡ. Ba bạn đăng ký sớm nhất có thể đến trong ca này được giữ áo.”</li>
        <li><strong>Phút 3 · Mời giám khảo đổi cỡ</strong> Đưa một chiếc áo thật cho giám khảo. Mời họ chọn L và chú ý phiếu số 4. “Không thêm chiếc áo nào mà thêm một bạn có áo để thử.” Bấm xác nhận trao áo. Chỉ một lượt đã nhận áo.</li>
      </ol>
      <p>Đây là ví dụ minh họa. Khi báo cáo kết quả thực tế, hãy ghi riêng số lượt đã nhận, còn chờ và số người tự xác nhận đã mặc áo đi phỏng vấn.</p>
    </details>
    <details>
      <summary><Icon name="code"/>Gợi ý cho người phụ trách kỹ thuật<Icon name="down"/></summary>
      <p><strong>Diễn tập một máy</strong> Dùng màn hình này. Sau khi trang tải xong, các nút chỉ thay đổi dữ liệu minh họa trên máy. Tải lại để bắt đầu từ đầu.</p>
      <p><strong>Chạy thử nhiều máy</strong> Đăng nhập tài khoản tình nguyện viên trên máy riêng. Trong Bàn tủ áo, nạp kịch bản 3 phút. Chỉ chiếu bảng có nhãn “Dữ liệu minh họa”. Mở phiếu số 1 trên điện thoại, kiểm đếm túi ở bàn, đổi cỡ rồi tra mã mới để trao áo.</p>
      <p><strong>Kiểm tra trước khi thi</strong> Dùng địa chỉ web mà điện thoại truy cập được. Kiểm tra ca còn mở, thử quét QR và thử nhập lại mã đã trao. Bảng trình chiếu kiểm tra cập nhật mỗi 2 giây. Nếu mạng yếu, giữ sẵn tab dùng thử này.</p>
      <p><strong>Khi được hỏi về cách ghép</strong> Hệ thống lọc theo loại, cỡ và ca còn mở. Người đăng ký sớm hơn được ưu tiên. Khi đổi cỡ, thời điểm đăng ký được giữ nguyên. Mỗi áo chỉ được giữ cho một phiếu tại một thời điểm.</p>
    </details>
  </div>;
}

const milestones = ["Hẹn tặng", "Kiểm đếm", "Thử áo", "Trao áo", "Kết quả"];
const actions = ["Hẹn tặng 8 áo", "Xác nhận đã đếm đủ 8 áo", "Đổi M sang L", "Xác nhận đã trao áo", "Thử lại từ đầu"];
// Keep both outcomes in the same grid so the controls never shift on a size swap.
const scenes = [
  [0, null, "Người tặng", "5 bạn đang chờ áo cỡ M",
    "Cả 5 bạn đều có thể ghé trường chiều nay. Bạn có 3 áo cỡ M và 5 áo cỡ L để tặng. Liệu cả 5 bạn đều có áo?"],
  [1, null, "Tình nguyện viên", "Túi áo đã đến bàn",
    "Lời hẹn giúp dự tính còn thiếu 2 áo M. Chưa có áo nào được giữ cho đến khi bạn đếm đủ 3 áo M và 5 áo L."],
  [2, null, "Sinh viên · Phiếu 1", "3 bạn đã có áo để thử",
    "Ba chiếc M được giữ theo thứ tự đăng ký. Bạn thử chiếc đầu tiên. Nếu áo hơi chật, hãy chọn L và nhìn phiếu số 4."],
  [3, true, "Tình nguyện viên", "Bạn thứ 4 cũng có áo rồi!",
    "Bạn đầu tiên chuyển sang L. Chiếc M vừa trả được giữ cho bạn thứ 4. Giờ hãy xác nhận bạn đầu tiên đã nhận áo L."],
  [3, false, "Tình nguyện viên", "Bạn đầu tiên giữ cỡ M",
    "Ba chiếc M vẫn đang được giữ, hai bạn khác còn chờ. Bạn đầu tiên đã thử vừa và đưa mã để nhận áo M."],
  [4, true, "Kết quả", "Đã trao 1 áo trong 5 lượt đăng ký",
    "Một lần đổi cỡ giúp thêm một bạn có áo để thử. Vẫn còn 1 bạn chờ cỡ M dù trong kho còn 4 áo cỡ L."],
  [4, false, "Kết quả", "Đã trao 1 áo trong 5 lượt đăng ký",
    "Hai bạn vẫn chờ cỡ M dù trong kho còn 5 áo cỡ L. Quay lại bước thử áo để xem điều gì thay đổi khi bạn đầu tiên chọn L."],
];

export function Walkthrough({ brand }) {
  // Deliberately local. A participant can rewind and compare both outcomes.
  const [step, setStep] = useState(0);
  const [swapped, setSwapped] = useState(false);
  const moved = step >= 3 && swapped;
  const counted = step >= 2;
  const given = step === 4 ? 1 : 0;
  const matched = counted ? (moved ? 4 : 3) : 0;
  const waiting = 5 - matched;
  function advance(swap = true) {
    if (step === 2) setSwapped(swap);
    setStep((step + 1) % milestones.length);
  }
  return <>
    <div className="walk-head">{brand}<span className="sample">Dữ liệu minh họa</span>
      <a className="text-link" href="/"><Icon name="close" size={18}/>Thoát<span> dùng thử</span></a></div>
    <ol className="milestones" aria-label="Các bước dùng thử">
      {milestones.map((name, index) => <li key={name} className={index < step ? "past" : ""} aria-current={index === step ? "step" : undefined}>{name}</li>)}
    </ol>
    <section className="scene">
      <div className="scene-copy">
        <div className="scene-story" aria-live="polite" aria-atomic="true">
          {scenes.map(([index, swap, role, title, text]) =>
            <div key={index + "-" + swap} aria-hidden={index !== step || (swap !== null && swap !== swapped)}
              className={index < step ? "before" : "after"}>
              <p className="eyebrow">{role}</p>
              <h1>{title}</h1><p>{text}</p>
            </div>)}
        </div>
        <div className="scene-actions">
          <button type="button" onClick={() => advance()}><span key={step}>{actions[step]}</span><Icon name={given ? "reset" : "arrow"} size={18}/></button>
          {step === 2 && <button className="muted" onClick={() => advance(false)}>Giữ cỡ M</button>}
          {step === 4 && <button className="muted" onClick={() => setStep(2)}>Thử lựa chọn khác</button>}
        </div>
      </div>
      <div className="scene-board">
        <h2>Hàng chờ tại trường</h2>
        <ol className="students" aria-label="5 phiếu theo thứ tự đăng ký">
          {Array.from({ length: 5 }, (_, i) => {
            const status = i < given ? "received" : i < matched ? "held" : "waiting";
            const size = i === 0 && moved ? "L" : "M";
            return <li key={i} className={status + (i === 3 && moved ? " transferred" : "")}>
              <span>Phiếu {i + 1}</span>
              <div className="shirt"><Icon name="shirt" size={76}/><strong key={size}>{size}</strong></div>
              <small key={status}>{i < given ? "Đã nhận" : i < matched ? "Chờ thử" : "Chờ áo"}</small>
            </li>;
          })}
        </ol>
        <div className="demo-counts" aria-live="polite" aria-atomic="true">
          <div><strong key={waiting}>{waiting}</strong>Đang chờ</div>
          <div><strong key={matched - given}>{matched - given}</strong>Chờ thử</div>
          <div><strong key={given}>{given}</strong>Đã nhận</div>
        </div>
        <p key={counted ? (moved ? "exchanged" : "counted") : step}><Icon name="box" size={18}/>{counted ? "Còn trong kho · 0 áo M và " + (moved ? 4 : 5) + " áo L" :
          step ? "Đã hẹn tặng · 3 áo M và 5 áo L" : "Trong túi · 3 áo M và 5 áo L"}</p>
      </div>
    </section>
    <div className="walk-controls">
      <button className="muted" disabled={!step} onClick={() => setStep(step - 1)}><Icon name="back" size={18}/>Quay lại</button>
      <span>Bước {step + 1} / {milestones.length}</span>
      <button className="muted" disabled={!step} onClick={() => setStep(0)}><Icon name="reset" size={18}/>Làm lại</button>
    </div>
    <WalkthroughNotes/>
  </>;
}

export function Closet() {
  const [board, stale] = usePoll("/tu-ao/bang.json" + (state.board.demo ? "?demo=1" : ""), state.board, 2000);
  useEffect(() => {
    if (location.hash === "#lich") document.getElementById("lich")?.scrollIntoView({ behavior: "instant" });
  }, []);
  if (board.demo) return <>
    <div className="stage-heading">
      <img src="/static/brand/rewear-wordmark.png" alt="ReWear" width="156" height="30"/>
      <span>Dữ liệu minh họa</span>
    </div>
    <RefreshWarning stale={stale}/>
    <section className="stage-counts" aria-live="polite">
      <h1>Tủ áo phỏng vấn</h1>
      {board.registered ? <>
        <div className="stage-numbers">
          <div><strong key={board.totals.waiting}>{board.totals.waiting}</strong>Đang chờ</div>
          <div><strong key={board.totals.held}>{board.totals.held}</strong>Chờ thử</div>
          <div><strong key={board.totals.received}>{board.totals.received}</strong>Đã nhận</div>
        </div>
        <p>{board.handover}</p>
      </> : <p>Đang chờ nạp kịch bản tại bàn tủ áo.</p>}
    </section>
    {board.registered > 0 && <Board board={board}/>}
  </>;
  return <>
    <RefreshWarning stale={stale}/>
    <div className="board-top">
      <Title lead="Xem cỡ nào đang có người chờ. Áo được giữ sau khi câu lạc bộ kiểm đếm tại bàn.">Tủ áo phỏng vấn</Title>
      <div className="hero-actions"><a className="cta" href="/tu-ao/can/"><Icon name="shirt"/>Tôi cần áo</a>
        <a className="cta alt" href="/tu-ao/tang/"><Icon name="heart"/>Tôi muốn tặng áo</a></div>
    </div>
    <SavedLinks/>
    <Board board={board}/>
    <div className="columns"><section className="panel" id="lich"><h2>Ca nhận đồ sắp tới</h2>
        {board.shifts.length ? <ul>{board.shifts.map(shift => <li key={shift.id}><Icon name="calendar" size={18}/> {shift.label}</li>)}</ul> : <p>Câu lạc bộ chưa mở ca nào. <a href="/dung-thu/">Thử với dữ liệu minh họa</a></p>}
        <p className="hint"><Icon name="lock" size={16}/> Bảng công khai chỉ hiện số lượng, không hiện tên hay lịch hẹn riêng.</p></section>
      <Impact board={board}/></div>
  </>;
}

export function ClosetNeed() {
  const [size, setSize] = useState("");
  const [kind, setKind] = useState("shirt");
  const [chosen, setChosen] = useState(() => state.shifts.slice(0, 1).map(shift => shift.id));
  const name = state.kinds.find(([key]) => key === kind)[1];
  function toggle(id) {
    setChosen(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }

  if (!state.shifts.length) return <>
    <section className="no-shift">
      <div>
        <p className="eyebrow"><Icon name="calendar"/>Tủ áo phỏng vấn</p>
        <h1>Chưa có ca nhận áo</h1>
        <p className="description">Khi câu lạc bộ mở ca, bạn có thể chọn cỡ và giờ đến thử tại đây. Trong lúc chờ, hãy thử xem một chiếc áo đến tay người nhận thế nào.</p>
        <div className="hero-actions">
          <a className="cta" href="/dung-thu/"><Icon name="play"/>Dùng thử</a>
          <a className="cta alt" href="/tu-ao/#lich"><Icon name="calendar"/>Xem lịch nhận</a>
        </div>
      </div>
      <div className="art"><Art/></div>
    </section>
    <SavedLinks/>
  </>;

  return <>
    <Title lead="Chọn món, cỡ và ít nhất một ca mà bạn có thể đến trường.">Tôi cần áo</Title>
    <div className="columns form-layout">
      <section className="panel"><Form>
        <input type="hidden" name="request_id" value={state.requestId}/>
        <label>Tên của bạn <span className="label-note">(không hiện trên bảng công khai)</span>
          <input name="display_name" required maxLength="60" autoComplete="name"/></label>
        {state.emailEnabled && <label>Nhận email khi có áo và nhắc trước ca (tùy chọn)
          <input type="email" name="email" autoComplete="email" maxLength="254"/></label>}
        <label>Món cần<select name="kind" value={kind} onChange={event => setKind(event.target.value)}><Choices options={state.kinds}/></select></label>
        <GarmentSize label="Cỡ bạn thường mặc" onChange={setSize} maxLength={10}/>
        <fieldset className="checks choose-shift"><legend>Ca bạn có thể ghé</legend>
          {state.shifts.map(shift => <label key={shift.id} className="check">
            <input type="checkbox" name="shifts" value={shift.id} checked={chosen.includes(shift.id)} onChange={() => toggle(shift.id)}/> {shift.label}</label>)}</fieldset>
        {!chosen.length && <p className="validation" role="alert">Chọn ít nhất một ca để nhận áo.</p>}
        <button className="submit-wide" disabled={!chosen.length}>Đăng ký nhận áo<Icon name="arrow" size={18}/></button>
      </Form></section>
      <aside className="form-side">
        <div className="preview-ticket">
          <p className="eyebrow"><Icon name="shirt"/>Bạn đang chọn</p>
          <h2>{name}{size.trim() && " cỡ " + size.trim().toUpperCase()}</h2>
          {state.shifts.filter(shift => chosen.includes(shift.id)).map(shift => <p key={shift.id}><Icon name="calendar" size={18}/> {shift.label}</p>)}
          {!chosen.length && <p>Chưa chọn ca nhận.</p>}
        </div>
        <h2>Sau khi đăng ký</h2>
        <p>Lưu lại đường dẫn phiếu riêng. Khi có áo đúng cỡ, người chờ lâu nhất có thể đến trong ca sẽ được giữ áo trước.</p>
        <p>Chỉ đến khi phiếu có mã nhận. Nhớ kiểm tra hạn giữ áo và địa điểm ghi trên phiếu.</p>
        <a className="text-link" href="/tu-ao/">Xem bảng nhu cầu<Icon name="arrow" size={17}/></a>
      </aside>
    </div>
    <SavedLinks/>
  </>;
}

function normalizedSize(value) {
  return value.trim().toUpperCase().replace(/\s+/g, " ").replace(/(\d) ?CM\.?$/, "$1");
}

function SwapNotice({ ticket, size }) {
  const [board, stale] = usePoll("/tu-ao/bang.json" + (ticket.demo ? "?demo=1" : ""), null, 5000);
  const matching = board?.rows.filter(row => row.kind === ticket.kind);
  const available = matching?.find(row => row.size === size)?.available || 0;
  const waiting = matching?.find(row => row.size === ticket.size)?.waiting || 0;
  const message = stale ? "Chưa kiểm tra được cỡ mới." : !board ? "Đang kiểm tra cỡ mới…" :
    available ? "Hiện có " + available + " món cỡ " + size + " trong kho." : "Cỡ " + size + " hiện chưa có sẵn.";
  return <div className="swap-notice" aria-live="polite">
    <strong>{message}</strong>
    {waiting > 0 && <p>Áo cỡ {ticket.size} bạn trả có thể chuyển cho người tiếp theo đang chờ.</p>}
  </div>;
}

export function ClosetTicket() {
  const [, refreshPermission] = useState(0);
  const [swapSize, setSwapSize] = useState("");
  const previous = useRef(state.ticket.status);
  const base = "/tu-ao/phieu/" + state.ticket.ticket + "/";
  const isStaff = state.viewer && state.viewer.role === "organization";

  const [ticket, stale] = usePoll(base + "trang-thai.json", state.ticket, 2500, next => {
    const justHeld = next.status === "held" && previous.current !== "held";
    previous.current = next.status;
    if (justHeld && "Notification" in window && Notification.permission === "granted") {
      try { new Notification("ReWear: có áo đang giữ cho bạn", { body: next.item }); }
      catch { /* Some mobile browsers only support notifications via a service worker. */ }
    }
  });
  const openShifts = ticket.openShifts || state.openShifts || [];
  useEffect(() => {
    if (!isStaff && !ticket.demo) {
      saveLocalCloset("tickets", {
        ticket: ticket.ticket, item: ticket.item, status: ticket.status, label: ticket.label, until: ticket.until,
      });
    }
  }, [ticket.ticket, ticket.item, ticket.status, ticket.label, ticket.until, ticket.demo, isStaff]);

  const active = ticket.status === "waiting" || ticket.status === "held";
  const stage = { waiting: 0, held: 1, received: 2 }[ticket.status];
  const targetSize = normalizedSize(swapSize);
  const sameSize = targetSize === ticket.size;
  return <>{!ticket.demo && <a href="/tu-ao/"><Icon name="back" size={16}/> Tủ áo phỏng vấn</a>}<Title>Phiếu của tôi</Title>
    <RefreshWarning stale={stale}/>
    {ticket.demo && <p className="pledge-banner">Phiếu minh họa · Không dùng để nhận đồ thật</p>}
    <div className="columns ticket-layout"><section className="panel ticket" aria-live="polite">
      {stage !== undefined && <ol className="steps" aria-label="Tiến trình">{["Chờ áo", "Chờ thử", "Đã nhận"].map((text, index) =>
        <li key={text} className={index < stage ? "done" : index === stage ? "now" : ""} aria-current={index === stage ? "step" : undefined}>{text}</li>)}</ol>}
      <div className="ticket-title"><h2>{ticket.item}</h2><p className={"status " + ticket.status}>{ticket.label}</p></div>
      {ticket.status === "waiting" && <>
        <div className="queue-place"><strong>{ticket.position}</strong>Vị trí của bạn trong hàng chờ cỡ {ticket.size}</div>
        {ticket.hasOpenShift === false ? <p className="notice" role="alert">Các ca bạn chọn đã kết thúc. Chọn ca mới để tiếp tục chờ.</p> :
          <p>Chưa cần đến trường. Khi có áo, mã nhận và địa điểm sẽ hiện trên phiếu này.</p>}
      </>}
      {ticket.status === "held" && <><p><Icon name="pin" size={18}/> {ticket.location}</p>
        <p><Icon name="clock" size={18}/> Nhận áo từ <strong>{ticket.starts}</strong> đến <strong>{ticket.until}</strong></p>
        <div className="coupon">
          {ticket.codeQr && <div className="qr ticket-qr" dangerouslySetInnerHTML={{ __html: ticket.codeQr }}/>}
          <div><small>Mã nhận áo</small><output>{ticket.code}</output>
            <p className="hint">Đưa mã này cho tình nguyện viên tại bàn khi nhận áo.</p></div>
        </div>
      </>}
      {ticket.status === "received" && <p>Bạn đã nhận áo. Chúc bạn phỏng vấn thật tốt!</p>}
      {ticket.status === "cancelled" && <p>Phiếu đã hủy.</p>}
      {active && <p className="hint"><Icon name="lock" size={16}/> Lưu đường dẫn để mở lại phiếu. Chỉ bạn nên giữ đường dẫn này.</p>}
      {"Notification" in window && Notification.permission === "default" && ticket.status === "waiting" &&
        <button type="button" className="muted notify" onClick={() => Notification.requestPermission().then(() => refreshPermission(count => count + 1))}><Icon name="bell" size={18}/>Báo khi có áo lúc mở trang</button>}
    </section>
    <div className="ticket-tools">
    {ticket.status === "waiting" && ticket.hasOpenShift === false && <section className="panel">
      <h2>Chọn lại ca nhận đồ</h2>
      {openShifts.length ? <Form action={base + "chon-ca/"}>
        <fieldset className="checks"><legend>Ca còn mở</legend>
          {openShifts.map((shift, index) => <label key={shift.id} className="check">
            <input type="checkbox" name="shifts" value={shift.id} defaultChecked={index === 0}/> {shift.label}</label>)}</fieldset>
        <button>Cập nhật ca</button></Form> : <p>Hiện chưa có ca nào mở. Quay lại sau nhé.</p>}
    </section>}
    {active && <><section className="panel"><h2><Icon name="swap"/> Đổi cỡ</h2>
      <p>{ticket.status === "held" ? "Nếu chưa giữ được cỡ mới, bạn vẫn giữ áo, mã và ca hiện tại cho đến khi hết hạn." : "Bạn có thể sửa cỡ mà vẫn giữ thời điểm đăng ký ban đầu."}</p>
      <Form action={base + "doi-co/"}><input type="hidden" name="kind" value={ticket.kind}/>
        {ticket.status === "held" && <input type="hidden" name="current_code" value={ticket.code}/>}
        <label>Cỡ mới<input name="size" value={swapSize} onChange={e => setSwapSize(e.target.value)} required maxLength="10"/></label>
        <SizePills current={swapSize} onPick={setSwapSize}/>
        {sameSize && <p className="hint">Phiếu của bạn đang ở cỡ này.</p>}
        {targetSize && !sameSize && ticket.status === "held" && <>
          <SwapNotice ticket={ticket} size={targetSize}/>
          <label className="check" key={ticket.code + ":" + targetSize}>
            <input type="checkbox" name="wait" value="yes"/>
            Nếu hết cỡ {targetSize}, tôi đồng ý trả áo cỡ {ticket.size} và chờ cỡ mới.
          </label>
        </>}
        <button disabled={!targetSize || sameSize}>Đổi cỡ</button></Form></section>
      <details className="cancel-ticket"><summary>Không cần áo nữa? Hủy phiếu</summary>
        <p>Hủy phiếu sẽ xóa lượt chờ và trả lại áo nếu đang giữ. Thao tác này không thể hoàn tác.</p>
        <Form action={base + "huy/"}><button className="muted">Xác nhận hủy phiếu</button></Form></details></>}
    {ticket.status === "received" && !ticket.fitAnswered && <section className="panel"><h2>Áo có vừa với bạn không?</h2>
      <Form action={base + "phan-hoi/"}><button name="fits" value="yes">Áo vừa</button> <button name="fits" value="no">Áo chưa vừa</button></Form></section>}
    {ticket.status === "received" && !ticket.answered && <section className="panel"><h2>Bạn đã mặc chiếc áo đó đi phỏng vấn chưa?</h2>
      <p className="hint">Không bắt buộc. Câu trả lời chỉ được tính gộp.</p>
      <Form action={base + "phan-hoi/"}>{state.followUps.map(([value, text]) =>
        <button key={value} name="answer" value={value} className="muted">{text}</button>)}</Form></section>}
    </div></div>
  </>;
}

function blankLine() {
  return { kind: "shirt", size: "", qty: "1" };
}

function Rows({ kinds, initial = [], rows: supplied, onChange, allowZero = false }) {
  const [draft, setDraft] = useState(() => initial.length ? initial : [blankLine()]);
  const rows = supplied ?? draft;
  const setRows = onChange ?? setDraft;
  const set = (index, key, value) => setRows(rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  return <div className="rows">{rows.map((row, index) => <div className="row" key={index}>
    <label>Loại đồ<select name="kind" value={row.kind} aria-label={"Loại dòng " + (index + 1)} onChange={event => set(index, "kind", event.target.value)}><Choices options={kinds}/></select></label>
    <label>Cỡ<input name="size" value={row.size} aria-label={"Cỡ dòng " + (index + 1)} placeholder="M, L, 40…" maxLength="10" required autoCapitalize="characters" onChange={event => set(index, "size", event.target.value)}/></label>
    <label>Số lượng<input name="qty" type="number" min={allowZero ? "0" : "1"} max="999" value={row.qty} aria-label={"Số lượng dòng " + (index + 1)} required onChange={event => set(index, "qty", event.target.value)}/></label>
    {rows.length > 1 && <button type="button" className="muted" aria-label={"Bỏ dòng " + (index + 1)} onClick={() => setRows(rows.filter((_, i) => i !== index))}>Bỏ</button>}
  </div>)}
    <button type="button" className="muted add-line" onClick={() => setRows([...rows, blankLine()])}><span aria-hidden="true">+</span> Thêm dòng</button></div>;
}

function PackingList({ board, rows, setRows }) {
  const short = board.rows.filter(row => row.missing > 0).sort((a, b) => b.netMissing - a.netMissing);
  function addOne({ kind, size }) {
    const line = { kind, size, qty: "1" };
    const empty = rows.findIndex(row => !row.size.trim() && row.kind === "shirt" && row.qty === "1");
    setRows(empty === -1 ? [...rows, line] : rows.map((row, index) => index === empty ? line : row));
  }
  return <section id="goi-y" className="form-side">
    <h2>Cỡ nào đang cần?</h2>
    {short.length ? <ul className="packing-list">{short.map(item => {
      const packed = rows.some(row => row.kind === item.kind && normalizedSize(row.size) === item.size);
      return <li key={item.kind + item.size}>
        <strong>{item.label}</strong>
        <p>{item.waiting} lượt đang chờ{item.pledged > 0 && " · Đã hẹn mang " + item.pledged + " món"}</p>
        <p>{item.netMissing ? "Cần thêm " + item.netMissing + " món" + (item.pledged ? " nếu nhận đủ số đã hẹn." : ".") : "Dự kiến đủ nếu nhận đủ số đã hẹn."}</p>
        {item.netMissing > 0 && <button className="muted" type="button" disabled={packed} onClick={() => addOne(item)}>
          {packed ? <><Icon name="check" size={16}/>Đã có trong túi</> : "Thêm 1 " + item.label[0].toLowerCase() + item.label.slice(1) + " vào túi"}
        </button>}
      </li>;
    })}</ul> : <p>Hiện chưa thiếu cỡ nào. Bạn vẫn có thể tặng trước để câu lạc bộ có sẵn áo cho đợt sau.</p>}
  </section>;
}

export function ClosetGive() {
  const [rows, setRows] = useState(() => [blankLine()]);
  return <>
    <Title lead="Nhập số lượng theo từng loại và cỡ. Dùng mã QR để gửi túi tại bàn và xem bao nhiêu áo đã được trao.">Tôi muốn tặng áo</Title>
    <div className="columns form-layout give-layout">
      <PackingList board={state.board} rows={rows} setRows={setRows}/>
      <section className="panel"><h2><Icon name="box"/> Túi của bạn</h2><Form>
        <input type="hidden" name="request_id" value={state.requestId}/>
        <Rows kinds={state.kinds} rows={rows} onChange={setRows}/>
        <label>Tên người tặng <span className="label-note">(không bắt buộc)</span><input name="donor_name" autoComplete="name" maxLength="60"/></label>
        <fieldset className="checks watch-sizes"><legend>Theo dõi cỡ áo <span className="label-note">(tùy chọn)</span></legend>
          <p className="hint">Mở lại trang túi để xem cỡ đã chọn có thiếu không.</p>
          <div>{state.board.rows.map(row => <label key={row.kind + row.size} className="check">
            <input type="checkbox" name="watch" value={row.kind + ":" + row.size}/> {row.label}</label>)}</div>
        </fieldset>
        <button className="submit-wide"><Icon name="qr"/>Tạo mã QR cho túi</button>
      </Form></section>
      <aside className="form-side">
        <h2><Icon name="pin"/> Địa điểm và ca nhận</h2>
        {state.board.shifts.length ? state.board.shifts.map(shift => <p key={shift.id}>{shift.label}</p>) :
          <p>Chưa có ca nhận đồ. Bạn có thể tạo mã trước và <a href="/tu-ao/#lich">xem lại lịch</a> trước khi đi.</p>}
        <a className="text-link" href="/dung-thu/"><Icon name="play"/>Thử tặng áo bằng dữ liệu mẫu</a>
      </aside>
    </div>
    <SavedLinks/>
  </>;
}

export function ClosetBag() {
  const [bag, stale] = usePoll("/tu-ao/tui/" + state.bag.token + "/trang-thai.json", state.bag, 2500);
  const alerts = bag.watches.filter(watch => watch.missing > 0);
  const isStaff = state.viewer && state.viewer.role === "organization";

  useEffect(() => {
    if (!isStaff && !bag.demo) {
      saveLocalCloset("bags", {
        token: bag.token, received: bag.received, declared: bag.declared, counted: bag.counted,
      });
    }
  }, [bag.token, bag.received, bag.declared, bag.counted, bag.demo, isStaff]);

  return <><a href="/tu-ao/tang/"><Icon name="back" size={16}/> Tôi có áo</a><Title>Túi của tôi</Title>
    <RefreshWarning stale={stale}/>
    {bag.demo && <p className="pledge-banner">Túi minh họa · Tách riêng khỏi kho thật</p>}
    {isStaff && <section className="panel highlight">
      <h2>Chế độ tình nguyện viên</h2>
      {!bag.received
        ? <a className="cta" href={"/ban-tu-ao/?bag=" + bag.token}>Kiểm đếm &amp; tiếp nhận túi này tại bàn →</a>
        : <a className="cta" href="/ban-tu-ao/">Quay về Bàn tủ áo →</a>}
    </section>}
    {alerts.map(watch => <p key={watch.id} className="notice" role="alert">{watch.label} đang thiếu {watch.missing} áo. Bạn có thể mang thêm.</p>)}
    <div className="columns"><section className="panel"><h2>Mã QR dán lên túi</h2>
      <div className="qr" dangerouslySetInnerHTML={{ __html: state.qr.svg }}/>
      <p className="hint">{state.qr.link}</p><button type="button" className="muted" onClick={() => window.print()}><Icon name="qr" size={18}/>In nhãn</button></section>
      <section className="panel" aria-live="polite"><h2>{bag.received ? "Đã tiếp nhận " + bag.counted + " món, đã trao " + bag.given + " món" : "Chờ tình nguyện viên kiểm đếm"}</h2>
        <ul>{bag.lines.map(line => <li key={line.label}>{line.label}: khai {line.declared}{bag.received ? ", nhận " + line.received : ""}</li>)}</ul>
        {bag.received && <div className="stats"><div><strong>{bag.counted}</strong> đã tiếp nhận</div><div><strong>{bag.given}</strong> đã trao</div><div><strong>{bag.held}</strong> đang giữ chờ thử</div></div>}
        <p className="hint">Trang này không hiện tên hay lịch hẹn của người nhận.</p></section></div>
    <section className="panel"><h2>Theo dõi cỡ đang thiếu</h2>
      {bag.watches.length > 0 && <ul>{bag.watches.map(watch => <li key={watch.id}>{watch.label} · {watch.missing ? "đang thiếu " + watch.missing : "chưa thiếu"}
        {" "}<Form action={"/tu-ao/tui/" + bag.token + "/theo-doi/" + watch.id + "/bo/"} className="inline"><button className="muted">Bỏ</button></Form></li>)}</ul>}
      <Form action={"/tu-ao/tui/" + bag.token + "/theo-doi/"}>
        <label>Loại<select name="kind"><Choices options={state.kinds}/></select></label>
        <label>Cỡ<input name="size" required maxLength="10"/></label><button>Bật theo dõi</button></Form>
      <p className="hint">Cảnh báo hiện trên trang này khi bạn mở lại. ReWear chưa gửi tin nhắn hay email.</p></section></>;
}

export function ClosetDesk() {
  const [live, stale] = usePoll("/ban-tu-ao/trang-thai.json", {
    board: state.board,
    holds: state.holds,
    waiting: state.waiting,
    waitingCount: state.waitingCount,
    pending: state.pending,
    shifts: state.shifts,
    demo: state.demo,
  }, 2500);
  const initialBag = new URLSearchParams(location.search).get("bag") || state.selectedBag || "";
  const [bag, setBag] = useState(() => (live.pending.some(item => item.token === initialBag) ? initialBag : ""));
  const [deskSwapSize, setDeskSwapSize] = useState("");
  const chosen = live.pending.find(item => item.token === bag);
  const lines = chosen ? chosen.lines.map(line => ({ kind: line.kind, size: line.size, qty: String(line.declared) })) : [];

  const bagGone = Boolean(bag && !chosen);
  const found = state.found && live.holds.find(hold => hold.code === state.found.code);
  return <><Title lead={"Kho thật · " + live.board.summary}>Bàn tủ áo</Title>
    <RefreshWarning stale={stale}/>
    <div className="columns"><section className="panel"><h2>Trao áo bằng mã</h2>
      <form method="get"><label>Mã trên phiếu<input name="code" maxLength="10" autoCapitalize="characters" autoComplete="off" defaultValue={state.found ? state.found.code : ""}/></label>
        <button>Tra mã</button></form>
      {state.found && !found && <p role="alert" className="notice">Mã không còn hiệu lực. Vui lòng tra lại phiếu.</p>}
      {found && <div className="result"><h3>{found.demo && "Demo · "}{found.item}</h3><p>{state.found.name} · giữ đến {state.found.until}</p>
        <Form action="/ban-tu-ao/trao/"><input type="hidden" name="code" value={state.found.code}/><button>Nhận áo</button></Form>
        <Form action="/ban-tu-ao/doi-co/"><input type="hidden" name="code" value={state.found.code}/><input type="hidden" name="kind" value={state.found.kind}/>
          <label>Đổi sang cỡ<input name="size" value={deskSwapSize} onChange={e => setDeskSwapSize(e.target.value)} required maxLength="10"/></label>
          <SizePills current={deskSwapSize} onPick={setDeskSwapSize}/>
          <p className="hint">Tại bàn chỉ đổi khi giữ được cỡ mới. Nếu muốn trả áo để chờ, người nhận chọn trên phiếu riêng.</p>
          <button className="muted">Đổi cỡ</button></Form></div>}
    </section><section className="panel"><h2>Nhận túi đã kiểm đếm</h2>
      <Form action="/ban-tu-ao/nhan-tui/">
        <input type="hidden" name="request_id" value={state.intakeId}/>
        <label>Túi<select name="bag" value={bag} onChange={event => setBag(event.target.value)}>
          <option value="">Túi mới tại bàn</option>
          {bagGone && <option value={bag} disabled>Túi không còn chờ kiểm đếm</option>}
          {live.pending.map(item => <option key={item.token} value={item.token}>{item.donor} · {item.lines.reduce((sum, line) => sum + line.declared, 0)} món khai</option>)}</select></label>
        {bagGone ? <p role="alert" className="notice">Túi đã được xử lý hoặc xóa. Hãy chọn túi khác.</p> : <>
          <Rows key={bag} kinds={state.kinds} initial={lines} allowZero/>
          <button>Xác nhận số lượng nhận</button>
        </>}</Form></section></div>
    <div className="columns"><section className="panel"><h2>Đang giữ ({live.holds.length})</h2>
      {live.holds.length ? <ul>{live.holds.map(hold => <li key={hold.code}>{hold.demo && "Demo · "}<a href={"?code=" + hold.code}>{hold.code}</a> · {hold.name} · {hold.item} · đến {hold.until}</li>)}</ul> : <p>Chưa có áo nào đang giữ.</p>}</section>
      <section className="panel"><h2>Đang chờ áo ({live.waitingCount})</h2>
        {live.waitingCount > live.waiting.length && <p className="hint">Hiển thị {live.waiting.length} phiếu chờ lâu nhất.</p>}
        {live.waiting.length ? <ol>{live.waiting.map((item, index) => <li key={index}>{item.demo && "Demo · "}{item.name} · {item.item} · từ {item.since}</li>)}</ol> : <p>Không có ai đang chờ.</p>}</section></div>
    <section className="panel"><h2>Ca nhận đồ</h2>
      {live.shifts.length ? <ul>{live.shifts.map(shift => <li key={shift.id}>{shift.label}{shift.active ? " · đang mở" : ""}
        {" "}<Form action={"/ban-tu-ao/ca/" + shift.id + "/dong/"} className="inline"><button className="muted">Đóng ca</button></Form></li>)}</ul> : <p>Chưa có ca nào.</p>}
      <Form action="/ban-tu-ao/ca/"><div className="row2">
        <label>Bắt đầu<input name="starts_at" type="datetime-local" required/></label>
        <label>Kết thúc<input name="ends_at" type="datetime-local" required/></label></div>
        <label>Địa điểm<input name="location" required maxLength="120"/></label>
        <label>Ghi chú<input name="note" maxLength="200"/></label><button>Mở ca</button></Form></section>
    {live.demo && live.demo.enabled && <details className="panel demo-panel" open={live.demo.active}>
      <summary><h2>Điều khiển Demo sân khấu 3 phút</h2></summary>
      <p className="hint">Tạo nhanh 5 sinh viên chờ áo cỡ M và 1 túi 3 M + 5 L (chỉ chạm các dòng gắn cờ demo).</p>
      <div className="actions">
        <Form action="/ban-tu-ao/demo/nap/" className="inline"><button>Nạp kịch bản Demo 3 phút</button></Form>{" "}
        <Form action="/ban-tu-ao/demo/xoa/" className="inline"><button className="muted">Xóa dữ liệu Demo</button></Form>
      </div>
      {live.demo.active && <div className="demo-qrs">
        {live.demo.judge && <div className="demo-qr-card">
          <strong>{live.demo.judge.label}</strong>
          <small>{live.demo.judge.status}{live.demo.judge.code ? <> · Mã: <code>{live.demo.judge.code}</code></> : ""}</small>
          <div className="qr" dangerouslySetInnerHTML={{ __html: live.demo.judge.qr }}/>
          <a href={live.demo.judge.url}>Mở phiếu giám khảo</a>
        </div>}
        {live.demo.bag && <div className="demo-qr-card">
          <strong>{live.demo.bag.label}</strong>
          <small>{live.demo.bag.received ? "Đã kiểm đếm" : "Chưa kiểm đếm"}</small>
          <div className="qr" dangerouslySetInnerHTML={{ __html: live.demo.bag.qr }}/>
          <a href={live.demo.bag.url}>Mở trang túi QR</a>
          {!live.demo.bag.received && <a href={"/ban-tu-ao/?bag=" + live.demo.bag.token}>Chọn túi để kiểm đếm</a>}
        </div>}
        {live.demo.board && <div className="demo-qr-card">
          <strong>{live.demo.board.label}</strong>
          <small>Cập nhật mỗi 2 giây</small>
          <div className="qr" dangerouslySetInnerHTML={{ __html: live.demo.board.qr }}/>
          <a href={live.demo.board.url}>Mở bảng trực tiếp</a>
        </div>}
      </div>}
    </details>}
  </>;
}
