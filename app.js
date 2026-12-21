'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';

const SITES = {
  mrblog: { name: '미블', all: 'https://www.mrblog.net/campaigns', partial: true },
  '4blog': { name: '포블로그', all: 'https://4blog.net/list/all', none: true },
  chvu: { name: '체험뷰', all: 'https://chvu.co.kr/campaign', none: true },
  reviewnote: { name: '리뷰노트', all: 'https://www.reviewnote.co.kr/campaigns', partial: true },
  revu: { name: '레뷰', all: 'https://www.revu.net/', partial: true },
  gangnam: { name: '강남맛집', all: 'https://xn--939au0g4vj8sq.net/cp/' },
  gaboja: { name: '가보자체험단', all: 'https://xn--o39a04kpnjo4k9hgflp.com/cmp/', partial: true },
  cometoplay: { name: '놀러와체험단', all: 'https://www.cometoplay.kr/' },
  dinnerqueen: { name: '디너의여왕', all: 'https://dinnerqueen.net/taste' },
  etc: { name: '기타' },
};
// GitHub에 올리는 웹용: 모은 목록 없이 바로가기, 내 체험단, 캘린더만 쓴다
const WEB = document.documentElement.dataset.mode === 'web';
const siteName = s => (SITES[s] || SITES.etc).name;
const STATUS = ['찜', '신청', '당첨', '체험완료', '리뷰완료', '미선정'];

/* ---------- 날짜 ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const daysTo = s => Math.round((parse(s) - parse(today())) / 864e5);
const ddayText = n => n === 0 ? '오늘' : n > 0 ? `D-${n}` : `${-n}일 지남`;
const md = s => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})`; };

/* ---------- 목록 정리: 사이트마다 다른 지역·유형 표기를 하나로 ---------- */
const SIDO = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const LONG = { 충청북: '충북', 충청남: '충남', 전라북: '전북', 전라남: '전남', 경상북: '경북', 경상남: '경남' };
// '광주'는 경기 광주시와 광주광역시가 겹치므로 시·도 이름이 앞에 있을 때만 구분된다
const CITY = {
  서울: '강남 강동 강북 강서 관악 광진 구로 금천 노원 도봉 동대문 동작 마포 서대문 서초 성동 성북 송파 양천 영등포 용산 은평 종로 중랑 홍대 잠실 건대 성수 신촌 이태원 문래 목동 압구정 명동 여의도 마곡 신림 사당',
  경기: '수원 성남 고양 용인 부천 안산 안양 남양주 화성 평택 의정부 시흥 파주 김포 광명 군포 이천 오산 하남 양주 구리 안성 포천 의왕 여주 양평 동두천 과천 가평 연천 분당 판교 일산 동탄 광교',
  인천: '부평 송도 청라 연수 계양 미추홀 남동구 검단 강화', 부산: '해운대 서면 광안리 기장 사하 동래 수영구 연제 금정', 대구: '수성구 달서 동성로 달성', 대전: '유성 둔산 대덕',
  강원: '춘천 원주 강릉 속초 동해 삼척 태백 홍천 평창 양양 정선', 충북: '청주 충주 제천 진천 음성', 충남: '천안 아산 서산 당진 공주 논산 보령 홍성 태안 계룡',
  전북: '전주 군산 익산 정읍 남원 김제 완주', 전남: '여수 순천 목포 광양 나주 무안 완도 담양', 경북: '포항 구미 경산 경주 안동 김천 영주 칠곡 상주시', 경남: '창원 김해 진주 양산 거제 통영 사천 밀양 마산 진해', 제주: '서귀포 애월',
};
const CITY_LIST = Object.entries(CITY).flatMap(([s, v]) => v.split(' ').map(c => [c, s]));
function findRegion(item) {
  const tags = (item.title.match(/\[[^\]]*\]/g) || []).slice(0, 3).join(' ');
  let t = `${item.region} ${tags}`;
  for (const k in LONG) t = t.replaceAll(k, LONG[k]);
  let best = null, at = 1e9;
  for (const s of SIDO) { const i = t.indexOf(s); if (i >= 0 && i < at) { best = s; at = i; } }
  return best || (CITY_LIST.find(([c]) => t.includes(c)) || [])[1] || '';
}
function findType(item, sido) {
  if (/기자단/.test(item.title)) return '기자단';
  if (/\[전국\]/.test(item.title) && item.type !== '기자단') return '배송형';
  return item.type || (sido ? '방문형' : '기타');
}

