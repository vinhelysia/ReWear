import React, { useEffect, useRef, useState } from "react";
import { Choices, Form, Icon, Title, state } from "./shared.jsx";

function usePoll(url, initial, ms = 5000, onData) {
  const [data, setData] = useState(initial);
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
        if (!response.ok || stopped) return;
        const next = await response.json();
        setData(next);
        if (onData) onData(next);
      } catch { /* offline: keep the last numbers */ }
    };
    const id = setInterval(tick, ms);
    return () => { stopped = true; clearInterval(id); };
  }, [url, ms]);
  return data;
}

function Board({ board }) {
  return <section className="panel" aria-live="polite"><h2>Bảng nhu cầu theo cỡ</h2>
    <p className="summary">{board.summary}</p>
    <div className="cells">{board.rows.map(row => {
      const total = row.waiting + row.held + row.received;
      const done = total ? (row.held + row.received) / total : 0;
      return <div key={row.kind + row.size} className={"cell " + (row.missing ? "short" : total ? "ok" : "idle")}>
        <div className="cell-head"><Icon name="shirt" size={18}/><strong>{row.label}</strong></div>
        <span>{row.missing ? "Còn thiếu " + row.missing + " áo" : total ? "Đã đủ" : "Chưa có người cần"}</span>
        <div className="meter" role="img" aria-label={Math.round(done * 100) + "% người chờ đã có áo"}><i style={{ "--p": done }}/></div>
        <small>{row.waiting} chờ · {row.held} đang giữ · {row.received} đã nhận · {row.available} có sẵn</small>
      </div>;
    })}</div></section>;
}

function Impact({ board }) {
  const follow = board.followUp;
  return <section className="panel"><h2>Kết quả đến lúc này</h2>
    {board.fit ? <p className="big">{board.fit}</p> : <p>Chưa có bạn nào đăng ký.</p>}
    <p>{board.given} món đã được trao.{follow.answered ? " " + follow.worn + " trong " + follow.answered + " bạn đã trả lời là đã mặc đi phỏng vấn." : ""}</p></section>;
}

function Art() {
  return <svg viewBox="0 0 320 260" role="presentation" aria-hidden="true" focusable="false">
    <circle cx="170" cy="130" r="112" fill="#fff" opacity=".1"/>
    <circle cx="262" cy="52" r="34" fill="#ffd9cc"/>
    <circle cx="56" cy="206" r="46" fill="#168059" opacity=".55"/>
    <g transform="translate(76 38) scale(7)"><path fill="#fff" stroke="#0d4331" strokeWidth=".35" strokeLinejoin="round"
      d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>
      <path d="M9 7v2M9 12v2M9 17v2" stroke="#dcebdc" strokeWidth=".6" strokeLinecap="round"/></g>
    <g transform="translate(208 156) rotate(10)"><rect width="76" height="46" rx="10" fill="#e2603f"/><circle cx="13" cy="23" r="5" fill="#fff"/>
      <path d="M30 16h32M30 30h20" stroke="#fff" strokeWidth="4" strokeLinecap="round"/></g>
    <path d="M40 60l6 12m0-12-6 12M290 120l5 10m0-10-5 10" stroke="#ffd9cc" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
}

const STEPS = [["Đăng ký cỡ và ca ghé", "Chọn món, cỡ và những ca bạn có thể đến.", "users"],
  ["Áo được giữ theo thứ tự chờ", "Người chờ lâu nhất được giữ áo đến hết ca.", "clock"],
  ["Đến nhận bằng mã", "Thử áo, nhận hoặc đổi cỡ ngay tại bàn.", "qr"]];

