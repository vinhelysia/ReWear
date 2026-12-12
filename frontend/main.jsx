import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { Choices, Form, Icon, Title, state } from "./shared.jsx";
import { Closet, ClosetBag, ClosetDesk, ClosetGive, ClosetNeed, ClosetTicket } from "./closet.jsx";


function NavLink({ href, children, className }) {
  const here = href !== "/" && !href.includes("#") && location.pathname.startsWith(href);
  return <a href={href} className={className} aria-current={here ? "page" : undefined}>{children}</a>;
}

function Header() {
  const viewer = state.viewer;
  const [open, setOpen] = useState(false);
  const role = viewer && viewer.role;
  const home = role === "organization" ? "/to-chuc/" : role === "receiver" ? "/nhu-cau/" : "/quyen-gop/";
  const homeLabel = role === "organization" ? "Tổ chức" : role === "receiver" ? "Nhu cầu của tôi" : "Quyên góp của tôi";
  return <header className="site"><div className="bar">
    <a className="brand" href="/" aria-label="ReWear — Trang chủ"><span>Re</span>Wear</a>
    <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
      <Icon name={open ? "close" : "menu"}/>Menu</button>
    <nav id="site-nav" className={open ? "open" : ""} aria-label="Điều hướng chính">
      <NavLink href="/tu-ao/">Tủ áo phỏng vấn</NavLink>
      <NavLink href="/dong-phuc/">Đồng phục</NavLink>
      {viewer ? <>
        {role && <NavLink href={home}>{homeLabel}</NavLink>}
        {role !== "organization" && <NavLink href="/hoat-dong/">Chọn hoạt động</NavLink>}
        <NavLink href="/thong-bao/"><Icon name="bell" size={18}/>Thông báo{viewer.unread ? <span className="badge" aria-label={viewer.unread + " chưa đọc"}>{viewer.unread}</span> : null}</NavLink>
      </> : <><NavLink href="/dang-nhap/">Đăng nhập</NavLink><NavLink href="/dang-ky/" className="pill">Đăng ký</NavLink></>}
      <NavLink href="/ban-nhan/" className="pill">Bàn đồng phục</NavLink>
      {role === "organization" && <NavLink href="/ban-tu-ao/" className="pill">Bàn tủ áo</NavLink>}
      {viewer && <Form action="/dang-xuat/"><button className="muted">Đăng xuất · {viewer.name}</button></Form>}
    </nav>
  </div></header>;
}