const DATA = window.CAMPAIGN_DATA || { items: [], status: {} };
const items = DATA.items.map(i => {
  const sido = findRegion(i);
  return { ...i, key: `${i.site}:${i.id}`, sido, type: findType(i, sido), ratio: i.recruit && i.applied != null ? i.applied / i.recruit : null,
    hay: `${i.title} ${i.offer} ${i.region} ${sido}`.toLowerCase() };
});
const byKey = new Map(items.map(i => [i.key, i]));

/* ---------- 내 기록 ---------- */
const STORE = 'chehumdan.entries.v1';
let mine = [];
try { mine = JSON.parse(localStorage.getItem(STORE)) || []; } catch { mine = []; }
const save = () => { localStorage.setItem(STORE, JSON.stringify(mine)); $('#mineCount').textContent = mine.filter(m => !['리뷰완료', '미선정'].includes(m.status)).length || ''; };
const entry = key => mine.find(m => m.key === key);
const makeEntry = (i, status) => ({ key: i.key, site: i.site, title: i.title, offer: i.offer, url: i.url, deadline: i.deadline || '', review: i.reviewEnd || '', visit: '', time: '', memo: '', status });

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

/* ---------- 모아보기 ---------- */
let site = '', shown = 60;
function options(el, label, values) { el.innerHTML = `<option value="">${label}</option>` + values.map(v => `<option>${esc(v)}</option>`).join(''); }
const uniq = f => [...new Set(items.map(f))].filter(Boolean);
options($('#fRegion'), '전체 지역', SIDO.filter(s => items.some(i => i.sido === s)));
options($('#fType'), '전체 유형', uniq(i => i.type).sort());
options($('#fChannel'), '전체 채널', uniq(i => i.channel).sort());

