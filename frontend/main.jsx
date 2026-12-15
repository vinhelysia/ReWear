import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { Choices, Form, GARMENT_SIZES, GarmentSize, Icon, SavedLinks, Title, state } from "./shared.jsx";
import { Art, Closet, ClosetBag, ClosetDesk, ClosetGive, ClosetNeed, ClosetTicket, Walkthrough } from "./closet.jsx";


function NavLink({ href, children, className, current }) {
  const here = current ?? location.pathname.startsWith(href);
  return <a href={href} className={className} aria-current={here ? "page" : undefined}>{children}</a>;
}

function Brand() {
  return <a className="brand" href="/" aria-label="ReWear — Trang chủ">
    <img className="brand-wordmark" src="/static/brand/rewear-wordmark.png" alt="ReWear" width="156" height="30"/>
  </a>;
}

function Header() {
  const viewer = state.viewer;
  const [open, setOpen] = useState(false);
  const [hash, setHash] = useState(location.hash);
  const toggle = useRef(null);
  const header = useRef(null);
  const uniform = hash === "#dong-phuc" || hash === "#phieu" || state.screen === "ticket";
  useEffect(() => {
    const update = () => setHash(location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (!open) return;
    const closeOutside = event => {
      if (!header.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);
  const role = viewer && viewer.role;
  const home = role === "organization" ? "/to-chuc/" : role === "receiver" ? "/nhu-cau/" : "/quyen-gop/";
  const homeLabel = role === "organization" ? "Tổ chức" : role === "receiver" ? "Nhu cầu của tôi" : "Quyên góp của tôi";
  return <header className="site" ref={header} onKeyDown={event => {
    if (event.key === "Escape" && open) { setOpen(false); toggle.current.focus(); }
  }}><div className={"bar" + (viewer ? " signed-in" : "")}>
    <Brand/>
    <a className="try-mobile" href="/dung-thu/"><Icon name="play" size={18}/>Dùng thử</a>
    <button type="button" ref={toggle} className="menu-toggle" aria-expanded={open} aria-controls="site-nav"
      aria-label={open ? "Đóng menu" : "Mở menu"} onClick={() => setOpen(!open)}>
      <Icon name="menu" size={24}/></button>
    <nav id="site-nav" className={open ? "open" : ""} aria-label="Điều hướng chính" onClick={() => setOpen(false)}>
      <NavLink href="/" current={state.screen === "catalog" && !uniform}>Trang chủ</NavLink>
      <NavLink href="/tu-ao/" current={state.screen === "closet"}>Bảng nhu cầu</NavLink>
      <NavLink href="/#dong-phuc" current={uniform}>Đồng phục</NavLink>
      <NavLink href="/dung-thu/" className="try-link"><Icon name="play" size={18}/>Dùng thử</NavLink>
      {viewer ? <>
        {role && <NavLink href={home}>{homeLabel}</NavLink>}
        {role !== "organization" && <NavLink href="/hoat-dong/">Chọn hoạt động</NavLink>}
        <NavLink href="/thong-bao/"><Icon name="bell" size={18}/>Thông báo{viewer.unread ? <span className="badge" aria-label={viewer.unread + " chưa đọc"}>{viewer.unread}</span> : null}</NavLink>
      </> : <NavLink href="/dang-nhap/" className="login-link"><Icon name="user" size={18}/>Đăng nhập</NavLink>}
      {role === "organization" && <>
        <NavLink href="/ban-tu-ao/" className="pill">Bàn tủ áo</NavLink>
        <NavLink href="/ban-nhan/" className="pill">Bàn đồng phục</NavLink>
      </>}
      {viewer && <Form action="/dang-xuat/"><button className="muted">Đăng xuất · {viewer.name}</button></Form>}
    </nav>
  </div></header>;
}

function Footer() {
  return <footer className="site"><div>
    <div className="foot-brand">
      <img className="foot-crest" src="/static/brand/tec-crest-light.png" alt="" width="32" height="48"/>
      <div><strong>ReWear · Cho quần áo một vòng đời mới</strong>
        <small>A Project by TEC · Faculty of Engineering &amp; Technology</small></div>
    </div>
    <span className="foot-links"><a href="/tu-ao/">Bảng nhu cầu</a><a href="/#dong-phuc">Đồng phục</a>
      {!state.viewer && <a href="/dang-ky/">Đăng ký tài khoản</a>}</span>
  </div></footer>;
}

const journeys = {
  need: [
    ["shirt", "Chọn cỡ và ca nhận", "Cho biết bạn cần áo cỡ nào và khi nào có thể ghé trường."],
    ["ticket", "Lưu phiếu của bạn", "Mở lại phiếu để xem đã có áo được giữ cho mình chưa."],
    ["bag", "Đến thử và nhận áo", "Khi có mã, đưa mã tại bàn. Bạn có thể đổi cỡ nếu áo chưa vừa."],
  ],
  give: [
    ["shirt", "Xem cỡ đang thiếu", "Xem có bao nhiêu bạn đang chờ đúng cỡ áo bạn muốn tặng."],
    ["bag", "Tạo mã cho túi áo", "Ghi số áo theo cỡ. Mang túi và mã QR đến bàn nhận của câu lạc bộ."],
    ["ticket", "Theo dõi áo đã tặng", "Mở lại mã QR để xem bao nhiêu áo đã được kiểm đếm và trao tận tay."],
  ],
};

function StepPicture({ name }) {
  return <svg className={"drawing " + name} viewBox="0 0 88 80" fill="none" stroke="#163d34" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {name === "shirt" && <g transform="rotate(-10 43 40)">
      <path fill="#75cea2" d="M35 15 20 20 8 36l13 10 5-6v27h36V40l5 6 13-10-12-16-15-5Z"/>
      <path fill="#39a678" stroke="none" d="M26 51q17 11 36-9v24H26z"/>
      <path d="M26 40v27h36V40M12 32l13 10m51-10L63 42M26 62h36"/>
      <path d="M35 15q9 7 18 0c1 14-19 14-18 0Z" fill="#fffdf5"/>
      <path d="M32 16c0 18 24 18 24 0" strokeWidth="1.4"/>
      <path d="M45 36h10v8l-5 3-5-3Z" fill="#fcfff4"/>
    </g>}
    {name === "ticket" && <g transform="rotate(10 44 40)">
      <path d="M16 19h56a5 5 0 0 1 5 5v11a6 6 0 0 0 0 12v10a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V47a6 6 0 0 0 0-12V24a5 5 0 0 1 5-5Z" fill="#ffcb60"/>
      <path d="M59 20v41" strokeDasharray="3 4"/><path d="M65 28v25m5-25v25" strokeWidth="1.3"/>
      <circle cx="35" cy="41" r="13" fill="#fffdf5"/><path d="m29 41 4 4 8-9" strokeWidth="3"/>
    </g>}
    {name === "bag" && <g transform="rotate(-7 44 40)">
      <path d="M38 32v-9a10 10 0 1 1 20 0v10" strokeWidth="3"/>
      <path d="M26 26h39l4 37-8 5H18Z" fill="#ec7751"/>
      <path d="M20 26h40l2 42H16Z" fill="#ffa780"/>
      <path d="M29 31V20a11 11 0 1 1 22 0v11" strokeWidth="3"/>
      <path d="M39 55q-17-11-9-16 5-3 9 3 4-6 9-3 8 5-9 16Z" fill="#fffdf5"/>
    </g>}
    <path d="m73 6 1.8 5.2L80 13l-5.2 1.8L73 20l-1.8-5.2L66 13l5.2-1.8Z" fill="#ffcc5c" strokeWidth="1.4"/>
  </svg>;
}

function HowItWorks() {
  const [path, setPath] = useState("need");
  return <section className="how" aria-labelledby="how-title">
    <div className="section-line"><h2 id="how-title">ReWear hoạt động thế nào?</h2>
      <div className="switch" role="group" aria-label="Xem hướng dẫn" data-path={path}>
        <button aria-pressed={path === "need"} onClick={() => setPath("need")}>Nhận áo</button>
        <button aria-pressed={path === "give"} onClick={() => setPath("give")}>Tặng áo</button>
      </div>
    </div>
    <div className="journey-stack" aria-live="polite" aria-atomic="true">
      {Object.entries(journeys).map(([id, items]) =>
        <ol key={id} className="journey" aria-hidden={path !== id}>
          {items.map(([image, title, text], index) => <li key={title}>
            <StepPicture name={image}/><div><h3>{index + 1}. {title}</h3><p>{text}</p></div>
          </li>)}
        </ol>)}
    </div>
    <a className="text-link" href="/dung-thu/"><Icon name="play"/>Thử một lượt từ tặng đến nhận áo<Icon name="arrow" size={17}/></a>
  </section>;
}

function Welcome({ hasOpenShift }) {
  return <>
    <section className="welcome">
      <div className="pitch">
        <p className="eyebrow"><Icon name="hanger" size={21}/>Tủ áo phỏng vấn</p>
        <h1>Mai đi phỏng vấn,<br/><em>đã có áo chưa?<svg viewBox="0 0 230 15" preserveAspectRatio="none" aria-hidden="true">
          <path d="M2 12Q87-7 224 6Q231 7 227 11Q103 6 4 15Z" fill="#ffb740"/>
        </svg></em></h1>
        <p className="description">Tìm áo đúng cỡ để thử tại trường, hoặc tặng lại chiếc áo bạn ít mặc cho một bạn sinh viên khác.</p>
        <div className="hero-actions">
          <a className="cta" href="/tu-ao/can/"><Icon name="shirt" size={22}/>Tôi cần áo</a>
          <a className="cta alt" href="/tu-ao/tang/"><Icon name="heart" size={22}/>Tôi muốn tặng áo</a>
        </div>
        <p className="fine"><Icon name="check" size={17}/>Không cần tài khoản
          {hasOpenShift && <a href="/tu-ao/#lich">Xem ca nhận áo</a>}
        </p>
      </div>
      <div className="art"><Art/></div>
    </section>
    <SavedLinks/>
    <HowItWorks/>
  </>;
}

function Catalog() {
  const sizes = [...new Set([...GARMENT_SIZES, ...state.items.map(item => item.size)])];
  const initial = new URLSearchParams(location.search).get("size")?.toUpperCase();
  const [size, setSize] = useState(sizes.includes(initial) ? initial : "");
  const items = state.items.filter(item => size ? item.size === size : item.available > 0);
  const count = items.reduce((sum, item) => sum + item.available, 0);
  useEffect(() => {
    const target = location.hash.slice(1) || (initial ? "dong-phuc" : "");
    if (initial && !size) choose("");
    if (target) document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
  }, []);
  function choose(value) {
    setSize(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set("size", value);
    else url.searchParams.delete("size");
    history.replaceState(null, "", url);
  }
  return <>
    <Welcome hasOpenShift={state.hasOpenShift}/>
    <section id="dong-phuc" className="uniform-head">
      <div><h2>Đồng phục truyền khóa</h2><p className="hint">Chọn cỡ bạn thường mặc. Nếu chưa chắc, hãy xem nhãn của bộ đồng phục đang mặc vừa.</p></div>
      <div className="uniform-count" role="status"><strong>{count}</strong> chiếc{size && " cỡ " + size} có thể nhận</div>
    </section>
    <p className="hint">Mỗi phiếu giữ một chiếc trong {state.holdHours} giờ. {state.viewer
      ? "Phiếu mới được lưu vào tài khoản của bạn."
      : "Nếu chưa đăng nhập, hãy lưu khóa khôi phục riêng trên phiếu."}</p>
    <fieldset className="filters"><legend>Cỡ đồng phục</legend>
      {["", ...sizes].map(value => <button key={value} type="button" aria-pressed={size === value}
        onClick={() => choose(value)}>{value || "Còn hàng"}</button>)}
    </fieldset>
    {!count && <p className="empty-line">Hiện chưa có đồng phục{size && " cỡ " + size} trong kho.
      {(!state.viewer || state.viewer.role === "receiver") && <> Bạn có thể <a href={state.viewer ? "/nhu-cau/" + (size ? "?size=" + encodeURIComponent(size) : "") : "/dang-ky/"}>gửi nhu cầu qua tổ chức</a> để tìm đồ phù hợp.</>}
    </p>}
    {count > 0 && <div className="grid">{items.map(item => <article key={item.id}>
      <span className="size"><small>Cỡ</small> {item.size}</span>
      <h2>{item.name}</h2><p>Còn {item.available} chiếc</p>
      <Form action={'/giu/' + item.id + '/'}>
        <input type="hidden" name="request_id" value={item.requestId}/>
        <button disabled={!item.available}>{item.available ? "Giữ chiếc này" : "Hết cỡ này"}</button>
      </Form>
    </article>)}</div>}
    {state.wallet.length > 0 && <section id="phieu" className="panel"><h2>Phiếu đồng phục của tôi</h2>
      <ul>{state.wallet.map(ticket => <li key={ticket.code}>
        <a href={'/phieu/' + ticket.code + '/'}>{ticket.uniform} · {ticket.label}</a>
        {ticket.until && <> đến {ticket.until}</>}
        {ticket.guest && <small> · Phiếu khách trên thiết bị này</small>}</li>)}</ul>
    </section>}
    <details className="panel ticket-recovery">
      <summary>Khôi phục phiếu đồng phục của khách</summary>
      <p className="hint">Dùng khóa riêng đã lưu, không dùng mã nhận tại bàn. Phiếu chỉ mở trên phiên này, không tự gắn vào tài khoản.</p>
      <Form action="/phieu/khoi-phuc/">
        <label>Khóa khôi phục<input name="recovery_key" required maxLength="80" autoComplete="off" autoCapitalize="none" spellCheck={false}/></label>
        <button>Mở phiếu khách</button>
      </Form>
    </details>
  </>;
}

function Ticket() {
  const ticket = state.booking;
  return <><a href="/#dong-phuc">← Tủ đồng phục</a><h1>Phiếu nhận đồ</h1>
    <section className="panel ticket"><p>{ticket.label}</p><h2>{ticket.uniform}</h2>
      <p>Mã nhận tại bàn</p><output>{ticket.code}</output>
      {ticket.status === "held" && <><p>Đưa mã này tại bàn trước <strong>{ticket.until}</strong>. Hết hạn, đồ sẽ trở về kho.</p>
        {state.recoveryKey ? <details className="ticket-recovery">
          <summary>Lưu khóa khôi phục phiếu khách</summary>
          <p className="hint">Giữ khóa này cho riêng bạn. Ai có khóa đều có thể mở hoặc hủy phiếu còn hạn. Dán khóa vào mục khôi phục ở trang Đồng phục khi đổi máy.</p>
          <label>Khóa riêng của phiếu<input readOnly value={state.recoveryKey} onFocus={event => event.target.select()}/></label>
        </details> : <p className="hint">Đã lưu phiếu vào tài khoản. Đăng nhập lại và chọn Đồng phục để xem.</p>}
        <Form action={'/phieu/' + ticket.code + '/huy/'}><button className="muted">Hủy giữ chỗ</button></Form></>}
    </section></>;
}

function Desk() {
  const ticket = state.booking;
  return <><section className="intro"><div><h1>Bàn giao nhận</h1><p>Đã trao {state.handed} chiếc</p></div>
    <Form action="/dang-xuat/"><button className="muted">Đăng xuất</button></Form></section>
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
          <option key={item.id} value={item.id}>{item.name} · Cỡ {item.size}</option>)}</select></label>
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
      <button type="submit">Đăng nhập</button></Form>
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
        <GarmentSize label="Cỡ ghi trên nhãn"/>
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
        <p className="match-ref">Mã đối chiếu: <strong>{match.reference}</strong></p>
        <p>Xác nhận trước <strong>{match.until}</strong>. Sau hạn này, đồ sẽ được nhường cho người chờ tiếp theo.</p>
        <Form action={"/de-xuat/" + match.id + "/dong-y/"} className="inline"><button>Đồng ý nhận</button></Form>{" "}
        <Form action={"/de-xuat/" + match.id + "/tu-choi/"} className="inline"><button className="muted">Từ chối</button></Form></li>)}</ul></section>}
    {state.upcoming.length > 0 && <section className="panel"><h2>Lịch nhận đồ</h2>
      <ul>{state.upcoming.map(match => <li key={match.id}><strong>{match.quantity} món</strong> · {match.donation}<br/>
        <p className="match-ref">Mã đối chiếu: <strong>{match.reference}</strong> · Đưa mã này tại bàn.</p>
        {match.distribution ? match.distribution.when + " · " + match.distribution.location : "Đã đồng ý. Tổ chức sẽ báo lịch."}</li>)}</ul></section>}
    <div className="columns"><section className="panel"><h2>Gửi nhu cầu</h2>
      <Form action="/nhu-cau/gui/"><input type="hidden" name="request_id" value={state.requestId}/>
        <label>Loại<select name="category"><Choices options={state.categories}/></select></label>
        <GarmentSize label="Cỡ bạn thường mặc" initial={new URLSearchParams(location.search).get("size")?.toUpperCase()}/>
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

function HandoverCheck({ match }) {
  const [value, setValue] = useState("");
  const matches = value.trim().toUpperCase() === match.reference;
  return <Form action={"/to-chuc/giao/" + match.distribution.id + "/xong/"} className="handover-check">
    <label>Mã đối chiếu từ phiếu người nhận
      <input name="reference" required autoComplete="off" autoCapitalize="characters" spellCheck={false}
        value={value} onChange={event => setValue(event.target.value)}/>
    </label>
    {value && !matches && <p className="hint" role="alert">Mã chưa khớp. Kiểm tra lại phiếu trước khi trao.</p>}
    <button disabled={!matches}>Đã bàn giao</button>
  </Form>;
}

function MatchActions({ match }) {
  const d = match.distribution;
  if (match.status === "proposed") return <>
    <Form action={"/to-chuc/ghep/" + match.id + "/duyet/"} className="inline"><button>Duyệt và giữ kho</button></Form>{" "}
    <Form action={"/to-chuc/ghep/" + match.id + "/bo/"} className="inline"><button className="muted">Không duyệt</button></Form></>;
  if (match.status === "held") return <>
    <p className="hint">Đang chờ người nhận trả lời đến {match.until}.</p>
    <details className="release-match">
      <summary>Thu hồi lượt giữ</summary>
      <p>Trả đồ về kho, báo cho người nhận và kiểm tra người chờ tiếp theo. Chỉ thực hiện khi chưa có phản hồi.</p>
      <Form action={"/to-chuc/ghep/" + match.id + "/thu-hoi/"}><button className="muted">Xác nhận thu hồi</button></Form>
    </details>
  </>;
  const schedule = (action, label, value) => <Form action={action} className="stack">
    <label>Thời điểm<input name="when" type="datetime-local" required defaultValue={value}/></label>
    <label>Điểm nhận<input name="location" required maxLength="120" defaultValue={d ? d.location : ""}/></label>
    <button>{label}</button></Form>;
  if (match.status === "confirmed") return schedule("/to-chuc/ghep/" + match.id + "/lich/", "Lên lịch bàn giao", "");
  if (d) return <>{schedule("/to-chuc/giao/" + d.id + "/doi-lich/", "Đổi lịch", d.whenInput)}
    <HandoverCheck match={match}/>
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
        <p className="match-ref">Mã đối chiếu: <strong>{match.reference}</strong></p>
        <span className={"status " + match.status}>{match.label}</span>
        <MatchActions match={match}/></li>)}</ul> : <p>Chưa có ghép đôi nào đang xử lý.</p>}
    </section>
    <section className="panel"><h2>Hoạt động gần đây</h2>
      {state.events.length ? <ul>{state.events.map((event, index) => <li key={index}>{event.at} · {event.label}{event.quantity ? " · " + event.quantity + " món" : ""}</li>)}</ul> : <p>Chưa có hoạt động.</p>}
    </section></>;
}

function App() {
  if (state.screen === "closet" && state.board.demo) return <main className="stage"><Closet/></main>;
  if (state.screen === "walkthrough") return <main className="walkthrough"><Walkthrough brand={<Brand/>}/></main>;
  return <><a className="skip" href="#main">Bỏ qua đến nội dung</a><Header/><main id="main" className={state.screen}>
    {state.messages.map((message, index) => <p key={index} className="notice" role="status">{message}</p>)}
    {{ desk: <Desk/>, ticket: <Ticket/>, login: <SignIn/>, register: <Register/>, activities: <Activities/>, donations: <Donations/>, needs: <Needs/>,
      notifications: <Notifications/>, organization: <Organization/>, closet: <Closet/>, closet_need: <ClosetNeed/>,
      closet_ticket: <ClosetTicket/>, closet_give: <ClosetGive/>, closet_bag: <ClosetBag/>, closet_desk: <ClosetDesk/> }[state.screen] || <Catalog/>}
  </main><Footer/></>;
}

createRoot(document.getElementById("root")).render(<App/>);
