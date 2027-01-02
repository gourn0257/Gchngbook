const app = document.getElementById("app");
const SIZES = ["보통", "크게", "더 크게"]; // app.css 의 data-size
// 저장이 막힌 미리보기 창에서도 열리게
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/\{\+(.+?)\+\}/gs, '<em class="new">$1</em>').replace(/\{-(.+?)-\}/gs, '<s class="new">$1</s>'); // 검토용 표시
const plain = (s) => s.replace(/\{[+-]|[+-]\}/g, "");
// 「할 수 있다」「12시 10분」처럼 떨어지면 어색한 말은 한 줄에 붙여 둔다
const tie = (t) => t.replace(/ (?=(수|것|분|때|때문|등|시)([ .,)은이을를에만도으]|$))/g, "\u00a0").replace(/(\d+[시월]) (?=\d)/g, "$1\u00a0").replace(/2부 /g, "2부\u00a0");
const rich = (s) => esc(tie(s)).replace(/\*([^*]+)\*/g, "<b>$1</b>");
const label = (id) => PAGES[id].label || PAGES[id].title;
const menu = (id) => PAGES[id].body[0].menu;
const minutes = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

// 연간일정의 날짜 글 → 시작 · 끝
const span = (when) => {
  const date = (s) => { const [d, m, y = 2027] = s.split("/").map(Number).reverse(); return new Date(y, m - 1, d); };
  const week = when.endsWith("주간"), sundays = when.endsWith("매 주일"), [from, to = from] = when.replace(/주간|매 주일/, "").split("~").map(date);
  return { week, sundays, from, to: week ? new Date(+from + 6 * 864e5) : to };
};
const everyWeek = (from, to) => { const days = []; for (let d = from.getDate(); d <= to.getDate(); d += 7) days.push(d); return days.join(", "); };
const asked = new URLSearchParams(location.search).get("view"); // 카카오톡에서 인터넷 창으로 옮겨 온 경우
let view = /^([1-9]|1[0-2]|1년 전체|총회행사|전도집회|회별|부서별)$/.test(asked) ? asked : String(new Date().getFullYear() === 2027 ? new Date().getMonth() + 1 : 1); // 연간일정에서 고른 칸: 달("1"~"12") · "1년 전체" · 구분("총회행사" …)

/* ── 휴대폰 캘린더에 넣기 (캘린더 파일은 make-ics.js 가 만든다) ── */
const UA = navigator.userAgent;
const KAKAO = /KAKAOTALK/i.test(UA), ANDROID = /Android/.test(UA), IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const CAL = { "총회행사": "assembly", "전도집회": "gospel", "회별": "groups", "부서별": "depts" };
let oneByOne = false; // 안드로이드: 줄마다 「구글 캘린더에 넣기」를 보인다
const calendar = (kind) => {
  const what = kind ? `${kind} 일정` : "1년 일정 모두", url = new URL(`cal/${CAL[kind] || "all"}.ics`, location.href);
  if (KAKAO) {
    const here = new URL(location.href);
    here.search = `?view=${encodeURIComponent(view)}`;
    return `<div class="cal"><a class="add" href="kakaotalk://web/openExternal?url=${encodeURIComponent(here.href)}">캘린더에 넣으러 가기</a>
      <p>카카오톡 안에서는 넣을 수 없습니다.</p>
      <p>위를 누르면 인터넷 창이 열립니다.<br>거기서 다시 눌러 주세요.</p></div>`;
  }
  if (IOS) return `<div class="cal"><a class="add" href="${url.href.replace(/^https?:/, "webcal:")}">${what} 캘린더에 넣기</a>
    <p>뜨는 창에서 <b>구독</b>이나 <b>추가</b>를 누르세요.</p>
    <p>일정이 바뀌면 하루쯤 뒤<br>캘린더도 따라 바뀝니다.</p>
    <p>창이 안 뜨면 <a href="${url.href}">파일로 넣기</a></p></div>`;
  return `<div class="cal"><a class="add" href="${url.href}" download="고창교회 2027 ${kind || "연간일정"}.ics">${what} ${ANDROID ? "캘린더에 넣기" : "캘린더 파일 받기"}</a>${ANDROID ? `
    <p>받은 파일을 열어 <b>삼성 캘린더</b>를 고르고<br><b>추가</b>를 누르세요.</p>
    <p>파일은 <b>내 파일 › 다운로드</b>에도 있습니다.</p>
    <p>일정이 바뀌면 먼저 넣은 일정을<br>지우고 다시 넣어 주세요.</p>
    <p>${oneByOne ? "위 일정마다 단추가 생겼습니다." : "안 되면"} <button type="button" data-one aria-pressed="${oneByOne}">${oneByOne ? "닫기" : "구글 캘린더에 하나씩 넣기"}</button></p>` : ""}</div>`;
};
// 일정 하나를 구글 캘린더에 넣는 주소
const google = (from, to, name, more, weekly) => {
  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const after = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(plain(more ? `${name} (${more})` : name))
    + `&dates=${ymd(from)}/${ymd(after(weekly ? from : to))}` + (weekly ? "&recur=" + encodeURIComponent(`RRULE:FREQ=WEEKLY;UNTIL=${ymd(to)}`) : "");
};