function filtered() {
  const words = $('#q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const r = $('#fRegion').value, t = $('#fType').value, c = $('#fChannel').value, hide = $('#fHide').checked, now = today();
  return items.filter(i => (!i.deadline || i.deadline >= now) && (!r || i.sido === r) && (!t || i.type === t) && (!c || i.channel === c)
    && (!hide || !entry(i.key)) && words.every(w => i.hay.includes(w)));
}
// 마감일을 모르는 '마감 임박'은 오늘·내일 사이로 본다
const dueKey = i => i.deadline || (i.soon ? today() + 'z' : '9999');
const SORT = {
  deadline: (a, b) => dueKey(a).localeCompare(dueKey(b)) || (a.ratio ?? 1e9) - (b.ratio ?? 1e9),
  ratio: (a, b) => (a.ratio ?? 1e9) - (b.ratio ?? 1e9) || dueKey(a).localeCompare(dueKey(b)),
  recruit: (a, b) => (b.recruit || 0) - (a.recruit || 0),
  point: (a, b) => (b.point || 0) - (a.point || 0) || dueKey(a).localeCompare(dueKey(b)),
};
function card(i) {
  const e = entry(i.key), n = i.deadline ? daysTo(i.deadline) : null;
  const opens = i.openAt && i.openAt > today();
  const label = opens ? `${md(i.openAt)} 오픈` : n === null ? (i.soon ? '마감 임박' : '') : n === 0 ? '오늘 마감' : `D-${n}`;
  const ratio = i.ratio === null ? '' : ` · <b class="${i.ratio <= 1 ? 'low' : ''}">${i.ratio < 10 ? i.ratio.toFixed(1) : Math.round(i.ratio)}:1</b>`;
  return `<article class="card" data-key="${esc(i.key)}">
    <a class="pic" href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><img src="${esc(safeUrl(i.img))}" alt="" loading="lazy" referrerpolicy="no-referrer">${label ? `<span class="dday ${!opens && (i.soon || (n !== null && n <= 1)) ? 'hot' : ''}">${label}</span>` : ''}</a>
    <div class="body">
      <p class="meta"><b>${esc(siteName(i.site))}</b> · ${esc(i.type)} · ${esc(i.channel)}</p>
      <h3><a href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener noreferrer">${esc(i.region && !i.title.startsWith('[') ? `[${i.region}] ${i.title}` : i.title)}</a></h3>
      <p class="offer">${esc(i.offer)}</p>
      <p class="rate num">${i.applied == null ? '신청자 비공개' : `신청 ${i.applied.toLocaleString()}`} / 모집 ${i.recruit ?? '?'}${ratio}${i.point ? ` <span class="pt">+${i.point.toLocaleString()}P</span>` : ''}</p>
    </div>
    <div class="acts">
      <button data-act="찜" class="${e?.status === '찜' ? 'on' : ''}" aria-pressed="${e?.status === '찜'}">찜</button>
      <button data-act="신청" class="${e && e.status !== '찜' ? 'on' : ''}" aria-pressed="${!!e && e.status !== '찜'}">${e && !['찜', '신청'].includes(e.status) ? esc(e.status) : '신청함'}</button>
    </div></article>`;
}
function renderBrowse() {
  const base = filtered(), counts = {};
  base.forEach(i => counts[i.site] = (counts[i.site] || 0) + 1);
  $('#siteChips').innerHTML = `<button class="chip" data-site="" aria-pressed="${!site}">전체<span class="num">${base.length}</span></button>` +
    Object.keys(SITES).filter(s => s !== 'etc' && !SITES[s].none).map(s => `<button class="chip" data-site="${s}" aria-pressed="${site === s}">${SITES[s].name}<span class="num">${counts[s] || 0}</span></button>`).join('');
  const list = base.filter(i => !site || i.site === site).sort(SORT[$('#fSort').value]);
  $('#count').textContent = list.length ? `${list.length.toLocaleString()}개` : items.length ? '조건에 맞는 체험단이 없어요. 지역이나 검색어를 바꿔 보세요.' : '아직 모은 목록이 없어요. "체험단 모아 열기" 파일을 더블클릭하면 목록을 가져와요.';
  $('#grid').innerHTML = list.slice(0, shown).map(card).join('');
  $('#more').hidden = list.length <= shown;
}
function renderNote() {
  const link = s => `<a href="${SITES[s].all}" target="_blank" rel="noopener noreferrer">${SITES[s].name} 전체 보기 ↗</a>`;
  const failed = Object.entries(DATA.status || {}).filter(([, v]) => !v.ok);
  $('#siteNote').innerHTML = (failed.length ? `<p><b>이번에 못 가져온 사이트:</b> ${failed.map(([s, v]) => esc(siteName(s)) + (v.count ? ' (지난 목록 표시 중)' : '')).join(', ')}</p>` : '') +
    `<p>아래 사이트는 첫 화면에 공개된 일부만 보여요. 포블로그와 체험뷰는 자동 수집을 금지해서 사이트에서 보고 "직접 추가"로 등록해 주세요.</p>` +
    Object.keys(SITES).filter(s => SITES[s].partial || SITES[s].none).map(link).join('');
}
$('#siteChips').onclick = e => { const b = e.target.closest('[data-site]'); if (b) { site = b.dataset.site; shown = 60; renderBrowse(); } };
['#q', '#fRegion', '#fType', '#fChannel', '#fSort', '#fHide'].forEach(s => $(s).addEventListener('input', () => { shown = 60; renderBrowse(); }));
$('#more').onclick = () => { shown += 60; renderBrowse(); };
$('#grid').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
$('#grid').onclick = e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const cardEl = b.closest('.card'), key = cardEl.dataset.key, act = b.dataset.act, cur = entry(key);
  if (cur && !['찜', '신청'].includes(cur.status)) { openForm(cur); return; }
  if (cur && cur.status === act) { mine = mine.filter(m => m !== cur); toast(`${act} 취소했어요`); }
  else if (cur) { cur.status = act; toast(`${act}(으)로 바꿨어요`); }
  else { mine.push(makeEntry(byKey.get(key), act)); toast(act === '찜' ? '찜했어요' : '신청 목록에 넣었어요'); }
  save();
  cardEl.outerHTML = card(byKey.get(key));
  $(`#grid [data-key="${CSS.escape(key)}"] [data-act="${act}"]`)?.focus();
};

