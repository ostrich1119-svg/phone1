// ===== 手机外壳：锁屏 / 桌面分页 / 状态栏 / 控制中心 / App 窗口 =====

// 手机自己的界面状态（不进存档）：锁没锁、打开哪个 app、当前 tab、控制中心
const ui = { locked:true, pin:'', app:null, tab:'home', chatId:null, cc:false, page:0, dial:'', douyinIndex:0, dyLock:0, dyPersonId:null, photoId:null, thPostId:null, qqSongId:null, qqPlaying:false, qqBackTab:'me', amSongId:null, amPlaying:false, amBackTab:'home', amVolume:0.7, call:null, callPerson:null, mapSheet:true, callStart:0, callMuted:false, callSpeaker:false, banner:null, smsKey:null, kakaoChatId:null, wvCommunity:null };

const statusbar = light => `<div class="statusbar" style="color:${light ? '#fff' : '#111'}">
  <span>${fmtClock()}</span>
  <span class="icons">${statusIcons(light)}</span></div>`;

// 锁屏通知图标：按通知的 App 名匹配真图标（Bubble 粉泡泡、微信绿等），不拿字母/汉字占位
const NOTIF_APP_ALIASES = { ig:'instagram', 'apple music':'applemusic', 'qq':'qqmusic', '美团':'meituan', '相册':'photos', '美图':'meitu', 'b站':'bilibili', '通话':'phone', '短信':'sms' };
function notifIconHTML(n) {
  const key = String(n.app || '').trim().toLowerCase();
  const app = APPS.find(a => a.id === key || a.name.toLowerCase() === key) || appById(NOTIF_APP_ALIASES[key]);
  if (app?.img) return `<span class="notif-ic"><img src="${app.img}" alt="${esc(app.name)}"></span>`;
  // Safari / 没认出的 App：用铃铛图形，不显示首字母
  return `<span class="notif-ic notif-ic-fallback" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3a5 5 0 0 0-5 5v3.5L5.6 15a1 1 0 0 0 .9 1.5h11a1 1 0 0 0 .9-1.5L17 11.5V8a5 5 0 0 0-5-5Zm-2.2 15a2.3 2.3 0 0 0 4.4 0Z"/></svg></span>`;
}

// v79 锁屏天气组件与天气 App 共用同一份 state.weather，不再单独填一份对不上。
// 图标优先用天气 App 逐小时第一行的图标，没填再按天气状况推断。
function lockWeatherLines(w = {}) {
  const deg = v => {
    const t = String(v ?? '').trim();
    return t ? (t.endsWith('°') ? t : t + '°') : '';
  };
  const firstHourly = String(w.hourly || '').split('\n').find(Boolean) || '';
  const hourlyIcon = firstHourly.split(/\s+/).find(x => /\p{Extended_Pictographic}/u.test(x));
  const cond = String(w.cond || '').trim();
  const icon = hourlyIcon || (/雷/.test(cond) ? '⛈️' : /雪/.test(cond) ? '🌨️'
    : /雨/.test(cond) ? '🌧️' : /雾|霾/.test(cond) ? '🌫️'
    : /晴/.test(cond) && /云|阴/.test(cond) ? '⛅' : /晴/.test(cond) ? '☀️' : '☁️');
  const main = [icon, deg(w.temp)].filter(Boolean).join(' ');
  const placeCond = [String(w.city || '').trim(), cond].filter(Boolean).join(' · ');
  const hiLo = [w.hi !== '' && w.hi != null ? `最高 ${deg(w.hi)}` : '',
    w.lo !== '' && w.lo != null ? `最低 ${deg(w.lo)}` : ''].filter(Boolean).join('  ');
  return [main, placeCond, hiLo].filter(Boolean);
}

function pinHTML() {
  // iPhone 密码页：壁纸模糊压暗，顶部时间/灵动岛锁+面容ID，标题+圆点+带字母的数字键
  const pwLen = Math.max(4, String(state.phone.password || '').length || 4);
  const letters = { 2:'ABC', 3:'DEF', 4:'GHI', 5:'JKL', 6:'MNO', 7:'PQRS', 8:'TUV', 9:'WXYZ' };
  const keys = [1,2,3,4,5,6,7,8,9,'',0,''].map(k => k === '' ? '<span></span>'
    : `<button data-act="pin" data-k="${k}"><b>${k}</b>${letters[k] ? `<small>${letters[k]}</small>` : ''}</button>`).join('');
  return `<div class="lock pin-screen" style="background-image:url(${esc(wallpaperURL())})">
    <div class="pin-blur"></div>
    <div class="pin-status"><span>${fmtClock()}</span>
      <span class="pin-island"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1.5v10h-13V10H7Zm2.5 0h5V8a2.5 2.5 0 0 0-5 0v2Z"/></svg>
      <svg class="pin-faceid" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10h.01M15 10h.01M12 10v3h-1M9.5 16c.7.8 1.6 1.2 2.5 1.2s1.8-.4 2.5-1.2" fill="none" stroke-width="1.7" stroke-linecap="round"/></svg></span>
      <span class="icons">${statusIcons(true)}</span></div>
    <div class="pinpad">
      <div class="pin-title">向上轻扫使用面容 ID 或输入密码</div>
      <div class="dots${ui.pinShake ? ' shake' : ''}">${Array.from({ length: pwLen }, (_, i) =>
        `<i class="${i < ui.pin.length ? 'on' : ''}"></i>`).join('')}</div>
      <div class="keys">${keys}</div>
      <div class="pin-bottom"><span>紧急情况</span>
        <button data-act="${ui.pin.length ? 'pin-del' : 'pin-cancel'}">${ui.pin.length ? '删除' : '取消'}</button></div>
    </div>
    <div class="home-ind light" aria-hidden="true"></div>
  </div>`;
}

function lockHTML() {
  if (ui.pinMode) return pinHTML();
  const p = state.phone, d = fakeNow();
  const weekday = d.toLocaleDateString('zh-CN', { weekday:'short' }).replace('周', '周');
  const date = `${d.getMonth()+1}月${d.getDate()}日 ${weekday}`;
  const weatherLines = lockWeatherLines(state.weather || {});
  const notifs = `<div class="lock-notifs">${(p.lockNotifs || []).map(n => `
        <button class="notif" data-act="unlock">
          ${notifIconHTML(n)}
          <span class="notif-main"><span class="notif-top"><b>${esc(n.app || '通知')}</b><small>${fmtTime(n.time)}</small></span>
          <span class="notif-title">${esc(n.title || '')}</span>
          <span class="notif-text">${esc(n.text || '')}</span></span>
        </button>`).join('')}</div>`;
  return `<div class="lock" style="background-image:url(${esc(wallpaperURL())})">
    <div class="lock-status"><span class="carrier">${esc(p.carrier || '中国联通')}</span>
      <span class="icons">${statusIcons(true)}</span></div>
    <div class="date" style="color:${esc(p.lockTextColor || '#ffffff')}">${date} <span class="lock-sunset">☀</span></div>
    <div class="clock" style="color:${esc(p.lockTextColor || '#ffffff')}">${fmtClock()}</div>
    <div class="lock-widgets" style="color:${esc(p.lockTextColor || '#ffffff')}">
      <div class="lock-weather">${weatherLines.map((line, i) => `<span class="${i === 0 ? 'lw-main' : ''}">${esc(line)}</span>`).join('')}</div>
      <span class="lock-circle battery-ring" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M10.5 18.5h3"/></svg></span>
      <span class="lock-circle music-circle" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 9.2c4.7-1.5 9.3-1.5 14 0M5.8 12.8c4.2-1.3 8.2-1.3 12.4 0M6.7 16.2c3.5-1 7.1-1 10.6 0"/></svg></span>
    </div>
    ${notifs}
    <div class="lock-btns">
      <span aria-label="手电筒"><svg viewBox="0 0 24 24"><path d="M9 3h6l-.7 4H9.7L9 3Zm.7 4h4.6l-.5 3.2H10.2L9.7 7Zm.5 3.2h3.6l-.6 10.8h-2.4l-.6-10.8Z"/><circle cx="12" cy="15" r="1.3"/></svg></span>
      <span aria-label="相机"><svg viewBox="0 0 28 24"><path d="M9.5 3.5 11.2 1h5.6l1.7 2.5H24a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3v-13a3 3 0 0 1 3-3h5.5ZM14 19a5.2 5.2 0 1 0 0-10.4A5.2 5.2 0 0 0 14 19Zm0-2.2a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg></span>
    </div>
    <div class="home-ind light" aria-hidden="true"></div>
  </div>`;
}