function Footer() {
  return <footer className="site"><div><span>ReWear · Cho quần áo một vòng đời mới</span>
    <span><a href="/tu-ao/">Tủ áo phỏng vấn</a> · <a href="/dong-phuc/">Tủ đồng phục</a></span></div></footer>;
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
    <section className="promo"><div><h2>Sắp đi phỏng vấn?</h2>
      <p>Xem cỡ áo sơ mi nào đang có người chờ và đăng ký một chiếc vừa người.</p></div>
      <a className="cta" href="/tu-ao/"><Icon name="shirt"/>Xem tủ áo phỏng vấn</a></section>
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
  return <><a href="/dong-phuc/">← Tủ đồng phục</a><h1>Phiếu nhận đồ</h1>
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

function SignIn() {
  return <><Title>Đăng nhập</Title>
    <section className="panel narrow"><Form><input type="hidden" name="next" value={state.next}/>
      <label>Tên đăng nhập<input name="username" required autoComplete="username"/></label>
      <label>Mật khẩu<input name="password" type="password" required autoComplete="current-password"/></label>
      <button>Đăng nhập</button></Form>
      <p className="hint">Chưa có tài khoản? <a href="/dang-ky/">Đăng ký</a></p></section></>;
}

function Register() {
  return <><Title>Đăng ký</Title>
    <section className="panel narrow"><Form>
      <label>Họ và tên<input name="full_name" required maxLength="80" autoComplete="name"/></label>
      <label>Tên đăng nhập<input name="username" required autoComplete="username"/></label>
      <label>Mật khẩu<input name="password1" type="password" required autoComplete="new-password"/></label>
      <label>Nhập lại mật khẩu<input name="password2" type="password" required autoComplete="new-password"/></label>
      <button>Tạo tài khoản</button></Form>
      <p className="hint">Đã có tài khoản? <a href="/dang-nhap/">Đăng nhập</a></p></section></>;
}

function Activities() {
  return <><Title lead="Bạn có thể đổi hoạt động bất cứ lúc nào trong menu.">Bạn muốn làm gì?</Title>
    <section className="panel narrow"><Form action="/hoat-dong/">
      <input type="hidden" name="next" value={state.next}/>
      <button name="activity" value="donor">Quyên góp quần áo</button>
      <button name="activity" value="receiver" className="muted">Đăng nhu cầu nhận đồ</button>
    </Form></section></>;
}

function Donations() {
  return <><Title lead="Gửi thông tin món đồ. Tổ chức sẽ kiểm tra trực tiếp trước khi đưa vào kho.">Quyên góp của tôi</Title>
    <div className="columns"><section className="panel"><h2>Gửi quyên góp</h2>
      <Form action="/quyen-gop/gui/"><input type="hidden" name="request_id" value={state.requestId}/>
        <label>Loại<select name="category">{<Choices options={state.categories}/>}</select></label>
        <label>Cỡ (ví dụ 140 hoặc M)<input name="size" required maxLength="20"/></label>
        <label>Tình trạng<select name="condition"><Choices options={state.conditions}/></select></label>
        <label>Số lượng<input name="quantity" type="number" min="1" max="999" defaultValue="1" required/></label>
        <label>Ghi chú<input name="note" maxLength="300"/></label>
        <button>Gửi quyên góp</button></Form>
    </section><section className="panel"><h2>Lịch sử quyên góp</h2>
      {state.donations.length ? <ul>{state.donations.map(item => <li key={item.id}>
        <strong>{item.title}</strong> · {item.condition}<br/>
        <span className={"status " + item.status}>{item.label}</span> · {item.created}
        {item.reason && <><br/>Lý do: {item.reason}</>}</li>)}</ul> : <p>Bạn chưa gửi món nào.</p>}
    </section></div></>;
}

function Needs() {
  return <><Title lead="Cho biết bạn cần gì. Khi có đồ phù hợp đã được kiểm tra, bạn sẽ nhận thông báo.">Nhu cầu của tôi</Title>
    {state.proposals.length > 0 && <section className="panel highlight"><h2>Đồ phù hợp đang giữ cho bạn</h2>
      <ul>{state.proposals.map(match => <li key={match.id}><strong>{match.quantity} món</strong> · {match.donation}
        <Form action={"/de-xuat/" + match.id + "/dong-y/"} className="inline"><button>Đồng ý nhận</button></Form>{" "}
        <Form action={"/de-xuat/" + match.id + "/tu-choi/"} className="inline"><button className="muted">Từ chối</button></Form></li>)}</ul></section>}
    {state.upcoming.length > 0 && <section className="panel"><h2>Lịch nhận đồ</h2>
      <ul>{state.upcoming.map(match => <li key={match.id}><strong>{match.quantity} món</strong> · {match.donation}<br/>
        {match.distribution ? match.distribution.when + " · " + match.distribution.location : "Đã đồng ý. Tổ chức sẽ báo lịch."}</li>)}</ul></section>}
    <div className="columns"><section className="panel"><h2>Gửi nhu cầu</h2>
      <Form action="/nhu-cau/gui/"><input type="hidden" name="request_id" value={state.requestId}/>
        <label>Loại<select name="category"><Choices options={state.categories}/></select></label>
        <label>Cỡ (ví dụ 140 hoặc M)<input name="size" required maxLength="20"/></label>
        <label>Số lượng<input name="quantity" type="number" min="1" max="999" defaultValue="1" required/></label>
        <label>Ghi chú<input name="note" maxLength="300"/></label>
        <button>Gửi nhu cầu</button></Form>
    </section><section className="panel"><h2>Nhu cầu đã gửi</h2>
      {state.needs.length ? <ul>{state.needs.map(item => <li key={item.id}><strong>{item.title}</strong><br/>
        <span className={"status " + item.status}>{item.label}</span> · {item.created}</li>)}</ul> : <p>Bạn chưa gửi nhu cầu nào.</p>}
    </section></div></>;
}

function Notifications() {
  return <><Title>Thông báo</Title><section className="panel">
    {state.notices.length ? <><Form action="/thong-bao/da-doc/"><button className="muted">Đánh dấu đã đọc</button></Form>
      <ul className="notices">{state.notices.map(item => <li key={item.id} className={item.unread ? "unread" : ""}>
        {item.text}<br/><small>{item.created}</small></li>)}</ul></> : <p>Chưa có thông báo.</p>}</section></>;
}

function MatchActions({ match }) {
  const d = match.distribution;
  if (match.status === "proposed") return <>
    <Form action={"/to-chuc/ghep/" + match.id + "/duyet/"} className="inline"><button>Duyệt và giữ kho</button></Form>{" "}
    <Form action={"/to-chuc/ghep/" + match.id + "/bo/"} className="inline"><button className="muted">Không duyệt</button></Form></>;
  if (match.status === "held") return <p className="hint">Đang chờ người nhận trả lời.</p>;
  const schedule = (action, label, value) => <Form action={action} className="stack">
    <label>Thời điểm<input name="when" type="datetime-local" required defaultValue={value}/></label>
    <label>Điểm nhận<input name="location" required maxLength="120" defaultValue={d ? d.location : ""}/></label>
    <button>{label}</button></Form>;
  if (match.status === "confirmed") return schedule("/to-chuc/ghep/" + match.id + "/lich/", "Lên lịch bàn giao", "");
  if (d) return <>{schedule("/to-chuc/giao/" + d.id + "/doi-lich/", "Đổi lịch", d.whenInput)}
    <Form action={"/to-chuc/giao/" + d.id + "/xong/"} className="inline"><button>Đã bàn giao</button></Form>{" "}
    <Form action={"/to-chuc/giao/" + d.id + "/huy/"} className="inline"><button className="muted">Hủy lịch</button></Form></>;
  return null;
}

function Organization() {
  const impact = state.impact;
  return <><Title lead="Kiểm tra đồ, duyệt ghép đôi và lên lịch bàn giao.">Bảng điều khiển tổ chức</Title>
    <section className="stats" aria-label="Tác động">
      <div><strong>{impact.items}</strong> món đã trao</div><div><strong>{impact.handovers}</strong> lượt bàn giao</div>
      <div><strong>{impact.verified}</strong> quyên góp đã vào kho</div><div><strong>{impact.fulfilled}</strong> nhu cầu đã đủ</div>
      <div><strong>{state.openNeeds}</strong> nhu cầu đang mở</div></section>
    <section className="panel"><h2>Chờ kiểm tra</h2>
      {state.pending.length ? <ul>{state.pending.map(item => <li key={item.id}>
        <strong>{item.title}</strong> · {item.condition} · {item.donor}{item.note && <> · {item.note}</>}
        <div className="actions"><Form action={"/to-chuc/quyen-gop/" + item.id + "/duyet/"} className="inline"><button>Đạt, vào kho</button></Form>
          <Form action={"/to-chuc/quyen-gop/" + item.id + "/tu-choi/"} className="inline">
            <input name="reason" required maxLength="200" placeholder="Lý do từ chối" aria-label="Lý do từ chối"/>
            <button className="muted">Từ chối</button></Form></div></li>)}</ul> : <p>Không có quyên góp nào đang chờ.</p>}
    </section>
    <section className="panel"><h2>Ghép đôi</h2>
      <Form action="/to-chuc/ghep/chay/"><button className="muted">Chạy ghép đôi</button></Form>
      {state.matches.length ? <ul>{state.matches.map(match => <li key={match.id}>
        <strong>{match.quantity} món</strong> · {match.donation} → {match.receiver}<br/>
        <span className={"status " + match.status}>{match.label}</span>
        <MatchActions match={match}/></li>)}</ul> : <p>Chưa có ghép đôi nào đang xử lý.</p>}
    </section>
    <section className="panel"><h2>Hoạt động gần đây</h2>
      {state.events.length ? <ul>{state.events.map((event, index) => <li key={index}>{event.at} · {event.label}{event.quantity ? " · " + event.quantity + " món" : ""}</li>)}</ul> : <p>Chưa có hoạt động.</p>}
    </section></>;
}

function App() {
  return <><a className="skip" href="#main">Bỏ qua đến nội dung</a><Header/><main id="main">
    {state.messages.map((message, index) => <p key={index} className="notice" role="status">{message}</p>)}
    {{ desk: <Desk/>, ticket: <Ticket/>, login: <SignIn/>, register: <Register/>, activities: <Activities/>, donations: <Donations/>, needs: <Needs/>,
      notifications: <Notifications/>, organization: <Organization/>, closet: <Closet/>, closet_need: <ClosetNeed/>,
      closet_ticket: <ClosetTicket/>, closet_give: <ClosetGive/>, closet_bag: <ClosetBag/>, closet_desk: <ClosetDesk/> }[state.screen] || <Catalog/>}
  </main><Footer/></>;
}

createRoot(document.getElementById("root")).render(<App/>);