/* ---------- 내 체험단 ---------- */
const NEXT = { 찜: [['신청', '신청함']], 신청: [['당첨', '당첨됐어요'], ['미선정', '미선정']], 당첨: [['체험완료', '체험 완료']], 체험완료: [['리뷰완료', '리뷰 완료']], 리뷰완료: [], 미선정: [] };
function row(m, dueLabel, due) {
  const n = due ? daysTo(due) : null;
  const info = [siteName(m.site), m.visit && `방문 ${md(m.visit)} ${m.time}`, m.review && `리뷰 마감 ${md(m.review)}`].filter(Boolean).join(' · ');
  return `<div class="row" data-key="${esc(m.key)}">
    <div><span class="due ${n !== null && n <= 2 ? 'hot' : ''}">${n === null ? '날짜 미정' : ddayText(n)}</span>${dueLabel ? `<div class="meta">${dueLabel}</div>` : ''}</div>
    <div><button class="t" data-edit>${esc(m.title)}</button><div class="meta">${esc(info)}</div>${m.memo ? `<div class="memo">${esc(m.memo)}</div>` : ''}</div>
    <div class="do">${NEXT[m.status].map(([s, l]) => `<button class="btn ${s === '미선정' ? '' : 'primary'}" data-to="${s}">${l}</button>`).join('')}${safeUrl(m.url) ? `<a class="btn" href="${esc(safeUrl(m.url))}" target="_blank" rel="noopener noreferrer">캠페인 보기</a>` : ''}</div></div>`;
}
function events(m) {
  const out = [];
  if (m.visit && ['당첨', '체험완료', '리뷰완료'].includes(m.status)) out.push({ kind: 'visit', label: '방문', date: m.visit, m, done: m.status !== '당첨' });
  if (m.review && ['당첨', '체험완료', '리뷰완료'].includes(m.status)) out.push({ kind: 'review', label: '리뷰 마감', date: m.review, m, done: m.status === '리뷰완료' });
  if (m.deadline && m.status === '찜') out.push({ kind: 'apply', label: '신청 마감', date: m.deadline, m, done: false });
  return out;
}
function renderMine() {
  const todo = mine.flatMap(events).filter(e => !e.done && daysTo(e.date) <= 7 && !(e.kind === 'apply' && daysTo(e.date) < 0)).sort((a, b) => a.date.localeCompare(b.date));
  const noDate = mine.filter(m => m.status === '당첨' && !m.visit);
  $('#todo').innerHTML = todo.length || noDate.length
    ? `<div class="rows">${todo.map(e => row(e.m, e.label, e.date)).join('')}${noDate.filter(m => !todo.some(e => e.m === m)).map(m => row(m, '방문일 정하기', '')).join('')}</div>`
    : `<p class="empty">${mine.length ? '일주일 안에 챙길 일이 없어요.' : WEB ? '직접 추가를 눌러 신청했거나 당첨된 체험단을 등록해 보세요.' : '모아보기에서 찜하거나 신청함을 누르면 여기에 쌓여요.'}</p>`;
  const key = { 찜: 'deadline', 신청: 'deadline', 당첨: 'visit', 체험완료: 'review', 리뷰완료: 'review', 미선정: 'deadline' };
  const label = { 찜: '신청 마감', 신청: '신청 마감', 당첨: '방문', 체험완료: '리뷰 마감', 리뷰완료: '리뷰 마감', 미선정: '신청 마감' };
  $('#lists').innerHTML = ['당첨', '체험완료', '신청', '찜', '리뷰완료', '미선정'].map(s => {
    const l = mine.filter(m => m.status === s).sort((a, b) => (a[key[s]] || '9').localeCompare(b[key[s]] || '9'));
    return l.length ? `<div class="group"><h2>${s} <span class="num">${l.length}</span></h2><div class="rows">${l.map(m => row(m, label[s], m[key[s]])).join('')}</div></div>` : '';
  }).join('');
}
$('#mine').onclick = e => {
  const r = e.target.closest('.row'); if (!r) return;
  const m = entry(r.dataset.key), to = e.target.closest('[data-to]')?.dataset.to;
  if (to === '당첨') openForm(m, '당첨');
  else if (to) { m.status = to; save(); renderMine(); toast(`${to}(으)로 옮겼어요`); }
  else if (e.target.closest('[data-edit]')) openForm(m);
};
$('#add').onclick = () => openForm(null);