/* 上滑解锁（照 iPhone）：锁屏上往上滑才进密码页/解锁，点按锁屏不再解锁。
   通知点按仍进解锁流程；密码页里上滑不重复触发。鼠标拖动同样有效，方便电脑上试。 */
let lockSwipeY = null;
function tryUnlockFromSwipe() {
  if (!ui.locked || ui.pinMode) return false;
  if (state.phone.password) { ui.pinMode = true; ui.pin = ''; ui.pinShake = false; }
  else { ui.locked = false; notifyTrigger('unlock'); }
  return true;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', e => {
    lockSwipeY = (ui.locked && !ui.pinMode && e.target.closest && e.target.closest('.lock')
      && !e.target.closest('.notif')) ? e.clientY : null;
  }, true);
  document.addEventListener('pointerup', e => {
    if (lockSwipeY == null) return;
    const dy = lockSwipeY - e.clientY;
    lockSwipeY = null;
    if (dy > 50 && tryUnlockFromSwipe()) {
      const phoneEl = document.getElementById('phone');
      if (phoneEl) renderPhone(phoneEl);
    }
  }, true);
}

function iconHTML(a, dock = false) {
  const badge = a.id === 'wechat' ? state.wechat.chats.reduce((s, c) => s + (c.dnd ? 0 : c.unread || 0), 0)
    : a.id === 'sms' ? (state.sms || []).filter(m => m.unread).length
    : a.id === 'phone' ? (state.calls || []).filter(c => c.kind === '未接' && !c.seen).length
    : (state.phone.appBadges?.[a.id] ?? 0);
  return `<button class="app-icon" data-act="open-app" data-id="${a.id}">
    <span class="tile" ${a.img ? '' : `style="background:${esc(a.color || '#8e8e93')}"`}>${a.img ? `<img src="${a.img}" alt="">` : esc(a.icon || '📱')}</span>${dock ? '' : `<span class="app-label">${esc(appDisplayName(a))}</span>`}
    ${badge ? `<span class="badge">${badge}</span>` : ''}</button>`;
}
function homeHTML() {
  const ids = state.phone.apps.filter(id => appById(id));
  const dockIds = state.phone.dock ?? APPS.filter(a => a.dock).map(a => a.id);
  const dockApps = dockIds.filter(id => ids.includes(id)).map(appById).filter(Boolean);
  const gridIds = ids.filter(id => !dockIds.includes(id));
  let pageIds;
  if (Array.isArray(state.phone.pages) && state.phone.pages.length) {
    // 编辑器分好页：照分页显示；新装还没分到页的应用自动补到最后一页，不会消失
    const seen = new Set();
    pageIds = state.phone.pages.map(pg => (pg || []).filter(id => gridIds.includes(id) && !seen.has(id) && seen.add(id)));
    const missing = gridIds.filter(id => !seen.has(id));
    if (missing.length) pageIds[pageIds.length - 1].push(...missing);
  } else {
    pageIds = [];
    for (let i = 0; i < gridIds.length; i += 20) pageIds.push(gridIds.slice(i, i + 20));
  }
  if (!pageIds.length) pageIds.push([]);
  const pages = pageIds.map(pg => pg.map(appById).filter(Boolean));
  return `<div class="home" style="background-image:url(${esc(wallpaperURL())})">
    ${statusbar(true)}
    <div class="pages" id="pages">${pages.map(pg =>
      `<div class="page">${pg.map(a => iconHTML(a)).join('')}</div>`).join('')}</div>
    ${pages.length > 1 ? `<div class="dots">${pages.map((_, i) => `<i class="${i === ui.page ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    <div class="home-search"><span>⌕&nbsp; 搜索</span></div>
    <div class="dock">${dockApps.map(a => iconHTML(a, true)).join('')}</div>
    <div class="home-ind light" aria-hidden="true"></div>
  </div>`;
}
function appHTML() {
  const a = appById(ui.app);
  const view = ui.chatId ? renderChat(ui.chatId) : (RENDERERS[ui.app]?.(ui.tab) || { title:appDisplayName(a), body:`<div class="empty" style="padding-top:120px">${esc(a.icon || '📱')} ${esc(appDisplayName(a))}</div>` });
  return `<div class="appview ${view.dark ? 'dark' : ''}">
    ${view.hideBar ? '' : `<div class="appbar"><button class="back" data-act="app-back" aria-label="返回上一页">‹</button>
      <span class="title">${esc(view.title)}</span>${view.extraBar || '<span style="width:26px"></span>'}</div>`}
    ${view.hideBar && !view.noHomeBtn ? `<button data-act="app-back" aria-label="返回上一页" style="position:absolute;top:54px;left:12px;z-index:6;background:rgba(0,0,0,.25);color:#fff;border:0;border-radius:99px;width:34px;height:34px;font-size:19px">‹</button>` : ''}
    <div class="appbody" id="appbody">${view.body}</div>
    ${view.footer || ''}
    <button class="home-ind" data-act="home" aria-label="回桌面"></button>
  </div>`;
}


// ===== v53 来电 / 通话中 =====
// 来电人：编辑器选了电话联系人就联动（名字/号码/照片跟着联系人变）；没选就单独编辑的名字/号码/全屏照片；
// 都没填时用第一个联系人，再没有显示未知号码。拨号/点联系人呼出时 ui.callPerson 指定对方，同样可联动联系人。
function callPerson() {
  const people = state.contacts?.people || [];
  const src = ui.callPerson || state.incoming || {};
  const linked = src.contactId ? people.find(x => x.id === src.contactId) : null;
  if (linked) return { contactId:linked.id, name:linked.name || linked.number || '未知号码', number:linked.number || '', photo:linked.avatar || '' };
  if (src.name || src.number || src.photo) return { contactId:'', name:src.name || src.number || '未知号码', number:src.number || '', photo:src.photo || '' };
  const first = people[0];
  if (first) return { contactId:first.id, name:first.name || first.number || '未知号码', number:first.number || '', photo:first.avatar || '' };
  return { contactId:'', name:'未知号码', number:'', photo:'' };
}
// v65 通话文字模拟：编辑器填对方/机主台词，接通后逐句显示（不做语音）。
// v68 事件剧本来电带自己的对话串台词（ui.callScriptLines），优先用剧本的；手动来电/呼出用通话台词区。
// 第一句接通约 1 秒后出现，之后每隔间隔秒数一句（默认 3 秒，0.5~30 秒之间）。
const callLines = () => ((ui.callScriptLines?.length ? ui.callScriptLines : state.incoming?.lines) || [])
  .filter(ln => String(ln?.text || '').trim());
const clampIntervalMs = sec => Math.min(30, Math.max(0.5, Number(sec) || 3)) * 1000;
const callLineIntervalMs = () => clampIntervalMs(
  ui.callScriptLines?.length ? ui.callScriptIntervalSec : state.incoming?.lineIntervalSec);
// v82 剧本机主回复间隔：机主那句出现前等 ownerIntervalSec 秒（编辑器可选），对方句等每句间隔
const callOwnerIntervalMs = () => ui.callScriptLines?.length && ui.callScriptOwnerIntervalSec != null
  ? clampIntervalMs(ui.callScriptOwnerIntervalSec) : callLineIntervalMs();
function callVisibleLineCount(now = Date.now()) {
  const lines = callLines();
  if (!lines.length || !ui.callStart) return 0;
  const elapsed = now - ui.callStart;
  if (elapsed < 1000) return 0;
  let at = 1000, count = 1;
  for (let i = 1; i < lines.length; i++) {
    at += lines[i].who === 'owner' ? callOwnerIntervalMs() : callLineIntervalMs();
    if (elapsed < at) break;
    count++;
  }
  return count;
}
function callLinesHTML(person, count = callVisibleLineCount()) {
  const lines = callLines();
  if (!lines.length) return '';
  const ownerName = state.contacts?.profile?.name || '我';
  const shown = lines.slice(0, count);
  return `<div class="call-lines" data-call-lines data-count="${shown.length}" aria-live="polite" aria-label="通话台词">
    ${shown.length ? shown.map((ln, i) => {
      const mine = ln.who === 'owner';
      return `<div class="call-line ${mine ? 'mine' : 'theirs'} ${i === shown.length - 1 ? 'latest' : ''}">
        <small>${esc(mine ? ownerName : person.name)}</small><p>${esc(ln.text)}</p></div>`;
    }).join('') : '<div class="call-lines-wait">正在接通…</div>'}
  </div>`;
}
const callTimerText = () => {
  const sec = Math.max(0, Math.floor((Date.now() - (ui.callStart || Date.now())) / 1000));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), ss = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
};
const callPhoneSvg = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M7.2 4.5c.8-.8 2-.8 2.8 0l2 2.2c.7.8.7 2 0 2.8L10.6 11c1.2 2.6 3.8 5.2 6.4 6.4l1.5-1.4c.8-.7 2-.7 2.8 0l2.2 2c.8.8.8 2 0 2.8l-1.5 1.5c-.8.8-2 1.1-3.1.8C12.7 21.4 6.6 15.3 4.9 9.1c-.3-1.1 0-2.3.8-3.1l1.5-1.5Z"/></svg>';
function callHTML() {
  if (!ui.call) return '';
  const person = callPerson();
  const bg = person.photo ? `background-image:url(${esc(person.photo)})` : '';
  if (ui.call === 'incoming') {
    const color = state.phone.lockTextColor || '#ffffff'; // 来电名字跟主题字体颜色一致（2026-12-25 Daniel）
    return `<div class="call-screen incoming ${person.photo ? 'has-photo' : ''}" style="${bg}">
      <div class="call-shade"></div>
      <div class="call-status">${statusbar(!!person.photo)}</div>
      <span class="call-info" aria-hidden="true">i</span>
      <div class="call-name" style="color:${esc(color)}">${esc(person.name)}</div>
      ${person.number && person.number !== person.name ? `<div class="call-sub">${esc(person.number)}</div>` : ''}
      <div class="call-spacer"></div>
      <div class="call-msg-row">
        <span class="call-msg"><i><svg viewBox="0 0 28 28"><path d="M5 6h18v12H13l-6 5v-5H5Z"/></svg></i>信息</span>
        <span class="call-msg"><i><svg viewBox="0 0 28 28"><circle cx="9" cy="15" r="5"/><circle cx="19" cy="15" r="5"/><path d="M4 15v-3a5 5 0 0 1 10 0M14 15v-3a5 5 0 0 1 10 0"/></svg></i>语音信箱</span>
      </div>
      <div class="call-slide" data-call-slide>
        <button class="call-slide-knob" data-act="call-answer" aria-label="滑动接听">${callPhoneSvg}</button>
        <span class="call-slide-text">滑动来接听</span>
      </div>
      <button class="call-decline" data-act="call-decline">拒绝来电</button>
      <span class="call-homebar"></span>
    </div>`;
  }
  const btn = (icon, label, act, on) => `<span class="call-btn-wrap"><button class="call-btn ${on ? 'on' : ''}" ${act ? `data-act="${act}"` : 'aria-hidden="true" tabindex="-1"'}>${icon}</button><small>${label}</small></span>`;
  const ic = {
    mute:'<svg viewBox="0 0 28 28"><rect x="11" y="3" width="6" height="12" rx="3"/><path d="M6.5 12a7.5 7.5 0 0 0 15 0M14 19.5V25M5 4l18 20"/></svg>',
    keypad:'<svg viewBox="0 0 28 28">' + [7,14,21].map(y=>[7,14,21].map(x=>`<circle cx="${x}" cy="${y}" r="2.4" fill="currentColor" stroke="none"/>`).join('')).join('') + '</svg>',
    speaker:'<svg viewBox="0 0 28 28"><path d="M4 11v6h4l7 6V5l-7 6H4Z"/><path d="M18.5 9.5a5 5 0 0 1 0 9M21 7a8.5 8.5 0 0 1 0 14"/></svg>',
    add:'<svg viewBox="0 0 28 28"><path d="M14 6v16M6 14h16"/></svg>',
    facetime:'<svg viewBox="0 0 28 28"><rect x="3" y="8" width="15" height="12" rx="3"/><path d="m18 12.5 7-4v11l-7-4"/></svg>',
    contacts:'<svg viewBox="0 0 28 28"><circle cx="14" cy="10" r="5"/><path d="M4.5 25c1.6-4.6 5-7 9.5-7s7.9 2.4 9.5 7"/></svg>',
  };
  const linesHTML = callLinesHTML(person);
  return `<div class="call-screen incall ${person.photo ? 'has-photo' : ''} ${linesHTML ? 'has-lines' : ''}" style="${bg}">
    <div class="call-shade dark"></div>
    <div class="call-status">${statusbar(true)}</div>
    <div class="call-incall-name" style="color:${esc(state.phone.lockTextColor || '#ffffff')}">${esc(person.name)}</div>
    <div class="call-timer" data-call-timer>${callTimerText()}</div>
    ${linesHTML || '<div class="call-spacer"></div>'}
    <div class="call-grid">
      ${btn(ic.mute, '静音', 'call-mute', ui.callMuted)}${btn(ic.keypad, '键盘')}${btn(ic.speaker, '扬声器', 'call-speaker', ui.callSpeaker)}
      ${btn(ic.add, '添加通话')}${btn(ic.facetime, 'FaceTime')}${btn(ic.contacts, '通讯录')}
    </div>
    <button class="call-hangup" data-act="call-hangup" aria-label="挂断">${callPhoneSvg}</button>
    <span class="call-homebar"></span>
  </div>`;
}
function startIncoming(opts = {}) {
  ui.call = 'incoming'; ui.callPerson = opts.person || null; ui.callStart = 0; ui.callMuted = false; ui.callSpeaker = false;
  // v68 剧本来电的对话串台词；手动「现在来电」不带，走通话台词区的台词
  ui.callScriptLines = Array.isArray(opts.lines) && opts.lines.length ? opts.lines : null;
  ui.callScriptIntervalSec = opts.intervalSec; ui.callScriptOwnerIntervalSec = opts.ownerIntervalSec;
}
function startOutgoing(person) {
  ui.callPerson = person || null; ui.call = 'incall'; ui.callStart = Date.now(); ui.callMuted = false; ui.callSpeaker = false;
  ui.callScriptLines = null; ui.callScriptIntervalSec = undefined; ui.callScriptOwnerIntervalSec = undefined;
}
function endCall(kind) {
  const person = callPerson();
  const wasInCall = ui.call === 'incall'; // 接通后挂断才算「接完电话」，拒接不算
  state.calls = state.calls || [];
  state.calls.unshift({ id:uid(), name:person.name, number:person.number || '', avatar:person.photo || '',
    kind, location:'', time:nowLocal() });
  save();
  ui.call = null; ui.callPerson = null; ui.callStart = 0; ui.callScriptLines = null; ui.callScriptIntervalSec = undefined; ui.callScriptOwnerIntervalSec = undefined;
  if (wasInCall) notifyTrigger('call-end');
}


// ===== v53 事件剧本：打开后按秒数自动触发，弹通知横幅 + 未读 =====
function bannerHTML() {
  if (!ui.banner) return '';
  const b = ui.banner;
  return `<button class="event-banner" data-act="banner-open" data-app="${esc(b.appId || '')}" data-chat="${esc(b.chatId || '')}">
    ${notifIconHTML({ app:b.app })}
    <span class="event-banner-main"><span class="event-banner-top"><b>${esc(b.app)}</b><small>现在</small></span>
    <span class="event-banner-title">${esc(b.title || '')}</span>
    <span class="event-banner-text">${esc(b.text || '')}</span></span></button>`;
}
function showBanner(b) {
  ui.banner = b;
  clearTimeout(ui._bannerTimer);
  ui._bannerTimer = setTimeout(() => { ui.banner = null; if (ui._phoneEl) renderPhone(ui._phoneEl); }, 5000);
  // 锁屏时也留一条在锁屏通知里，解锁后还能看到
  if (ui.locked) {
    state.phone.lockNotifs = state.phone.lockNotifs || [];
    state.phone.lockNotifs.unshift({ id:uid(), app:b.app, title:b.title || b.app, text:b.text || '', time:nowLocal() });
  }
}
// v68 对话串：微信/短信/Bubble/来电一条剧本连成一串——对方说、机主回、对方再回，
// 内容全在编辑器剧本里设定，手机里不能打字。旧剧本只有单句 text 时当第一句（对方说的）。
const EVENT_CHAIN_TYPES = ['wechat', 'sms', 'bubble', 'call'];
function eventSteps(ev) {
  const steps = (Array.isArray(ev?.steps) ? ev.steps : [])
    .map(st => ({ who: st?.who === 'owner' ? 'owner' : 'them', text: String(st?.text || '') }))
    .filter(st => st.text.trim());
  if (steps.length) return steps;
  return ev?.text ? [{ who:'them', text:String(ev.text) }] : [];
}
const eventStepIntervalMs = ev => clampIntervalMs(ev?.stepIntervalSec);
const eventOwnerIntervalMs = ev => ev?.ownerIntervalSec == null ? eventStepIntervalMs(ev) : clampIntervalMs(ev.ownerIntervalSec);

// 演对话串的一句（微信/短信/Bubble）：对方的弹横幅+未读，机主的只是出现（右边气泡），不弹不加未读
function fireEventStep(ev, step) {
  const text = step.text, mine = step.who === 'owner';
  if (ev.type === 'wechat') {
    // v67 只认微信好友：旧剧本选了 Bubble 粉丝等别的 app 的人，一律当没选，不串人
    const wxFrom = peopleOf('wechat').some(x => x.id === ev.fromId) ? ev.fromId : '';
    let chat = (wxFrom && state.wechat.chats.find(c => c.type !== 'group' && c.personId === wxFrom))
      || (wxFrom && state.wechat.chats.find(c => c.type === 'group' && (c.members || []).includes(wxFrom)));
    if (wxFrom && !chat) { // 选了好友但还没有和他的聊天：新建一个，不把他的消息塞进别人的聊天
      chat = { id:uid(), type:'friend', personId:wxFrom, name:'', avatar:'', members:[], groupOnly:[],
        pinned:false, unread:0, dnd:false, messages:[] };
      state.wechat.chats.push(chat);
    }
    chat = chat || state.wechat.chats.find(c => c.id === ev.targetId) || state.wechat.chats[0];
    if (chat) {
      const them = wxFrom || (chat.type === 'group'
        ? (chat.members?.[0] || chat.groupOnly?.[0]?.id || 'owner') : chat.personId);
      chat.messages.push({ id:uid(), from: mine ? 'owner' : them, text, time:nowLocal() });
      if (!mine) {
        if (!(ui.app === 'wechat' && ui.chatId === chat.id)) chat.unread = (chat.unread || 0) + 1;
        const sender = personById(them, 'wechat');
        showBanner({ app:'微信', appId:'wechat', chatId:chat.id, title:chat.type === 'group' ? (chat.name || '群聊') : sender.name, text });
      }
    }
  } else if (ev.type === 'bubble') {
    const fan = state.bubble.fans.find(f => f.id === ev.fromId) || state.bubble.fans[0];
    if (fan || mine) {
      state.bubble.messages.push({ id:uid(), from: mine ? 'owner' : fan.id, text, time:nowLocal() });
      if (!mine) showBanner({ app:'Bubble', appId:'bubble', title:fan.name, text });
    }
  } else if (ev.type === 'sms') {
    state.sms = state.sms || [];
    // v1.2 短信对话串：只认信息里的人（fromId 存名字或号码），并原样保留他的名字+号码。
    // 此前只有号码、没名字时会把 name 填成「信息」，对话串落到另一个会话，原会话里看不到机主回复。
    // 选「随便」时落到信息里第一个已有会话（包括只有机主消息的会话），没有会话才新建「信息」。
    const sender = (ev.fromId && state.sms.find(m => smsMatchesIdentity(m, ev.fromId)))
      || (!ev.fromId && (state.sms.find(m => !m.mine && smsConversationKey(m)) || state.sms.find(m => smsConversationKey(m))))
      || null;
    const name = sender ? (sender.name || '') : (ev.fromId || ev.title || '信息');
    const number = sender ? (sender.number || '') : '';
    const key = smsConversationKey({ name, number });
    const viewing = ui.app === 'sms' && ui.smsKey === key;
    state.sms.unshift({ id:uid(), edName:'', name, number, avatar:sender?.avatar || '',
      text, mine, unread:!mine && !viewing, time:nowLocal(), seq:nextSmsSeq(state.sms) });
    if (!mine && !viewing) showBanner({ app:'信息', appId:'sms', title:name || number || '信息', text });
  }
  save();
  if (ui._phoneEl) renderPhone(ui._phoneEl);
}

function fireEvent(ev, chain = 0) {
  if (!ev) return;
  if (ev.type === 'advance-time') { const mins=Math.max(0,Number(ev.advanceMin)||0);
    const base=fakeNow(); base.setMinutes(base.getMinutes()+mins);
    state.phone.fakeTime=base.toISOString().slice(0,16); state.phone.fakeSetAt=Date.now(); save();
    scheduleEvents(); if (ui._phoneEl) renderPhone(ui._phoneEl); return; }
  const text = ev.text || '';
  if (ev.type === 'call') {
    // v68 来电对话串：接通后按剧本台词逐句显示（对方左/机主右）；来电人可选剧本里选的联系人
    startIncoming({ person: ev.callContactId ? { contactId:ev.callContactId } : null,
      lines:eventSteps(ev), intervalSec:ev.stepIntervalSec, ownerIntervalSec:ev.ownerIntervalSec });
    save();
    if (ui._phoneEl) renderPhone(ui._phoneEl);
    return;
  }
  if (EVENT_CHAIN_TYPES.includes(ev.type)) {
    // 第一句马上出现；之后对方句隔 stepIntervalSec 秒、机主回复隔 ownerIntervalSec 秒（编辑器可选），连成一串
    const steps = eventSteps(ev);
    let atMs = 0;
    steps.forEach((step, idx) => {
      if (!idx) { fireEventStep(ev, step); return; }
      atMs += step.who === 'owner' ? eventOwnerIntervalMs(ev) : eventStepIntervalMs(ev);
      ui._eventStepTimers ??= [];
      ui._eventStepTimers.push(setTimeout(() => fireEventStep(ev, step), atMs));
    });
    // v66：手机里不能打字；「预设消息出现后」= 编辑器预设的微信/Bubble/短信剧本消息出现后串联下一条
    if (steps.length && chain < 10)
      notifyTrigger('send-message', { appId:ev.type, sourceKey:eventKey(ev), chain:chain + 1 });
    return;
  }
  if (ev.type === 'moments-comment' || ev.type === 'moments-like') {
    const moment = state.wechat.moments.find(m => m.id === ev.targetId)
      || state.wechat.moments.find(m => m.authorId === 'owner') || state.wechat.moments[0];
    if (moment) {
      const from = (peopleOf('wechat').some(x => x.id === ev.fromId) ? ev.fromId : '')
        || peopleOf('wechat')[0]?.id || ''; // v67 朋友圈只认微信好友，Bubble 粉丝不进来
      const who = personById(from, 'wechat');
      if (ev.type === 'moments-comment') {
        moment.comments = moment.comments || [];
        moment.comments.push({ personId:from, name:'', avatar:'', text, replyTo:'', image:'' });
        showBanner({ app:'微信', appId:'wechat', title:'朋友圈', text:`${who.name} 评论了你：${text}` });
      } else {
        moment.likes = moment.likes || [];
        if (!moment.likes.some(l => l.personId === from)) moment.likes.push({ personId:from });
        showBanner({ app:'微信', appId:'wechat', title:'朋友圈', text:`${who.name} 赞了你的朋友圈` });
      }
    }
  } else { // notif：只弹通知
    showBanner({ app:ev.app || '通知', appId:'', title:ev.title || ev.app || '通知', text });
  }
  save();
  if (ui._phoneEl) renderPhone(ui._phoneEl);
}
// v63 触发方式：delay 打开手机几秒后 / unlock 解锁后 / open-app 打开某应用后 / open-chat 点开某聊天后 /
// home 回桌面后 / view-post 看完帖子返回后 / call-end 接完电话后 / send-message 预设消息出现后（编辑器预设串联，手机里不能打字） / clock 到时间 / random 随机。
// delaySec = 触发后再等几秒（0=马上）；不勾 repeat 每条只演一次，编辑器「从头再演一遍」重置。
const eventKey = ev => ev.id || JSON.stringify([ev.trigger, ev.type, ev.text]);
// v82 防重复：不勾 repeat 的剧本演过就把 firedOnce 写进存档，刷新/重开页面也不会再演一遍
// （此前已演记录只在内存 ui 里，页面一刷新就忘，消息又往已保存的聊天里追加，越刷越多）。
// 导出的只玩版会清掉 firedOnce（见 editor.js buildPlayHTML），访客打开仍能看到剧本演。
function markEventFired(ev) {
  if (ev && !ev.repeat && !ev.firedOnce) { ev.firedOnce = true; save(); }
}
function cancelQueuedEvent(ev) {
  const key = eventKey(ev);
  const timer = ui._eventTimerByKey?.get(key);
  if (timer) { clearTimeout(timer); ui._eventTimerByKey.delete(key); }
  ui._pendingEvents?.delete(key);
}
function queueEvent(ev, delayMs, chain = 0) {
  if (!ev || ev.enabled === false) return false;
  ui._firedEvents ??= new Set(); ui._pendingEvents ??= new Set(); ui._eventTimers ??= [];
  ui._eventTimerByKey ??= new Map();
  const key = eventKey(ev);
  if (!ev.repeat && (ev.firedOnce || ui._firedEvents.has(key))) return false;
  if (ui._pendingEvents.has(key)) return false; // 已在排队等演，不重复排（repeat 也一样，防同一次动作排两遍）
  ui._pendingEvents.add(key);
  const timer = setTimeout(() => {
    ui._pendingEvents.delete(key); ui._eventTimerByKey.delete(key);
    if (!ev.repeat) { ui._firedEvents.add(key); markEventFired(ev); } // 先记已演再演，演一半刷新也不会重演
    fireEvent(ev, chain);
    if ((ev.trigger || 'delay') === 'clock' && ev.repeat) scheduleClockEvent(ev); // 每天到点再演
  }, Math.max(0, delayMs || 0));
  ui._eventTimers.push(timer); ui._eventTimerByKey.set(key, timer);
  return true;
}
function scheduleClockEvent(ev) {
  const m = String(ev.triggerTime || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return false;
  const now = fakeNow(), at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2], 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1); // 今天这个时间过了，就明天这个时间
  return queueEvent(ev, at - now);
}
function notifyTrigger(kind, detail = {}) {
  for (const ev of state.events || []) {
    if ((ev.trigger || 'delay') !== kind || ev.enabled === false) continue;
    if (kind === 'open-app' && ev.triggerApp && ev.triggerApp !== detail.appId) continue;
    if (kind === 'open-chat' && ev.triggerChatId && ev.triggerChatId !== detail.chatId) continue;
    if (kind === 'send-message' && ev.triggerApp && ev.triggerApp !== detail.appId) continue;
    if (kind === 'send-message' && detail.sourceKey && eventKey(ev) === detail.sourceKey) continue; // 不自己触发自己
    queueEvent(ev, (Math.max(0, Number(ev.delaySec) || 0)) * 1000, detail.chain || 0);
  }
}
function scheduleEvents(reset = false) {
  (ui._eventTimers || []).forEach(clearTimeout);
  ui._eventTimers = []; ui._eventTimerByKey = new Map(); ui._pendingEvents = new Set();
  if (reset) { // 从头再演一遍：清已演记录（存档里的也清），正在演的对话串也停掉防交错重复
    ui._firedEvents = new Set();
    (ui._eventStepTimers || []).forEach(clearTimeout); ui._eventStepTimers = [];
    for (const ev of state.events || []) ev.firedOnce = false;
    save();
  }
  for (const ev of state.events || []) {
    if (ev.enabled === false) continue;
    const trigger = ev.trigger || 'delay';
    if (trigger === 'delay') queueEvent(ev, Math.max(0, Number(ev.delaySec) || 0) * 1000);
    else if (trigger === 'random') {
      let lo = Math.max(0, Number(ev.randomMinSec ?? 5) || 0), hi = Math.max(0, Number(ev.randomMaxSec ?? 30) || 0);
      if (hi < lo) [lo, hi] = [hi, lo];
      queueEvent(ev, (lo + Math.random() * (hi - lo)) * 1000);
    } else if (trigger === 'clock') scheduleClockEvent(ev);
    // 其余触发等玩家真的做了那个动作（notifyTrigger），不提前排
  }
}
function renderPhone(el) {
  ui._phoneEl = el;
  // 同一页面重绘（如时钟刷新）时保留纵滑与 IG 多图横滑位置，避免滑动被打断跳回顶部
  const scrollKey = [ui.locked, ui.app, ui.tab, ui.chatId, ui.thPostId, ui.photoId, ui.call, ui.smsKey, ui.dyPersonId].join('|');
  const prevBody = el.querySelector('#appbody');
  const keep = (prevBody && ui._scrollKey === scrollKey) ? {
    top: prevBody.scrollTop,
    carousels: [...el.querySelectorAll('[data-ig-carousel]')].map(c => c.scrollLeft),
    stories: el.querySelector('.ig-stories')?.scrollLeft || 0,
  } : null;
  ui._scrollKey = scrollKey;
  el.innerHTML = `<div class="screen">${islandHTML()}
    ${ui.locked ? lockHTML() : ui.app ? appHTML() : homeHTML()}
    ${callHTML()}${bannerHTML()}</div>`;
  const pages = el.querySelector('#pages');
  if (pages) {
    pages.scrollLeft = ui.page * pages.clientWidth;
    pages.onscroll = () => { ui.page = Math.round(pages.scrollLeft / pages.clientWidth);
      el.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === ui.page)); };
    // 桌面左滑/右滑翻页：鼠标按住拖、触摸滑、滚轮横滚都可以（电脑上没有触摸滑动也能翻）
    let drag = null;
    pages.addEventListener('pointerdown', e => {
      drag = { x:e.clientX, left:pages.scrollLeft, moved:false };
    });
    pages.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) { drag.moved = true; pages.style.scrollSnapType = 'none'; }
      if (drag.moved) pages.scrollLeft = drag.left - dx;
    });
    const endDrag = () => {
      if (!drag) return;
      const wasMoved = drag.moved; drag = null;
      pages.style.scrollSnapType = '';
      if (wasMoved) {
        ui.page = Math.max(0, Math.min(pages.children.length - 1, Math.round(pages.scrollLeft / pages.clientWidth)));
        pages.scrollTo({ left: ui.page * pages.clientWidth, behavior:'smooth' });
        pages.dataset.justDragged = '1';
        setTimeout(() => delete pages.dataset.justDragged, 250);
      }
    };
    pages.addEventListener('pointerup', endDrag);
    pages.addEventListener('pointercancel', endDrag);
    pages.addEventListener('click', e => {
      if (pages.dataset.justDragged) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    pages.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && pages.children.length > 1) {
        e.preventDefault();
        ui.page = Math.max(0, Math.min(pages.children.length - 1, ui.page + (e.deltaY > 0 ? 1 : -1)));
        pages.scrollTo({ left: ui.page * pages.clientWidth, behavior:'smooth' });
      }
    }, { passive:false });
  }
  const body = el.querySelector('#appbody');
  if (body && keep) {
    body.scrollTop = keep.top;
    el.querySelectorAll('[data-ig-carousel]').forEach((c, i) => { if (keep.carousels[i]) c.scrollLeft = keep.carousels[i]; });
    const stories = el.querySelector('.ig-stories');
    if (stories && keep.stories) stories.scrollLeft = keep.stories;
  } else if (body && (ui.chatId || ui.smsKey)) body.scrollTop = body.scrollHeight;
  // IG 多图横滑：滚动时同步计数与圆点（rAF 节流，不重绘、不打断惯性）
  el.querySelectorAll('[data-ig-carousel]').forEach(car => {
    let ticking = false;
    car.addEventListener('scroll', () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const w = car.clientWidth || 1;
        const idx = Math.max(0, Math.min(car.children.length - 1, Math.round(car.scrollLeft / w)));
        const wrap = car.parentElement;
        const count = wrap?.querySelector('.ig-count');
        if (count) count.textContent = `${idx + 1}/${car.children.length}`;
        const dots = wrap?.nextElementSibling?.classList?.contains('ig-dots') ? wrap.nextElementSibling : null;
        if (dots) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === idx));
      });
    }, { passive:true });
  });
  // v51 播放页进度/音量滑杆：拖动 seek / 调音量，不重绘
  el.querySelectorAll('[data-seek]').forEach(r => {
    r.addEventListener('input', () => seekPlayer(r.dataset.seek, Number(r.value) / 1000));
  });
  el.querySelectorAll('[data-volume]').forEach(r => {
    r.addEventListener('input', () => {
      ui.amVolume = Number(r.value) / 100;
      r.style.setProperty('--p', r.value + '%');
      if (amAudio) amAudio.volume = ui.amVolume;
    });
  });
  const dy = el.querySelector('.dy-feed');
  if (dy) { // v56 抖音推荐流：全部视频（机主+别人）上滑切换；触摸/鼠标拖动/滚轮都行，刷到最后循环回第一个
    const go = dir => {
      const n = state.social.douyin.posts.length, now = Date.now();
      if (n < 2 || now - ui.dyLock < 350) return;
      ui.dyLock = now;
      ui.douyinIndex = ((ui.douyinIndex || 0) + dir + n) % n;
      renderPhone(el);
    };
    dy.addEventListener('wheel', e => { e.preventDefault(); if (Math.abs(e.deltaY) > 8) go(e.deltaY > 0 ? 1 : -1); }, { passive:false });
    let startY = null;
    dy.addEventListener('pointerdown', e => {
      if (e.target.closest('[data-act="dy-open-person"]')) { startY = null; return; } // v70 点右头像进主页，不当滑动、不抢点击
      startY = e.clientY; dy.setPointerCapture?.(e.pointerId);
    });
    dy.addEventListener('pointerup', e => {
      if (startY === null) return;
      const d = startY - e.clientY; startY = null;
      if (Math.abs(d) > 40) go(d > 0 ? 1 : -1);
    });
    dy.addEventListener('pointercancel', () => { startY = null; });
    dy.addEventListener('dragstart', e => e.preventDefault());
  }
  // v53 滑动接听：拖动绿色圆钮到右边接听，点一下也可以；通话计时每秒只改文字不重绘
  const slide = el.querySelector('[data-call-slide]');
  if (slide) {
    const knob = slide.querySelector('.call-slide-knob');
    let startX = null;
    const move = x => { const max = slide.clientWidth - knob.clientWidth - 8;
      knob.style.transform = `translateX(${Math.max(0, Math.min(max, x - startX))}px)`; };
    slide.addEventListener('pointerdown', e => { startX = e.clientX; slide.setPointerCapture?.(e.pointerId); });
    slide.addEventListener('pointermove', e => { if (startX !== null) move(e.clientX); });
    slide.addEventListener('pointerup', e => {
      if (startX === null) return;
      const done = e.clientX - startX > slide.clientWidth * 0.55;
      startX = null; knob.style.transform = '';
      if (done) { ui.call = 'incall'; ui.callStart = Date.now(); renderPhone(el); }
    });
  }
  // 台词区先滚到底（重绘/时钟刷新时也停在最新一句）
  const callLinesEl = el.querySelector('[data-call-lines]');
  if (callLinesEl) callLinesEl.scrollTop = callLinesEl.scrollHeight;
  if (ui.call === 'incall') {
    clearInterval(ui._callTimer);
    // 每 250ms 检查：计时文字每秒变，台词到点逐句冒出；只改这两处 DOM，不整页重绘
    ui._callTimer = setInterval(() => {
      const n = el.querySelector('[data-call-timer]');
      if (!n || ui.call !== 'incall') { clearInterval(ui._callTimer); return; }
      n.textContent = callTimerText();
      const box = el.querySelector('[data-call-lines]');
      if (box) {
        const count = callVisibleLineCount();
        if (count !== Number(box.dataset.count || 0)) {
          box.outerHTML = callLinesHTML(callPerson(), count);
          const next = el.querySelector('[data-call-lines]');
          if (next) next.scrollTop = next.scrollHeight;
        }
      }
    }, 250);
  }
}