export function Closet() {
  const board = usePoll("/tu-ao/bang.json", state.board);
  return <>
    <section className="intro hero"><div><h1>Tủ áo phỏng vấn</h1>
      <p>Trước khi xếp đồ vào túi, bạn biết chiếc áo nào đang có người chờ. Trước khi rời nhà, bạn biết có một chiếc đúng cỡ đang được giữ cho mình.</p>
      <p><a className="cta" href="/tu-ao/can/"><Icon name="shirt"/>Tôi cần áo</a> <a className="cta alt" href="/tu-ao/tang/"><Icon name="heart"/>Tôi có áo để tặng</a></p>
      <div className="total"><strong>{board.totals.missing}</strong> áo còn thiếu</div></div>
      <div className="art"><Art/></div></section>
    <ol className="steps-intro">{STEPS.map(([title, text, icon], index) => <li key={title}>
      <span className="num"><Icon name={icon}/></span><div><strong>{index + 1}. {title}</strong><span>{text}</span></div></li>)}</ol>
    <Board board={board}/>
    <div className="columns"><Impact board={board}/>
      <section className="panel"><h2>Ca nhận đồ sắp tới</h2>
        {board.shifts.length ? <ul>{board.shifts.map(shift => <li key={shift.id}><Icon name="calendar" size={18}/> {shift.label}</li>)}</ul> : <p>Câu lạc bộ chưa mở ca nào.</p>}
        <p className="hint"><Icon name="lock" size={16}/> Tên và lịch hẹn của bạn chỉ tình nguyện viên nhìn thấy. Bảng này chỉ hiện số lượng.</p></section></div>
  </>;
}

export function ClosetNeed() {
  return <><Title lead="Chọn món cần, cỡ và các ca bạn có thể ghé. Áo sẽ được giữ cho bạn theo thứ tự đăng ký.">Tôi cần áo</Title>
    <section className="panel narrow">{state.shifts.length ? <Form>
      <input type="hidden" name="request_id" value={state.requestId}/>
      <label>Tên của bạn (chỉ tình nguyện viên thấy)<input name="display_name" required maxLength="60" autoComplete="name"/></label>
      {state.emailEnabled && <label>Nhận email khi có áo và nhắc trước ca (tùy chọn)<input type="email" name="email" autoComplete="email"/></label>}
      <label>Món cần<select name="kind" defaultValue="shirt"><Choices options={state.kinds}/></select></label>
      <label>Cỡ (ví dụ M, L hoặc 40)<input name="size" required maxLength="10"/></label>
      <fieldset className="checks"><legend>Ca bạn có thể ghé</legend>
        {state.shifts.map(shift => <label key={shift.id} className="check"><input type="checkbox" name="shifts" value={shift.id}/> {shift.label}</label>)}</fieldset>
      <button>Đăng ký và giữ chỗ</button></Form> : <p>Câu lạc bộ chưa mở ca nhận đồ. Hãy quay lại sau.</p>}</section></>;
}