/* ---------- 입력 창 ---------- */
const form = $('#form'), F = form.elements;
F.site.innerHTML = Object.entries(SITES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
F.status.innerHTML = STATUS.map(s => `<option>${s}</option>`).join('');
const FIELDS = ['title', 'site', 'status', 'visit', 'time', 'review', 'deadline', 'offer', 'url', 'memo'];
let editing = null;
function openForm(m, status) {
  editing = m;
  $('#dlgTitle').textContent = status === '당첨' ? '당첨 축하해요! 일정을 적어 주세요' : m ? '체험단 수정' : '체험단 직접 추가';
  const v = m || { site: 'chvu', status: '당첨' };
  FIELDS.forEach(f => { F[f].value = v[f] || ''; });
  if (status) F.status.value = status;
  $('#del').hidden = !m;
  $('#dlg').showModal();
  if (status === '당첨') F.visit.focus();
}
// 캠페인 주소를 붙여 넣으면 어느 사이트인지 자동으로 고른다
F.url.addEventListener('input', () => {
  let host; try { host = new URL(F.url.value.trim()).hostname; } catch { return; }
  const hit = Object.keys(SITES).find(k => { if (!SITES[k].all) return false; const h = new URL(SITES[k].all).hostname.replace(/^www\./, ''); return host === h || host.endsWith('.' + h); });
  if (hit) F.site.value = hit;
});
form.onsubmit = () => {
  const v = Object.fromEntries(FIELDS.map(f => [f, F[f].value.trim()]));
  if (editing) Object.assign(editing, v); else mine.push({ key: `manual:${Date.now()}`, ...v });
  save(); render(); toast('저장했어요');
};
$('#cancel').onclick = () => $('#dlg').close();
$('#del').onclick = () => { if (!confirm(`"${editing.title}" 기록을 삭제할까요?`)) return; mine = mine.filter(m => m !== editing); save(); $('#dlg').close(); render(); toast('삭제했어요'); };

/* ---------- 캘린더 ---------- */
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
function renderCal() {
  $('#month').textContent = `${month.getFullYear()}년 ${month.getMonth() + 1}월`;
  const byDate = {};
  mine.flatMap(events).forEach(e => (byDate[e.date] ||= []).push(e));
  const start = new Date(month); start.setDate(1 - month.getDay());
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const cells = Math.ceil((month.getDay() + last.getDate()) / 7) * 7;
  let h = [...'일월화수목금토'].map(d => `<div class="dow">${d}</div>`).join('');
  for (let k = 0; k < cells; k++) {
    const d = new Date(start); d.setDate(start.getDate() + k); const s = iso(d);
    const evs = (byDate[s] || []).sort((a, b) => (a.m.time || '').localeCompare(b.m.time || ''));
    h += `<div class="day ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${d.getDay() === 0 ? 'sun' : ''} ${s === today() ? 'now' : ''}"><span class="d num">${d.getDate()}</span>${evs.map(e => `<button class="ev ${e.kind} ${e.done ? 'done' : ''}" data-key="${esc(e.m.key)}" title="${esc(`${e.label}: ${e.m.title}`)}">${e.kind === 'visit' && e.m.time ? e.m.time + ' ' : ''}${esc(e.m.title)}</button>`).join('')}</div>`;
  }
  $('#calGrid').innerHTML = h;
}
$('#calGrid').onclick = e => { const b = e.target.closest('[data-key]'); if (b) openForm(entry(b.dataset.key)); };
const move = n => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); renderCal(); };
$('#prev').onclick = () => move(-1);
$('#next').onclick = () => move(1);
$('#today').onclick = () => { month = new Date(new Date().getFullYear(), new Date().getMonth(), 1); renderCal(); };