function islandHTML(){ // 灵动岛随音乐变化：播放时展开，左封面右声波
  const order=ui.lastMusicKind==='am'?['am','qq']:['qq','am'];
  const all={qq:[state.music.qq.songs||[],ui.qqSongId,ui.qqPlaying],am:[state.music.apple.songs||[],ui.amSongId,ui.amPlaying]};
  const cur=order.map(k=>[k,...all[k]])
    .map(([k,list,id,playing])=>({song:list.find(x=>x.id===id),playing})).find(x=>x.song);
  if(!cur) return '<div class="island"></div>';
  const cover=cur.song.cover?`<img src="${esc(cur.song.cover)}" alt="">`:'<span class="island-note">♪</span>';
  return `<div class="island music${cur.playing?' playing':' paused'}">${cover}<span class="island-wave"><i></i><i></i><i></i><i></i></span></div>`;
}
// 音乐播放（QQ音乐 / Apple Music）：音频对象放 DOM 外，重绘不中断；点歌打开播放页并播放，再点暂停/继续
let qqAudio = null, amAudio = null;
const playerCfg = kind => kind === 'qq'
  ? { songs: () => state.music.qq.songs || [], idKey:'qqSongId', playKey:'qqPlaying', get: () => qqAudio, set: v => { qqAudio = v; } }
  : { songs: () => state.music.apple.songs || [], idKey:'amSongId', playKey:'amPlaying', get: () => amAudio, set: v => { amAudio = v; } };