export function ClosetTicket() {
  const [ticket, setTicket] = useState(state.ticket);
  const previous = useRef(state.ticket.status);
  const base = "/tu-ao/phieu/" + ticket.ticket + "/";
  usePoll(base + "trang-thai.json", state.ticket, 6000, next => {
    if (next.status === "held" && previous.current !== "held" && "Notification" in window && Notification.permission === "granted")
      new Notification("ReWear: có áo đang giữ cho bạn", { body: next.item });
    previous.current = next.status;
    setTicket(next);
  });
  const active = ticket.status === "waiting" || ticket.status === "held";
  const stage = { waiting: 0, held: 1, received: 2 }[ticket.status];
  return <><a href="/tu-ao/"><Icon name="back" size={16}/> Tủ áo phỏng vấn</a><Title>Phiếu của tôi</Title>
    <section className="panel ticket" aria-live="polite">
      {stage !== undefined && <ol className="steps" aria-label="Tiến trình">{[["Chờ áo"], ["Chờ thử"], ["Đã nhận"]].map(([text], index) =>
        <li key={text} className={index < stage ? "done" : index === stage ? "now" : ""} aria-current={index === stage ? "step" : undefined}>{text}</li>)}</ol>}
      <p className={"status " + ticket.status}>{ticket.label}</p>
      <h2>{ticket.item}</h2>
      {ticket.status === "waiting" && <p>Bạn đang ở vị trí <strong>{ticket.position}</strong> trong hàng chờ cỡ này. Giữ trang này mở hoặc lưu đường dẫn để quay lại.</p>}
      {ticket.status === "held" && <><p><Icon name="pin" size={18}/> Nhận áo từ <strong>{ticket.starts}</strong> đến <strong>{ticket.until}</strong> tại {ticket.location}. Đưa mã này cho tình nguyện viên:</p>
        <div className="coupon"><small>Mã nhận áo</small><output>{ticket.code}</output></div></>}
      {ticket.status === "received" && <p>Bạn đã nhận áo. Chúc bạn phỏng vấn thật tốt!</p>}
      {ticket.status === "cancelled" && <p>Phiếu đã hủy.</p>}
      {"Notification" in window && Notification.permission === "default" && active &&
        <button type="button" className="muted" onClick={() => Notification.requestPermission().then(() => setTicket({ ...ticket }))}><Icon name="bell" size={18}/>Báo cho tôi khi có áo</button>}
    </section>
    {active && <div className="columns"><section className="panel"><h2>Đổi cỡ</h2>
      <p className="hint">Thử không vừa? Đổi cỡ, bạn vẫn giữ thứ tự chờ và áo vừa thử được dành cho bạn tiếp theo.</p>
      <Form action={base + "doi-co/"}><input type="hidden" name="kind" value={ticket.kind}/>
        <label>Cỡ mới<input name="size" required maxLength="10"/></label><button>Đổi cỡ</button></Form></section>
      <section className="panel"><h2>Không cần nữa?</h2>
        <Form action={base + "huy/"}><button className="muted">Hủy phiếu</button></Form></section></div>}
    {ticket.status === "received" && !ticket.fitAnswered && <section className="panel"><h2>Áo có vừa với bạn không?</h2>
      <Form action={base + "phan-hoi/"}><button name="fits" value="yes">Áo vừa</button> <button name="fits" value="no">Áo chưa vừa</button></Form></section>}
    {ticket.status === "received" && !ticket.answered && <section className="panel"><h2>Bạn đã mặc chiếc áo đó đi phỏng vấn chưa?</h2>
      <p className="hint">Không bắt buộc. Câu trả lời chỉ được tính gộp.</p>
      <Form action={base + "phan-hoi/"}>{state.followUps.map(([value, text]) =>
        <button key={value} name="answer" value={value} className="muted">{text}</button>)}</Form></section>}
  </>;
}