/* ── 내용 묶음 ── */
const BLOCKS = {
  list: (items) => `<ul class="list">${items.map((it) => {
    const { t, sub } = typeof it === "string" ? { t: it } : it;
    return `<li>${rich(t)}${sub ? `<ul class="sub">${sub.map((s) => `<li>${rich(s)}</li>`).join("")}</ul>` : ""}</li>`;
  }).join("")}</ul>`,
  facts: (rows) => `<dl class="facts">${rows.map(([k, v]) =>
    `<div><dt>${esc(k)}</dt>${[].concat(v).map((x) => `<dd>${rich(x)}</dd>`).join("")}</div>`).join("")}</dl>`,
  times: (rows) => `<ol class="times">${rows.map(([from, to, what, who]) =>
    `<li style="--min:${minutes(to) - minutes(from)}"><div class="t">${from}<span>${minutes(to) - minutes(from)}분</span></div><div><div class="w">${rich(what)}</div>${who ? `<div class="p">${esc(who)}</div>` : ""}</div></li>`).join("")}</ol>`,
  flow: (rows) => `<ul class="flow">${rows.map(([k, ...who]) =>
    `<li><div class="k">${esc(k)}</div><ol>${who.map((w) => `<li>${esc(w)}</li>`).join("")}</ol></li>`).join("")}</ul>`,
  bars: ({ rows, unit }) => {
    const max = Math.max(...rows.map((r) => r[1]));
    return `<div class="bars">${rows.map(([k, n]) => `<p>${esc(k)}</p><div class="bar" style="width:${(n / max) * 100}%">${n}${unit}</div>`).join("")}</div>`;
  },
  verse: ([text, from]) => `<blockquote class="verse"><p>${esc(text)}</p>${from ? `<cite>${esc(from)}</cite>` : ""}</blockquote>`,
  para: (s) => `<p class="para">${rich(s)}</p>`,
  note: (s) => `<p class="note">${rich(s)}</p>`,
  head: (s) => `<h3>${esc(s)}</h3>`,
  // 묶음마다 제목 줄이 있는 표 (경조사비)
  chart: ({ head, groups }) => `<table class="chart"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>${groups.map((g) =>
    `<tbody><tr><th scope="colgroup" colspan="${head.length}" class="group">${esc(g.head)}</th></tr>${g.rows.map((r) => typeof r === "string" ? `<tr><td colspan="${head.length}" class="memo">${rich(r)}</td></tr>` :
      `<tr><th scope="row">${rich(r[0]).replace("\n", "<span>")}${r[0].includes("\n") ? "</span>" : ""}</th>${r.slice(1).map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody>`).join("")}</table>`,
  // 연간일정: 달을 누르면 그 달만, 「1년 전체」와 구분은 달마다 이어서. 두 달에 걸친 일정은 달을 골랐을 때 양쪽에 나온다
  year: (rows) => {
    const kinds = ["총회행사", "전도집회", "회별", "부서별", "봉사회", "어머니회", "은빛장년회", "청년회"], only = kinds.includes(view), one = Number(view);
    const list = (m) => rows.filter(([kind]) => !only || [].concat(kind).includes(view)).map(([kinds, when, name, more]) => {
      const kind = [].concat(kinds)[0]; // 구분이 둘이면 앞의 것을 적는다
      const { from, to, week, sundays } = span(when), next = new Date(2027, m, 1), first = m === 1 ? 0 : new Date(2027, m - 1, 1);
      if (from >= next || to < first || (!one && from < first)) return "";
      const day = (d) => d.getDate(); // 두 달에 걸쳐도 월은 적지 않고 날짜만
      const single = +from === +to, w = (d) => "일월화수목금토"[d.getDay()];
      return `<li class="${/(집회|수양회)$/.test(name) && !/교회 전도집회$/.test(name) ? "rally" : ""}${name === "구역집회" ? " area" : ""}${week ? " week" : ""}"><div class="t">${sundays ? "<i>매 주일</i>" : `<i>${day(from)}</i>${single ? "" : ` <i>~ ${day(to)}</i>`}`}<span>${sundays ? everyWeek(from, to) : week ? "이 주간" : single ? `${w(from)}요일` : `${w(from)} ~ ${w(to)}`}</span></div><div><div class="w">${esc(tie(name))}</div>${only && !more ? "" : `<div class="p">${only ? esc(more) : esc(kind) + (more ? ` (${esc(more)})` : "")}</div>`}${oneByOne && ANDROID ? `<a class="one" href="${google(from, to, name, more, sundays).replace(/&/g, "&amp;")}" target="_blank" rel="noopener">구글 캘린더에 넣기</a>` : ""}</div></li>`;
    }).join("");
    const table = (items) => `<ol class="times plan">${items}</ol>`;
    const all = Array.from({ length: 12 }, (_, i) => i + 1);
    const button = (v, text = v) => `<button type="button" data-view="${v}" aria-pressed="${String(v) === view}"${kinds.includes(v) ? ' class="kind"' : ""}>${text}</button>`;
    return `<div class="board months">${button("1년 전체")}${all.map((m) => button(m, `${m}월`)).join("")}${kinds.map((k) => button(k)).join("")}</div>
      ${one ? table(list(one)) : all.map((m) => [m, list(m)]).filter(([, items]) => items).map(([m, items]) => `<h3>${m}월</h3>${table(items)}`).join("")}
      ${calendar(only ? view : "")}`;
  },
  qr: ([img, url]) => `<img class="qr" src="${img}" alt="${url} QR 코드" width="240" height="240">
    <p class="note">다른 분 휴대폰 카메라로 찍으면 열립니다.</p><a class="line" href="${url}">${url.replace("https://", "")} 열기</a>`,
};
const body = (id) => PAGES[id].body.map((b) => { const k = Object.keys(b)[0]; return BLOCKS[k](b[k]); }).join("");

// 금액만 있는 내용 여럿은 표 하나로 모은다 (경조사비)
const moneyTable = (ids) => {
  const cols = ids.map((id) => PAGES[id].body[0].money);
  return `<p class="note unit">단위 만원</p><table><thead><tr><td></td>${ids.map((id) => `<th scope="col">${esc(label(id)).replace(/(결혼|사망|심방)$/, "<br>$1")}</th>`).join("")}</tr></thead>
    <tbody>${cols[0].map(([who], r) => `<tr><th scope="row">${esc(who)}</th>${cols.map((c) => `<td>${c[r][1] ?? `<span>없음</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table>${
    ids.map((id) => PAGES[id].body.slice(1).map((b) => BLOCKS.note(b.note)).join("")).join("")}`;
};

/* ── 종이 한 쪽씩 차례대로 ── */
// 고르는 칸 하나 = { key, name, title, html }
const row = (id) => ({ key: id, name: label(id), title: PAGES[id].title, html: () => body(id) });
const rowsOf = (g) => {
  const money = g.to.filter((id) => PAGES[id].body[0].money);
  const rest = g.to.filter((id) => !money.includes(id)).map(row);
  return money.length ? [{ key: g.head, name: g.head, title: g.head, html: () => moneyTable(money) }, ...rest] : rest;
};
const LEAVES = [{ kind: "cover", name: "표지" }];
PARTS.forEach((part, p) => {
  part.at = LEAVES.length;
  const front = part.title && { kind: "front", part: p, name: part.title, lines: [] };
  if (front) LEAVES.push(front);
  for (const { id, split } of part.leaves) {
    front && !split && front.lines.push([PAGES[id].title, LEAVES.length]);
    if (!PAGES[id].body[0].menu) { LEAVES.push({ kind: "text", part: p, name: PAGES[id].title, id }); continue; }
    for (const groups of split ? menu(id).map((g) => [g]) : [menu(id)]) {
      const title = split ? groups[0].head : PAGES[id].title;
      if (split) front.lines.push([title, LEAVES.length]);
      LEAVES.push({ kind: "pick", part: p, name: PAGES[id].title, title, groups: groups.map((g) => ({ head: split ? "" : g.head, side: g.side, rows: rowsOf(g) })) });
    }
  }
});
for (const id of ["links", "install"]) LEAVES.push({ kind: "pick", name: PAGES[id].title, title: PAGES[id].title, groups: [{ head: "", rows: menu(id)[0].to.map(row) }] });
const LINKS = LEAVES.length - 2;

// 쪽마다 골라 둔 칸. 첫 칸을 골라 둔다. 직분은 지난번에 고른 것, 홈 화면 안내는 쓰는 휴대폰
const open = LEAVES.map((l) => l.kind === "pick" ? l.groups[0].rows[0].key : null);
const MINE = LEAVES.findIndex((l) => l.title === PAGES.roles.title);
open[MINE] = menu("roles").some((g) => g.to.includes(store.get("role"))) ? store.get("role") : null;
open[LEAVES.length - 1] = /iPhone|iPad/.test(navigator.userAgent) ? "i-ios" : /Android/.test(navigator.userAgent) ? "i-android" : null;
let at = 0;

const cell = (n, r, wide) => `<button type="button" data-row="${esc(r.key)}" aria-pressed="${open[n] === r.key}"${wide ? ' class="wide"' : ""}>${esc(tie(r.name))}</button>`;
const short = (r) => r && plain(r.name).replace(/\s/g, "").length <= 7;
// 두 칸씩 놓는다. 이름이 길거나 짝이 없는 칸은 한 줄을 다 쓴다
const cells = (n, rows) => {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const pair = short(rows[i]) && short(rows[i + 1]);
    out.push(cell(n, rows[i], !pair));
    if (pair) out.push(cell(n, rows[++i]));
  }
  return out.join("");
};
const titled = (g) => g.head && !g.rows.some((r) => r.key === g.head); // 묶음 이름이 칸 이름과 같으면 적지 않는다
const chosen = (n) => LEAVES[n].groups.flatMap((g) => g.rows).find((r) => r.key === open[n]);
// 고를 것이 하나뿐인 「일정」은 고르는 칸 없이 바로 보인다
const lone = (n) => LEAVES[n].part === 0 && LEAVES[n].groups.flatMap((g) => g.rows).length === 1;
const reading = (n) => {
  const now = chosen(n);
  if (now && lone(n)) return now.html();
  return now ? `<h2>${esc(now.title)}</h2>${now.html()}` : `<p class="hint">${n === MINE ? "직분을 누르면 맡은 일이 여기에 나옵니다." : "쓰시는 휴대폰을 누르세요."}</p>`;
};
const board = (n) => {
  const { groups } = LEAVES[n];
  const sideBySide = groups.length === 2 && groups.every((g) => g.head && g.rows.length === groups[0].rows.length && g.rows.every(short));
  if (sideBySide) return groups.map((g) => `<p>${esc(g.head)}</p>`).join("") + groups[0].rows.map((r, i) => cell(n, r) + cell(n, groups[1].rows[i])).join("");
  // side: 두 묶음을 왼쪽 · 오른쪽 칸으로 (구역 / 조). to 는 한 줄씩 왼쪽, 오른쪽 순서
  const pairs = (g) => g.side.map((h) => `<p>${esc(h)}</p>`).join("") + g.rows.map((r) => cell(n, r)).join("");
  if (groups.some(titled)) return groups.map((g) => g.side ? pairs(g) : (titled(g) ? `<p class="wide">${esc(g.head)}</p>` : "") + cells(n, g.rows)).join("");
  return cells(n, groups.flatMap((g) => g.rows));
};
const isVerse = (n) => LEAVES[n].kind === "pick" && !!PAGES[open[n]]?.body[0].verse;

const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const h1 = (t) => `<h1 tabindex="-1"${plain(t).length > 10 ? ' class="long"' : ""}>${esc(t)}</h1>`;
const LEAF = {
  cover: () => `<img src="symbol.png" alt="" width="580" height="555">
    <h1 tabindex="-1"><span>${esc(BOOK.title[0])}</span> ${esc(BOOK.title[1])}</h1>
    <button type="button" class="cta" data-go="${MINE}">내 직분 보기</button>
    <div class="foot"><div>${installed ? "" : `<button type="button" class="line" data-go="${LEAVES.length - 1}">홈 화면에 두고 보기</button>`}
    <button type="button" class="line" data-go="${LINKS}">성도주소록과 소식지</button></div>
    <p class="draft">${esc(BOOK.draft || BOOK.asOf)}</p></div>`,
  front: (l) => `<h1 tabindex="-1">${esc(l.name)}</h1><ol class="contents">${l.lines.map(([t, n]) =>
    `<li><button type="button" data-go="${n}"><span class="no">${n + 1}</span><span>${esc(t)}</span></button></li>`).join("")}</ol>`,
  text: (l) => `${h1(l.name)}${body(l.id)}`,
  pick: (l, n) => `${h1(lone(n) ? chosen(n).title : l.title)}${lone(n) ? "" : `<div class="board">${board(n)}</div>`}<div class="read" aria-live="polite">${reading(n)}</div>`,
};

app.innerHTML = `<div class="book">
  <main>${LEAVES.map((l, n) => `<article class="leaf leaf-${l.kind}${isVerse(n) ? " leaf-verse" : ""}">${LEAF[l.kind](l, n)}</article>`).join("")}</main>
  <nav class="tabs" aria-label="견출지">
    <button type="button" class="home" data-go="0" aria-label="표지"><img src="symbol.png" alt="" width="580" height="555"></button>
    ${PARTS.map((p) => `<button type="button" data-go="${p.at}">${esc(p.tab)}</button>`).join("")}
  </nav>
  <p class="now" aria-hidden="true" hidden></p>
  <button type="button" class="more" data-more></button>
  <div class="turn"><button type="button" data-turn="-1">이전 쪽</button><div class="mid"><button type="button" data-size></button><p aria-live="polite"></p></div><button type="button" data-turn="1">다음 쪽</button></div>
</div>`;

const paper = app.querySelector("main");
const leaves = [...paper.children];
const [prev, next] = app.querySelectorAll("[data-turn]");
const tabs = [...app.querySelectorAll(".tabs button")];
const more = app.querySelector("[data-more]");
const now = app.querySelector(".now");
const sizer = app.querySelector("[data-size]");

/* ── 넘기기 ── */
function paint() {
  const { kind } = LEAVES[at];
  app.firstChild.dataset.ground = kind === "cover" || kind === "front" ? "cover" : isVerse(at) ? "verse" : "paper";
  showMore();
}
// 글이 종이보다 길 때만: 아래가 남았으면 「아래에 더」, 다 읽었으면 「위로」
function showMore() {
  const { kind, title, name } = LEAVES[at], pick = kind === "pick" && chosen(at);
  now.hidden = (kind !== "pick" && kind !== "text") || leaves[at].scrollTop < leaves[at].querySelector("h1").offsetHeight * 0.8;
  now.innerHTML = pick ? `${esc(title)} <b>${esc(pick.name)}</b>` : `<b>${esc(title || name)}</b>`;
  const leaf = leaves[at], last = leaf.querySelector(".read > :last-child") || leaf.lastElementChild;
  more.hidden = last.getBoundingClientRect().bottom - leaf.getBoundingClientRect().top + leaf.scrollTop <= leaf.clientHeight;
  const end = leaf.scrollHeight - leaf.scrollTop - leaf.clientHeight < 8;
  more.dataset.more = end ? "up" : "down";
  more.textContent = !end ? "아래에 더 있습니다" : LEAVES[at].kind === "pick" ? "위로 가서 다른 칸 고르기" : "맨 위로";
}
function mark(n) {
  at = n;
  const { part, kind } = LEAVES[n];
  leaves.forEach((el, i) => { el.inert = i !== n; });
  tabs.forEach((t, i) => t.setAttribute("aria-current", i === 0 ? kind === "cover" : part === i - 1));
  app.querySelector(".mid p").textContent = `${n + 1} / ${LEAVES.length}`;
  prev.disabled = n === 0;
  next.disabled = n === LEAVES.length - 1;
  paint();
  try { history.replaceState(null, "", `#${n + 1}`); } catch {} // 새로 열거나 「뒤로」 가도 보던 쪽이 나오게
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function turn(n, smooth) {
  paper.scrollTo({ left: n * paper.clientWidth, behavior: smooth && !calm() ? "smooth" : "instant" });
  mark(n);
}
// 견출지 · 차례로 건너뛸 때는 보던 자리를 남겨, 휴대폰의 「뒤로」로 돌아올 수 있게 한다
function jump(n) {
  leaves[n].scrollTop = 0;
  location.hash = n + 1;
  turn(n);
  leaves[n].querySelector("h1").focus({ preventScroll: true });
}
const fromHash = () => { const n = Number(location.hash.slice(1)) - 1; return LEAVES[n] ? n : 0; };

let settle;
paper.addEventListener("scroll", () => {
  clearTimeout(settle);
  settle = setTimeout(() => { const n = Math.round(paper.scrollLeft / paper.clientWidth); if (n !== at) mark(n); }, 100);
});
leaves.forEach((l) => l.addEventListener("scroll", showMore, { passive: true }));
addEventListener("hashchange", () => { if (fromHash() !== at) turn(fromHash()); });
addEventListener("resize", () => turn(at));

/* ── 글자 크기 ── */
function setSize(n) {
  document.documentElement.dataset.size = n;
  sizer.textContent = ["글자 크게", "글자 더 크게", "글자 보통"][n];
  sizer.setAttribute("aria-label", `글자 크기 바꾸기, 지금 ${SIZES[n]}`);
}

app.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const leaf = leaves[at];
  const { go, turn: step, row: key, view: v } = b.dataset;
  if (go) jump(Number(go));
  if (b.matches("[data-one]")) {
    oneByOne = !oneByOne;
    leaf.querySelector(".read").innerHTML = reading(at);
    leaf.querySelector("[data-one]").focus({ preventScroll: true });
    showMore();
  }
  if (v) {
    view = v;
    leaf.querySelector(".read").innerHTML = reading(at);
    leaf.querySelector(`[data-view="${v}"]`).focus({ preventScroll: true });
    showMore();
  }
  if (step) {
    leaves[at + Number(step)].scrollTop = 0;
    turn(at + Number(step), true);
    if (b.disabled) (b === next ? prev : next).focus();
  }
  if (b === more) leaf.scrollTo({ top: more.dataset.more === "up" ? 0 : leaf.scrollTop + leaf.clientHeight * 0.75, behavior: calm() ? "instant" : "smooth" });
  if (b === sizer) {
    const size = (Number(document.documentElement.dataset.size) + 1) % SIZES.length;
    const place = leaf.scrollTop / leaf.scrollHeight;
    setSize(size);
    store.set("size", size);
    leaf.scrollTop = place * leaf.scrollHeight; // 읽던 자리를 지킨다
    showMore();
  }
  if (key) {
    open[at] = key;
    if (at === MINE) store.set("role", key);
    leaf.querySelectorAll("[data-row]").forEach((c) => c.setAttribute("aria-pressed", c === b));
    const read = leaf.querySelector(".read");
    read.innerHTML = reading(at);
    leaf.classList.toggle("leaf-verse", isVerse(at));
    // 고른 내용이 화면 아래쪽에 걸리면 읽기 좋은 높이까지만 올린다
    const gap = read.getBoundingClientRect().top - leaf.getBoundingClientRect().top - leaf.clientHeight * 0.4;
    if (gap > 0) leaf.scrollTop += gap;
    paint();
  }
});

// 처음에는 아이폰 설정의 글자 크기를 따르고, 한 번 바꾸면 그것을 기억한다
let size = 0;
if (CSS.supports("font", "-apple-system-body")) {
  const root = document.documentElement;
  root.style.font = "-apple-system-body";
  const px = parseFloat(getComputedStyle(root).fontSize);
  root.style.font = "";
  size = px >= 23 ? 2 : px >= 19 ? 1 : 0;
}
setSize(Number(store.get("size") ?? size));
turn(fromHash());
if (asked) leaves[at].querySelector('[data-row="year-plan"]')?.click();
document.fonts.ready.then(showMore);
// 홈 화면에 켜 둔 채 한 시간 넘게 지나 돌아오면 새 내용을 받는다
let left = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) left = Date.now();
  else if (Date.now() - left > 60 * 60 * 1000) location.reload();
});
// 한 번 열어 본 휴대폰에서는 인터넷이 안 되어도 열리게
if (location.protocol === "https:") navigator.serviceWorker?.register("sw.js");