let vinylRaf=null;
function startVinylSpin(){ if(vinylRaf) return; const step=()=>{ const v=document.querySelector('.qq-vinyl.spinning');
  if(!v||!ui.qqPlaying){ vinylRaf=null; return; }
  const t=playerTimes('qq',(state.music.qq.songs||[]).find(x=>x.id===ui.qqSongId));
  v.style.transform=`rotate(${(t.cur*25.7)%360}deg)`; vinylRaf=requestAnimationFrame(step); };
  vinylRaf=requestAnimationFrame(step); }
function syncPlayerUI(kind) {
  if (typeof document === 'undefined') return;
  const cfg = playerCfg(kind), song = cfg.songs().find(x => x.id === ui[cfg.idKey]);
  const t = playerTimes(kind, song);
  document.querySelectorAll(`[data-player-progress="${kind}"]`).forEach(r => {
    r.value = Math.round(t.pct * 10); r.style.setProperty('--p', t.pct + '%'); });
  document.querySelectorAll(`[data-player-cur="${kind}"]`).forEach(n => { n.textContent = fmtDur(t.cur); });
  document.querySelectorAll(`[data-player-dur="${kind}"]`).forEach(n => { n.textContent = fmtDur(t.dur); });
  if(kind==='qq')startVinylSpin();
  document.querySelectorAll(`[data-player-remain="${kind}"]`).forEach(n => { n.textContent = '-' + fmtDur(Math.max(0, t.dur - t.cur)); });
}
function playSong(kind, song, forceRestart = false) {
  if (!song) return;
  ui.lastMusicKind = kind;
  const cfg = playerCfg(kind);
  if (!forceRestart && ui[cfg.idKey] === song.id) { // 同一首：暂停/继续
    const audio = cfg.get();
    if (ui[cfg.playKey]) { audio?.pause(); ui[cfg.playKey] = false; }
    else { audio?.play().catch(() => {}); ui[cfg.playKey] = true; }
    return;
  }
  ui[cfg.idKey] = song.id; ui[cfg.playKey] = true;
  const old = cfg.get(); if (old) { old.pause(); cfg.set(null); }
  if (song.audio && typeof Audio !== 'undefined') {
    const audio = new Audio(song.audio);
    if (kind === 'am') audio.volume = ui.amVolume ?? 0.7;
    audio.ontimeupdate = () => syncPlayerUI(kind);
    audio.onloadedmetadata = () => syncPlayerUI(kind);
    audio.onended = () => { ui[cfg.playKey] = false; if (ui._phoneEl) renderPhone(ui._phoneEl); };
    cfg.set(audio);
    audio.play().catch(() => { ui[cfg.playKey] = false; if (ui._phoneEl) renderPhone(ui._phoneEl); });
  }
}
function ensurePlaying(kind, song) { // 打开播放页时：没在播就播，正在播不打断
  if (!song) return;
  const cfg = playerCfg(kind);
  if (ui[cfg.idKey] === song.id && ui[cfg.playKey]) return;
  if (ui[cfg.idKey] === song.id) { cfg.get()?.play().catch(() => {}); ui[cfg.playKey] = true; return; }
  playSong(kind, song);
}
function stepSong(kind, dir) {
  const cfg = playerCfg(kind), list = cfg.songs();
  if (!list.length) return;
  const i = list.findIndex(x => x.id === ui[cfg.idKey]);
  const next = list[(i + dir + list.length) % list.length] || list[0];
  playSong(kind, next, true);
}
function seekPlayer(kind, ratio) {
  const cfg = playerCfg(kind), audio = cfg.get();
  const song = cfg.songs().find(x => x.id === ui[cfg.idKey]);
  const dur = playerTimes(kind, song).dur; // 显示时长以编辑器写的为准
  // 真正拖动的是音频本身：试听只有 30 秒时按比例映射到试听里，不越界
  if (audio && isFinite(audio.duration) && audio.duration > 0) audio.currentTime = ratio * audio.duration;
  if (typeof document !== 'undefined') {
    document.querySelectorAll(`[data-player-progress="${kind}"]`).forEach(r => r.style.setProperty('--p', (ratio * 100) + '%'));
    document.querySelectorAll(`[data-player-cur="${kind}"]`).forEach(n => { n.textContent = fmtDur(ratio * dur); });
    if(kind==='qq')startVinylSpin();
  document.querySelectorAll(`[data-player-remain="${kind}"]`).forEach(n => { n.textContent = '-' + fmtDur(Math.max(0, dur * (1 - ratio))); });
  }
}
const qqPlaySong = song => playSong('qq', song);
// 子页返回：只回软件自己的上一页/主页，绝不回手机桌面（回桌面用底部 home 条）
function appBack() {
  if (ui.dyPersonId) { ui.dyPersonId = null; return true; } // v70 抖音人物主页返回推荐流，不回桌面
  if (ui.chatId) { ui.chatId = null; return true; }
  if (ui.thPostId) { ui.thPostId = null; notifyTrigger('view-post'); return true; } // 看完 Threads 帖子返回
  if (ui.photoId) { ui.photoId = null; return true; }
  if (ui.smsKey) { ui.smsKey = null; return true; }
  const t = ui.tab;
  if (ui.app === 'wechat' && t === 'moments') ui.tab = 'discover';
  else if (ui.app === 'wechat' && t === 'groups') ui.tab = 'contacts';
  else if (ui.app === 'bubble' && t === 'profile') ui.tab = 'chat';
  else if (ui.app === 'weibo' && t === 'profile') ui.tab = 'me';
  else if (ui.app === 'xhs' && String(t).startsWith('detail:')) { ui.tab = String(t).split(':')[2] === 'me' ? 'me' : 'home'; notifyTrigger('view-post'); } // 看完小红书笔记返回
  else if (ui.app === 'qqmusic' && t === 'player') ui.tab = ui.qqBackTab || 'me';
  else if (ui.app === 'qqmusic' && ['fav','recent','like'].includes(t)) ui.tab = 'me';
  else if (ui.app === 'applemusic' && t === 'player') ui.tab = ui.amBackTab || 'home';
  else if (ui.app === 'applemusic' && t === 'songs') ui.tab = 'library';
  else if (ui.app === 'phone' && t === 'contacts') ui.tab = 'keypad';
  else return false; // 已在软件主页：返回键不动，不跳手机桌面
  return true;
}
function handlePhoneClick(e, rerender) {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  if (act === 'unlock') {
    if (state.phone.password) { ui.pinMode = true; ui.pin = ''; }
    else { ui.locked = false; notifyTrigger('unlock'); }
  } else if (act === 'pin') {
    ui.pinShake = false;
    ui.pin += t.dataset.k;
    const pw = String(state.phone.password || '');
    if (pw && ui.pin.length >= pw.length) {
      if (ui.pin === pw) { ui.locked = false; ui.pinMode = false; ui.pin = ''; notifyTrigger('unlock'); }
      else { ui.pin = ''; ui.pinShake = true; } // 密码不对：圆点抖一下（照 iPhone），不弹窗
    }
  } else if (act === 'pin-del') { ui.pin = ui.pin.slice(0, -1); ui.pinShake = false; }
  else if (act === 'pin-cancel') { ui.pinMode = false; ui.pin = ''; ui.pinShake = false; }
  else if (act === 'open-app') { ui.app = t.dataset.id; ui.tab = ui.app === 'wechat' ? 'chats' : ui.app === 'kakaotalk' ? 'friends' : 'home'; ui.chatId = null; ui.photoId = null; ui.thPostId = null; ui.smsKey = null; ui.dyPersonId = null; ui.kakaoChatId = null; ui.wvCommunity = null; if (ui.app === 'douyin') ui.douyinIndex = 0; if (ui.app === 'map') ui.mapSheet = true; if (ui.app === 'phone') { (state.calls || []).forEach(c => { if (c.kind === '未接') c.seen = true; }); save(); } notifyTrigger('open-app', { appId:ui.app }); }
  else if (act === 'map-sheet') { ui.mapSheet = ui.mapSheet === false; } // v77 地图底部面板展开/收起，搜索框只是样子不能打字
  else if (act === 'tab') { // 小红书笔记详情点返回 = 看完帖子
    if (ui.app === 'xhs' && String(ui.tab).startsWith('detail:') && !String(t.dataset.tab).startsWith('detail:')) notifyTrigger('view-post');
    ui.tab = t.dataset.tab; ui.chatId = null; ui.photoId = null; ui.thPostId = null; ui.dyPersonId = null; }
  else if (act === 'dy-open-person') { // v70 只有勾了「可点进抖音主页」的添加人物能进；没勾/机主/不存在的人点不动
    if ((state.social.douyin.people || []).some(pp => pp.id === t.dataset.id && pp.profileEnabled)) { ui.dyPersonId = t.dataset.id; ui.tab = 'home'; }
    else return;
  }
  else if (act === 'dy-back-person') { ui.dyPersonId = null; }
  else if (act === 'dy-open-work') { // 人物主页点作品：回到推荐流并定位到这个视频
    const list = byTime(state.social.douyin.posts), i = list.findIndex(x => x.id === t.dataset.id);
    if (i < 0) return;
    ui.douyinIndex = i; ui.dyPersonId = null; ui.tab = 'home';
  }
  else if (act === 'th-open') { ui.thPostId = t.dataset.id; }
  else if (act === 'th-back') { ui.thPostId = null; notifyTrigger('view-post'); }
  else if (act === 'photo-open') { ui.photoId = t.dataset.id; }
  else if (act === 'photo-back') { ui.photoId = null; }
  else if (act === 'sms-open') { ui.smsKey = t.dataset.key; for (const m of state.sms || []) if (smsConversationKey(m) === ui.smsKey) m.unread = false; save(); }
  else if (act === 'sms-back') { ui.smsKey = null; }
  else if (act === 'kakao-open') { ui.kakaoChatId = t.dataset.id; ui.tab = 'room'; }
  else if (act === 'kakao-back') { ui.kakaoChatId = null; ui.tab = 'chats'; }
  else if (act === 'wv-community') { ui.wvCommunity = t.dataset.id; ui.tab = 'community'; }
  else if (act === 'wv-back') { ui.wvCommunity = null; ui.tab = 'home'; }
  else if (act === 'photo-prev' || act === 'photo-next') {
    const list = sortedPhotos(state.photos), i = list.findIndex(p => p.id === ui.photoId);
    const j = i + (act === 'photo-next' ? 1 : -1);
    if (i >= 0 && j >= 0 && j < list.length) ui.photoId = list[j].id;
  }
  else if (act === 'qq-play') { qqPlaySong(state.music.qq.songs.find(x => x.id === t.dataset.id)); }
  else if (act === 'qq-play-all') {
    const all = state.music.qq.songs || [];
    const list = t.dataset.list === 'recent' ? all.filter(x => x.played !== false)
      : t.dataset.list === 'like' ? all.filter(x => x.liked !== false) : all.filter(x => x.fav);
    if (list[0]) { ui.qqBackTab = ui.tab; playSong('qq', list[0], true); ui.tab = 'player'; }
  }
  else if (act === 'qq-toggle') {
    const cur = state.music.qq.songs.find(x => x.id === ui.qqSongId) || state.music.qq.songs[0];
    if (cur) qqPlaySong(cur);
  }
  else if (act === 'dial') { ui.dial = (ui.dial || '') + t.dataset.k; }
  else if (act === 'dial-del') { ui.dial = (ui.dial || '').slice(0, -1); }
  else if (act === 'open-chat') {
    ui.chatId = t.dataset.id;
    const c = state.wechat.chats.find(x => x.id === ui.chatId);
    if (c) c.unread = 0;
    notifyTrigger('open-chat', { chatId:ui.chatId });
  }
  else if (act === 'back-chat') ui.chatId = null;
  else if (act === 'app-back') { if (!appBack()) return; }
  else if (act === 'qq-open') {
    if (ui.tab !== 'player') ui.qqBackTab = ui.tab;
    ensurePlaying('qq', state.music.qq.songs.find(x => x.id === t.dataset.id));
    ui.tab = 'player';
  }
  else if (act === 'qq-open-player') {
    if (!state.music.qq.songs.length) return;
    if (ui.tab !== 'player') ui.qqBackTab = ui.tab;
    if (!ui.qqSongId) ui.qqSongId = state.music.qq.songs[0].id;
    ui.tab = 'player';
  }
  else if (act === 'qq-back') { ui.tab = ui.qqBackTab || 'me'; }
  else if (act === 'qq-prev') stepSong('qq', -1);
  else if (act === 'qq-next') stepSong('qq', 1);
  else if (act === 'am-open') {
    if (ui.tab !== 'player') ui.amBackTab = ui.tab;
    ensurePlaying('am', state.music.apple.songs.find(x => x.id === t.dataset.id));
    ui.tab = 'player';
  }
  else if (act === 'am-open-player') {
    if (!state.music.apple.songs.length) return;
    if (ui.tab !== 'player') ui.amBackTab = ui.tab;
    if (!ui.amSongId) ui.amSongId = state.music.apple.songs[0].id;
    ui.tab = 'player';
  }
  else if (act === 'am-back') { ui.tab = ui.amBackTab || 'home'; }
  else if (act === 'am-toggle') {
    const cur = state.music.apple.songs.find(x => x.id === ui.amSongId) || state.music.apple.songs[0];
    if (cur) playSong('am', cur);
  }
  else if (act === 'am-prev') stepSong('am', -1);
  else if (act === 'am-next') stepSong('am', 1);
  else if (act === 'am-play-all' || act === 'am-shuffle') {
    const list = state.music.apple.songs || [];
    if (!list.length) return;
    ui.amBackTab = ui.tab;
    playSong('am', act === 'am-shuffle' ? list[Math.floor(Math.random() * list.length)] : list[0], true);
    ui.tab = 'player';
  }
  else if (act === 'am-star') {
    const cur = state.music.apple.songs.find(x => x.id === ui.amSongId) || state.music.apple.songs[0];
    if (cur) { cur.starred = !cur.starred; save(); }
  }
  else if (act === 'call-answer') { ui.call = 'incall'; ui.callStart = Date.now(); }
  else if (act === 'call-decline') endCall('未接');
  else if (act === 'call-hangup') endCall(ui.callPerson ? '呼出' : '呼入');
  else if (act === 'call-mute') ui.callMuted = !ui.callMuted;
  else if (act === 'call-speaker') ui.callSpeaker = !ui.callSpeaker;
  else if (act === 'call-contact') { const c = (state.contacts?.people || []).find(x => x.id === t.dataset.id); if (c) startOutgoing({ contactId:c.id }); }
  else if (act === 'call-record') { const c = (state.calls || [])[Number(t.dataset.i)]; if (c) startOutgoing({ name:c.name, number:c.number, photo:c.avatar }); }
  else if (act === 'dial-call') {
    const num = ui.dial || '';
    const c = (state.contacts?.people || []).find(x => x.number && x.number.replace(/\D/g,'') === num.replace(/\D/g,''));
    startOutgoing(c ? { contactId:c.id } : { name:num || '未知号码', number:num, photo:'' });
  }
  else if (act === 'banner-open') {
    ui.banner = null;
    if (t.dataset.app) { const wasLocked = ui.locked;
      ui.locked = false; ui.app = t.dataset.app; ui.tab = ui.app === 'wechat' ? 'chats' : 'home'; ui.dyPersonId = null;
      ui.chatId = t.dataset.chat || null;
      if (ui.chatId) { const c = state.wechat.chats.find(x => x.id === ui.chatId); if (c) c.unread = 0; }
      if (wasLocked) notifyTrigger('unlock');
      notifyTrigger('open-app', { appId:ui.app });
      if (ui.chatId) notifyTrigger('open-chat', { chatId:ui.chatId }); }
  }
  else if (act === 'home') { const wasInApp = !!ui.app;
    ui.app = null; ui.chatId = null; ui.cc = false; ui.photoId = null; ui.thPostId = null; ui.smsKey = null; ui.dyPersonId = null;
    if (wasInApp) notifyTrigger('home'); }
  else if (act === 'cc') ui.cc = true;
  else if (act === 'cc-close' && e.target === t) ui.cc = false;
  else if (act === 'cc-toggle') { t.classList.toggle('on'); return; }
  else if (act === 'toggle') { t.querySelector('[data-switch]')?.classList.toggle('on'); return; }
  else return;
  rerender();
}