function Rows({ kinds, initial, quantity = "1" }) {
  const blank = { kind: "shirt", size: "", qty: quantity };
  const [rows, setRows] = useState(initial.length ? initial : [blank]);
  useEffect(() => setRows(initial.length ? initial : [blank]), [JSON.stringify(initial)]);
  const set = (index, key, value) => setRows(rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  return <div className="rows">{rows.map((row, index) => <div className="row" key={index}>
    <select name="kind" value={row.kind} aria-label={"Loại dòng " + (index + 1)} onChange={event => set(index, "kind", event.target.value)}><Choices options={kinds}/></select>
    <input name="size" value={row.size} aria-label={"Cỡ dòng " + (index + 1)} placeholder="Cỡ" maxLength="10" required onChange={event => set(index, "size", event.target.value)}/>
    <input name="qty" type="number" min="0" max="999" value={row.qty} aria-label={"Số lượng dòng " + (index + 1)} required onChange={event => set(index, "qty", event.target.value)}/>
    {rows.length > 1 && <button type="button" className="muted" aria-label={"Bỏ dòng " + (index + 1)} onClick={() => setRows(rows.filter((_, i) => i !== index))}>Bỏ</button>}
  </div>)}
    <button type="button" className="muted" onClick={() => setRows([...rows, blank])}>Thêm dòng</button></div>;
}

export function ClosetGive() {
  const short = state.board.rows.filter(row => row.missing > 0);
  return <><Title lead="Xem cỡ nào đang có người chờ, rồi mang đúng món đến. Bạn sẽ nhận mã QR dán lên túi để theo dõi.">Tôi có áo để tặng</Title>
    <div className="columns"><section className="panel"><h2>Đang thiếu</h2>
      {short.length ? <ul>{short.map(row => <li key={row.kind + row.size}><strong>{row.label}</strong>: {row.missing} áo</li>)}</ul> : <p>Hiện chưa có cỡ nào thiếu. Bạn vẫn có thể gửi trước.</p>}</section>
      <section className="panel"><h2>Túi của bạn</h2><Form>
        <label>Tên (không bắt buộc, chỉ tình nguyện viên thấy)<input name="donor_name" maxLength="60"/></label>
        <Rows kinds={state.kinds} initial={[]}/>
        <fieldset className="checks"><legend>Báo tôi khi cỡ này đang thiếu</legend>
          {state.board.rows.map(row => <label key={row.kind + row.size} className="check">
            <input type="checkbox" name="watch" value={row.kind + ":" + row.size}/> {row.label}</label>)}</fieldset>
        <button>Tạo mã QR cho túi</button></Form></section></div></>;
}

export function ClosetBag() {
  const bag = usePoll("/tu-ao/tui/" + state.bag.token + "/trang-thai.json", state.bag);
  const board = state.board;
  const alerts = bag.watches.filter(watch => watch.missing > 0);
  return <><a href="/tu-ao/tang/"><Icon name="back" size={16}/> Tôi có áo</a><Title>Túi của tôi</Title>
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
  const board = usePoll("/tu-ao/bang.json", state.board);
  const [bag, setBag] = useState("");
  const chosen = state.pending.find(item => item.token === bag);
  const lines = chosen ? chosen.lines.map(line => ({ kind: line.kind, size: line.size, qty: String(line.declared) })) : [];
  return <><Title lead={board.summary}>Bàn tủ áo</Title>
    <div className="columns"><section className="panel"><h2>Trao áo bằng mã</h2>
      <form method="get"><label>Mã trên phiếu<input name="code" maxLength="10" autoCapitalize="characters" autoComplete="off" defaultValue={state.found ? state.found.code : ""}/></label>
        <button>Tra mã</button></form>
      {state.found && <div className="result"><h3>{state.found.item}</h3><p>{state.found.name} · giữ đến {state.found.until}</p>
        <Form action="/ban-tu-ao/trao/"><input type="hidden" name="code" value={state.found.code}/><button>Nhận áo</button></Form>
        <Form action="/ban-tu-ao/doi-co/"><input type="hidden" name="code" value={state.found.code}/><input type="hidden" name="kind" value={state.found.kind}/>
          <label>Đổi sang cỡ<input name="size" required maxLength="10"/></label><button className="muted">Đổi cỡ</button></Form></div>}
    </section><section className="panel"><h2>Nhận túi đã kiểm đếm</h2>
      <Form action="/ban-tu-ao/nhan-tui/">
        <label>Túi<select name="bag" value={bag} onChange={event => setBag(event.target.value)}>
          <option value="">Túi mới tại bàn</option>
          {state.pending.map(item => <option key={item.token} value={item.token}>{item.donor} · {item.lines.reduce((sum, line) => sum + line.declared, 0)} món khai</option>)}</select></label>
        <Rows kinds={state.kinds} initial={lines}/>
        <button>Xác nhận số lượng nhận</button></Form></section></div>
    <div className="columns"><section className="panel"><h2>Đang giữ ({state.holds.length})</h2>
      {state.holds.length ? <ul>{state.holds.map(hold => <li key={hold.code}><a href={"?code=" + hold.code}>{hold.code}</a> · {hold.name} · {hold.item} · đến {hold.until}</li>)}</ul> : <p>Chưa có áo nào đang giữ.</p>}</section>
      <section className="panel"><h2>Đang chờ áo ({state.waiting.length})</h2>
        {state.waiting.length ? <ol>{state.waiting.map((item, index) => <li key={index}>{item.name} · {item.item} · từ {item.since}</li>)}</ol> : <p>Không có ai đang chờ.</p>}</section></div>
    <section className="panel"><h2>Ca nhận đồ</h2>
      {state.shifts.length ? <ul>{state.shifts.map(shift => <li key={shift.id}>{shift.label}{shift.active ? " · đang mở" : ""}
        {" "}<Form action={"/ban-tu-ao/ca/" + shift.id + "/dong/"} className="inline"><button className="muted">Đóng ca</button></Form></li>)}</ul> : <p>Chưa có ca nào.</p>}
      <Form action="/ban-tu-ao/ca/"><div className="row2">
        <label>Bắt đầu<input name="starts_at" type="datetime-local" required/></label>
        <label>Kết thúc<input name="ends_at" type="datetime-local" required/></label></div>
        <label>Địa điểm<input name="location" required maxLength="120"/></label>
        <label>Ghi chú<input name="note" maxLength="200"/></label><button>Mở ca</button></Form></section>
  </>;
}
