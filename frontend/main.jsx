import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const state = JSON.parse(document.getElementById("rewear-state").textContent);

function Form({ action, children, className }) {
  return <form method="post" action={action} className={className}>
    <input type="hidden" name="csrfmiddlewaretoken" value={state.csrf} />
    {children}
  </form>;
}

function Header() {
  return <header><div className="bar">
    <a className="brand" href="/" aria-label="ReWear — Trang chủ"><span>Re</span>Wear</a>
    <nav aria-label="Điều hướng chính"><a href="/#phieu">Phiếu của tôi</a>
      <a className="desk-link" href="/ban-nhan/">Bàn tình nguyện viên</a>
    </nav>
  </div></header>;
}

function Catalog() {
  const sizes = [...new Set(state.items.map(item => item.size))].sort((a, b) => a - b);
  const initial = Number(new URLSearchParams(location.search).get("size"));
  const [size, setSize] = useState(sizes.includes(initial) ? initial : 0);
  const items = state.items.filter(item => !size || item.size === size);
  function choose(value) {
    setSize(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set("size", value);
    else url.searchParams.delete("size");
    history.replaceState(null, "", url);
  }
  return <>
    <section className="intro"><div><h1>Tủ đồng phục</h1>
      <p>Chọn cỡ vừa với bạn, giữ một chiếc và ghé bàn nhận để thử.</p></div>
      <div className="total"><strong>{state.items.reduce((sum, item) => sum + item.available, 0)}</strong> chiếc có thể nhận</div>
    </section>
    <fieldset className="filters"><legend>Cỡ theo chiều cao</legend>
      {[0, ...sizes].map(value => <button key={value} type="button" aria-pressed={size === value}
        onClick={() => choose(value)}>{value ? value + " cm" : "Tất cả"}</button>)}
    </fieldset>
    <div className="grid">{items.map(item => <article key={item.id}>
      <span className="size">{item.size} <small>cm</small></span>
      <h2>{item.name}</h2><p>Còn {item.available} chiếc</p>
      <Form action={'/giu/' + item.id + '/'}>
        <input type="hidden" name="request_id" value={item.requestId}/>
        <button disabled={!item.available}>{item.available ? "Giữ chiếc này" : "Hết cỡ này"}</button>
      </Form>
    </article>)}</div>
    <section id="phieu" className="panel"><h2>Phiếu của tôi</h2>
      {state.wallet.length ? <ul>{state.wallet.map(ticket => <li key={ticket.code}>
        <a href={'/phieu/' + ticket.code + '/'}>{ticket.uniform} · {ticket.label}</a></li>)}</ul> : <p>Bạn chưa giữ món nào.</p>}
    </section>
  </>;
}

function Ticket() {
  const ticket = state.booking;
  return <><a href="/">← Tủ đồng phục</a><h1>Phiếu nhận đồ</h1>
    <section className="panel ticket"><p>{ticket.label}</p><h2>{ticket.uniform}</h2>
      <p>Mã nhận tại bàn</p><output>{ticket.code}</output>
      {ticket.status === "held" && <><p>Đưa mã này cho tình nguyện viên khi đến nhận đồ.</p>
        <Form action={'/phieu/' + ticket.code + '/huy/'}><button className="muted">Hủy giữ chỗ</button></Form></>}
    </section></>;
}

function Desk() {
  const ticket = state.booking;
  return <><section className="intro"><div><h1>Bàn giao nhận</h1><p>Đã trao {state.handed} chiếc</p></div>
    <Form action="/admin/logout/"><button className="muted">Đăng xuất</button></Form></section>
    <div className="columns"><section className="panel"><h2>Tra phiếu nhận</h2>
      <Form><label>Mã trên phiếu<input name="code" required maxLength="10" autoCapitalize="characters" autoComplete="off"/></label>
        <button name="action" value="lookup">Tra phiếu</button></Form>
      {ticket && <div className="result"><h3>{ticket.uniform}</h3><p>{ticket.code} · {ticket.label}</p>
        {ticket.status === "held" && <Form><input type="hidden" name="code" value={ticket.code}/>
          <button name="action" value="collect">Xác nhận đã trao</button>{" "}
          <button className="muted" name="action" value="release">Trả lại chỗ</button></Form>}</div>}
    </section><section className="panel"><h2>Nhập đồ đã kiểm đếm</h2>
      <Form><input type="hidden" name="request_id" value={state.intakeId}/>
        <label>Mẫu và cỡ<select name="item" required>{state.items.map(item =>
          <option key={item.id} value={item.id}>{item.name} · {item.size} cm</option>)}</select></label>
        <label>Số chiếc mới nhận<input name="qty" type="number" min="1" max="999" defaultValue="1" required/></label>
        <button name="action" value="intake">Thêm vào kho</button></Form>
    </section></div>
    <section className="panel"><h2>Phiếu đang giữ</h2>{state.holds.length ? <ul>{state.holds.map(hold =>
      <li key={hold.code}><Form><input type="hidden" name="code" value={hold.code}/>
        <button name="action" value="lookup" className="muted">{hold.code} · {hold.uniform}</button></Form></li>)}</ul> : <p>Chưa có phiếu đang giữ.</p>}</section>
  </>;
}

function App() {
  return <><Header/><main>
    {state.messages.map((message, index) => <p key={index} className="notice" role="status">{message}</p>)}
    {state.screen === "desk" ? <Desk/> : state.screen === "ticket" ? <Ticket/> : <Catalog/>}
  </main></>;
}

createRoot(document.getElementById("root")).render(<App/>);