/* ---------- 파일 저장 ---------- */
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const icsText = s => String(s || '').replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
// iCalendar 규격: 한 줄은 UTF-8 75바이트까지, 넘으면 다음 줄을 공백으로 시작
function fold(line) {
  const enc = new TextEncoder(); let out = '', n = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += ch; n += b; }
  return out;
}
function buildIcs() {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//chehumdan-moa//KO', 'CALSCALE:GREGORIAN'];
  mine.flatMap(events).filter(e => !e.done).forEach(e => {
    const d = e.date.replaceAll('-', '');
    L.push('BEGIN:VEVENT', `UID:${e.kind}-${e.m.key.replace(/[^\w-]/g, '-')}@chehumdan-moa`, `DTSTAMP:${stamp}`);
    if (e.kind === 'visit' && e.m.time) L.push(`DTSTART:${d}T${e.m.time.replace(':', '')}00`, 'DURATION:PT1H', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:체험단 방문', 'TRIGGER:-PT2H', 'END:VALARM');
    else { const x = parse(e.date); x.setDate(x.getDate() + 1); L.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${iso(x).replaceAll('-', '')}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e.label}`, 'TRIGGER:-PT15H', 'END:VALARM'); }
    L.push(`SUMMARY:${icsText(`[${e.label}] ${e.m.title}`)}`, `DESCRIPTION:${icsText([siteName(e.m.site), e.m.offer, e.m.memo, e.m.url].filter(Boolean).join('\n'))}`, 'END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
$('#ics').onclick = () => { if (!mine.flatMap(events).some(e => !e.done)) return toast('내보낼 일정이 없어요'); download('체험단일정.ics', buildIcs(), 'text/calendar'); };
$('#backup').onclick = () => download(`체험단백업-${today()}.json`, JSON.stringify(mine, null, 1), 'application/json');
$('#restore').onclick = () => $('#restoreFile').click();
$('#restoreFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const list = JSON.parse(await f.text());
    if (!Array.isArray(list) || !list.every(m => m && typeof m.key === 'string' && typeof m.title === 'string' && STATUS.includes(m.status))) throw 0;
    if (mine.length && !confirm(`지금 기록 ${mine.length}개를 백업 파일의 ${list.length}개로 바꿀까요?`)) return;
    mine = list; save(); render(); toast('백업을 불러왔어요');
  } catch { toast('체험단 백업 파일이 아니에요'); }
};

/* ---------- 화면 전환 ---------- */
let view = 'browse';
function renderLinks() {
  $('#linkList').innerHTML = Object.values(SITES).filter(s => s.all).map(s => `<a class="link" href="${s.all}" target="_blank" rel="noopener noreferrer">${s.name}<span aria-hidden="true">↗</span></a>`).join('');
}
function render() { ({ browse: renderBrowse, mine: renderMine, cal: renderCal, links: renderLinks })[view](); }
function show(v) {
  view = v;
  ['browse', 'mine', 'cal', 'links'].forEach(id => { $('#' + id).hidden = id !== v; });
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v));
  render(); scrollTo(0, 0);
}
$('nav').onclick = e => { const b = e.target.closest('[data-view]'); if (b) show(b.dataset.view); };
if (DATA.collectedAt) {
  const at = new Date(DATA.collectedAt), old = Date.now() - at > 864e5;
  $('#stamp').textContent = `${md(iso(at))} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} 기준${old ? ' (오래된 목록)' : ''}`;
  $('#stamp').classList.toggle('old', old);
}
save();
if (WEB) { $('[data-view=browse]').hidden = true; $('[data-view=links]').hidden = false; show('mine'); }
else { renderNote(); show('browse'); }
