// ===== 手机内各 App 的渲染 =====
// 约定：每个渲染函数返回 HTML 字符串；交互用 data-act 属性，统一在 phone.js 里分发。
// 手机内只有浏览/发送类动作，没有任何上传或编辑入口（那是编辑器的事）。

const owner = (app = 'wechat') => personById('owner', app); // 机主资料每个 app 单独一份
const empty = t => `<div class="empty">${t}<br>去左边编辑器里添加内容吧</div>`;
const tabbar = (items, on) => `<nav class="tabbar">${items.map(i =>
  i.decor
    ? `<span class="decor" aria-hidden="true"><span class="ic">${i.icon}</span>${i.label}</span>` // 装饰图标：样子在，不能点
    : `<button data-act="tab" data-tab="${i.id}" class="${i.id === on ? 'on' : ''}"><span class="ic">${i.icon}</span>${i.label}</button>`
).join('')}</nav>`;
const imgs = (list, cls='media') => (list || []).filter(Boolean).map(src => `<img loading="lazy" class="${cls}" src="${esc(src)}" alt="" draggable="false">`).join('');

/* ---------------- 微信（照 Daniel 2026-12-23 四张模板截图） ---------------- */
const wxUnreadTotal = () => state.wechat.chats.reduce((n,c)=>n+(c.dnd?0:(c.unread||0)),0);
const wxStatus = () => `<div class="wx-status"><span class="wx-clock">${fmtClock()}</span>${statusIcons()}</div>`;
function wxHeader(tab){
  if(tab==='me') return wxStatus();
  if(tab==='moments') return ''; // 朋友圈：状态栏/返回/相机都叠在封面大图上（见 wechatMoments）
  if(tab==='groups') return wxStatus()+`<div class="wx-topbar"><button class="wx-top-ic" data-act="tab" data-tab="contacts" aria-label="返回通讯录">‹</button><span class="wx-title">群聊</span><span class="wx-top-ic"></span></div>`;
  const n=wxUnreadTotal();
  const title=tab==='chats'?`微信${n?` (${n})`:''}`:tab==='contacts'?'通讯录':'发现';
  const left=tab==='chats'?'<span class="wx-top-ic">☆</span>':'<span class="wx-top-ic"></span>';
  const right=tab==='chats'?'<span class="wx-top-ic wx-plus">⊕</span>'
    :tab==='contacts'?'<span class="wx-top-ic"><svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="#111" stroke-width="1.7"><circle cx="10" cy="8" r="3.6"/><path d="M3.5 20c.8-3.6 3.4-5.4 6.5-5.4s5.7 1.8 6.5 5.4M18.5 5v6M15.5 8h6"/></svg></span>'
    :'<span class="wx-top-ic"></span>';
  return wxStatus()+`<div class="wx-topbar">${left}<span class="wx-title">${title}</span>${right}</div>`;
}
const wxSearch = `<div class="wx-search"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#b2b2b2" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>搜索</div>`;
function groupAvatar(c){
  if(c.avatar) return avatarHTML({name:c.name,avatar:c.avatar,color:'#8ab6f9'});
  const owner=ownerOf('wechat'); const members=[owner,...(c.members||[]).map(id=>personById(id,'wechat')),...(c.groupOnly||[])].slice(0,9);
  if(!members.length) return avatarHTML({name:c.name||'群',color:'#8ab6f9'});
  return `<span class="avatar wx-group-avatar n${members.length}">${members.map(m=>`<span class="avatar">${m.avatar?`<img loading="lazy" src="${esc(m.avatar)}" alt="">`:`<span style="background:${esc(m.color||'#a5c8f6')}">${esc((m.name||'?').slice(0,1))}</span>`}</span>`).join('')}</span>`;
}
function wechatChatList() {
  const chats=[...state.wechat.chats].sort((a,b)=>(b.pinned-a.pinned)||String(byTime(b.messages)[0]?.time||'').localeCompare(String(byTime(a.messages)[0]?.time||'')));
  if(!chats.length) return wxSearch+empty('还没有聊天');
  return wxSearch+`<div class="wx-chat-list">`+chats.map(c=>{
    const isGroup=c.type==='group';
    const p=isGroup?{name:c.name||'群聊',avatar:c.avatar,color:'#8ab6f9'}:personById(c.personId);
    const last=byTime(c.messages)[0];
    let preview=last?(last.kind==='voice'?'[语音]':last.kind==='sticker'?'[表情]':last.image&&!last.text?'[图片]':last.text||''):'';
    if(last&&isGroup&&last.from!=='owner') preview=personById(last.from).name+': '+preview;
    if(c.dnd&&c.unread) preview=`[${c.unread}条] `+preview;
    const badge=c.unread?(c.dnd?'<span class="wx-dot"></span>':`<span class="wx-badge">${c.unread>99?'99+':c.unread}</span>`):'';
    return `<button class="wx-chat-row${c.pinned?' pinned':''}" data-act="open-chat" data-id="${c.id}">
      <span class="wx-avatar-wrap">${isGroup?groupAvatar(c):avatarHTML(p)}${badge}</span>
      <span class="grow"><span class="wx-chat-name">${esc(isGroup?String(p.name).replace(/\s*[（(]\d+[）)]\s*$/,''):p.name)}${isGroup?` (${(c.members?.length||0)+(c.groupOnly?.length||0)+1})`:''}</span>
      <span class="wx-chat-preview">${esc(preview)}</span></span>
      <span class="wx-chat-side"><span class="wx-chat-time">${last?fmtTime(last.time):''}</span>${c.dnd?'<span class="wx-bell">🔕</span>':''}</span></button>`;
  }).join('')+'</div>';
}
function wechatContacts() {
  const groups=state.wechat.chats.filter(c=>c.type==='group');
  const rows=[['wx-new-friend','新的朋友',''],['wx-group','群聊','groups'],['wx-tag','标签',''],['wx-official','公众号',''],['wx-service-account','服务号',''],['wx-enterprise','企业微信联系人','']];
  const letter=p=>{const ch=(p.name||'#').trim().charAt(0).toUpperCase();return /[A-Z]/.test(ch)?ch:'#';};
  const sorted=[...peopleOf('wechat')].sort((a,b)=>letter(a).localeCompare(letter(b))||a.name.localeCompare(b.name,'zh'));
  let lastLetter='';
  const people=sorted.map(p=>{
    const l=letter(p),head=l!==lastLetter?`<div class="wx-section">${l}</div>`:'';
    lastLetter=l;
    return head+`<div class="wx-contact-row">${avatarHTML(p)}<span class="grow">${esc(p.name)}</span></div>`;
  }).join('');
  return wxSearch+`<div class="wx-contacts">`
    +rows.map(([ic,t,tab])=>tab
      ?`<button class="wx-contact-row" data-act="tab" data-tab="${tab}"><img loading="lazy" class="wx-contact-ic" src="${assetURL('assets/icons/' + ic + '.png')}" alt=""><span class="grow">${t}</span>${groups.length?`<span class="sub">${groups.length} 个</span>`:''}</button>`
      :`<div class="wx-contact-row"><img loading="lazy" class="wx-contact-ic" src="${assetURL('assets/icons/' + ic + '.png')}" alt=""><span class="grow">${t}</span></div>`).join('')
    +people+`<p class="wx-friend-count">共 ${peopleOf('wechat').length} 位朋友</p>`
    +`<div class="wx-index">⌕<br>${'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('').join('<br>')}</div></div>`;
}
function momentHTML(m) {
  const author = personById(m.authorId);
  const likes = (m.likes || []).map(l => l.personId ? personById(l.personId) : { name: l.name || '', avatar: l.avatar, color: l.color });
  // v48 机主点赞：勾选后机主进点赞列表（排第一，不重复）
  if (m.ownerLiked && !likes.some(p => p.name === owner().name)) likes.unshift(owner());
  // v67 点赞统一显示名字：机主自己的朋友圈也显示蓝灰名字串，不再头像墙
  const likeBox = likes.length || (m.comments || []).length ? `<div class="like-box">
    ${likes.length ? `<div class="like-row"><span class="heart">♡</span><span class="like-names">${likes.map(p => esc(p.name || '新朋友')).join(', ')}</span></div>` : ''}
    ${(m.comments || []).map(cm => {
      const cp = cm.personId ? personById(cm.personId) : { name: cm.name };
      return `<div class="comment"><span class="cn">${esc(cp.name)}</span>${cm.replyTo ? `回复<span class="cn">${esc(cm.replyTo)}</span>` : ''}：${esc(cm.text)}${cm.image ? ` <img loading="lazy" class="emo" src="${esc(cm.image)}" alt="">` : ''}</div>`;
    }).join('')}
  </div>` : '';
  const list = (m.images || []).filter(Boolean);
  // 长文先折起，点「全文」展开（照模板：正文几行 + 蓝灰「全文」）
  const text = m.text || '';
  const textHTML = !text ? '' : text.length > 115
    ? `<div class="m-text">${esc(text.slice(0, 115))}…<details class="m-full"><summary>全文</summary>${esc(text.slice(115))}</details></div>`
    : `<div class="m-text">${esc(text)}</div>`;
  return `<article class="moment">${avatarHTML(author)}<div class="grow">
    <div class="m-head"><span class="m-name">${esc(author.name)}</span><span class="m-drop" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#8a8a8e" stroke-width="2.4" stroke-linecap="round"><path d="m5 9 7 7 7-7"/></svg></span></div>
    ${textHTML}
    ${list.length ? `<div class="m-imgs ${list.length === 1 ? 'one' : ''}">${imgs(list, '')}</div>` : ''}
    ${m.location ? `<div class="m-loc">${esc(m.location)}</div>` : ''}
    <div class="m-meta"><span class="m-time">${fmtDate(m.time)}</span><span class="m-dots" aria-hidden="true"><i></i><i></i></span></div>
    ${likeBox}</div></article>`;
}
function wechatMoments() {
  const cover = state.wechat.profile.momentsCover; // 微信单独设置：封面/名字/头像只管微信
  const name = state.wechat.profile.name;
  return `<div class="wx-moments">
    <section class="moments-cover" style="${cover ? `background-image:url(${esc(cover)})` : ''}">
      <div class="moments-status"><span class="wx-clock">${fmtClock()}</span>${statusIcons(true)}</div>
      <div class="moments-nav">
        <button class="moments-back" data-act="tab" data-tab="discover" aria-label="返回发现"><svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4 7 12l8 8"/></svg></button>
        <span class="moments-cam" aria-hidden="true"><svg viewBox="0 0 28 24" width="29" height="25" fill="#fff"><path d="M9.5 3.5 11.2 1h5.6l1.7 2.5H24a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3v-13a3 3 0 0 1 3-3h5.5ZM14 19a5.2 5.2 0 1 0 0-10.4A5.2 5.2 0 0 0 14 19Zm0-2.2a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg></span>
      </div>
      <div class="moments-who"><span class="moments-owner-name">${esc(name)}</span>${avatarHTML(owner())}</div>
    </section>
    <div class="moments-feed">${state.wechat.moments.length ? byTime(state.wechat.moments).map(momentHTML).join('') : empty('还没有朋友圈')}</div>
  </div>`;
}
function wechatDiscover(){
  const latest=byTime(state.wechat.moments)[0];
  const author=latest?personById(latest.authorId):null;
  return `<div class="wx-discover"><button class="wx-discover-row" data-act="tab" data-tab="moments">
    <img loading="lazy" class="wx-moments-ic" src="assets/icons/moments.png" alt=""><span class="grow">朋友圈</span>
    ${author?`<span class="wx-avatar-wrap wx-discover-avatar">${avatarHTML(author)}<span class="wx-dot"></span></span>`:''}
    <span class="wx-chevron">›</span></button></div>`;
}
function wechatMe() {
  const o=state.wechat.profile,displayName=o.name;
  const row=(ic,label,tab='')=>tab
    ?`<button class="wx-me-row" data-act="tab" data-tab="${tab}"><img loading="lazy" src="${assetURL('assets/icons/' + ic + '.png')}" alt=""><span class="grow">${label}</span><span class="wx-chevron">›</span></button>`
    :`<div class="wx-me-row"><img loading="lazy" src="${assetURL('assets/icons/' + ic + '.png')}" alt=""><span class="grow">${label}</span><span class="wx-chevron">›</span></div>`;
  return `<div class="wx-me">
    <div class="wx-me-head">${avatarHTML(owner())}
      <div class="grow"><div class="wx-me-name">${esc(displayName)}</div>
      <div class="wx-me-id">微信号：${esc(o.id||o.name)}</div>
      <div class="wx-me-pills"><span class="wx-pill">＋ 状态</span>
      ${peopleOf('wechat').length?`<span class="wx-pill wx-friends-pill"><span class="wx-mini-stack">${peopleOf('wechat').slice(0,3).map(p=>avatarHTML(p,'round')).join('')}</span>等 ${peopleOf('wechat').length} 个朋友<span class="wx-pill-dot"></span></span>`:''}</div>
      ${o.signature?`<div class="sub" style="margin-top:8px">${esc(o.signature)}</div>`:''}</div>
      <span class="wx-me-side"><img loading="lazy" class="wx-qr" src="assets/icons/wx-me-qr.png" alt="" aria-hidden="true"><span class="wx-chevron">›</span></span></div>
    <div class="wx-me-group">${row('wx-me-service','服务')}</div>
    <div class="wx-me-group">${row('wx-me-fav','收藏')}${row('wx-me-moments','朋友圈','moments')}${row('wx-me-works','作品')}${row('wx-me-shop','小店与卡包')}${row('wx-me-emoji','表情')}</div>
    <div class="wx-me-group">${row('wx-me-settings','设置')}</div>
  </div>`;
}
function wxTabbar(on){
  const n=wxUnreadTotal();
  const icons={
    chats:'<svg viewBox="0 0 28 28"><path d="M14 3.5c5.8 0 10.5 4 10.5 9S19.8 21.5 14 21.5c-1.2 0-2.4-.2-3.5-.5L5 24l1.6-4.2C4.6 18.2 3.5 15.5 3.5 12.5c0-5 4.7-9 10.5-9Z"/></svg>',
    contacts:'<svg viewBox="0 0 28 28"><circle cx="12" cy="8.5" r="4"/><path d="M4 24c.9-4.5 4-6.8 8-6.8s7.1 2.3 8 6.8M21 11h5M21 15.5h5"/></svg>',
    discover:'<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="10.5"/><path d="m18.5 9.5-2.2 6.8-6.8 2.2 2.2-6.8Z"/></svg>',
    me:on==='me'?'<svg viewBox="0 0 28 28" class="wx-me-solid"><circle cx="14" cy="8" r="4.6"/><path d="M4.6 25c1-6.1 4.9-9.3 9.4-9.3s8.4 3.2 9.4 9.3Z"/></svg>':'<svg viewBox="0 0 28 28"><circle cx="14" cy="8.5" r="4.2"/><path d="M5 24c1.1-4.8 4.7-7.2 9-7.2s7.9 2.4 9 7.2"/></svg>'};
  const items=[['chats','微信'],['contacts','通讯录'],['discover','发现'],['me','我']];
  return `<nav class="wx-tabbar">${items.map(([id,label])=>`<button data-act="tab" data-tab="${id}" class="${id===on?'on':''}">
    <span class="wx-tab-ic">${icons[id]}${id==='chats'&&n?`<span class="wx-badge">${n>99?'99+':n}</span>`:''}${id==='discover'?'<span class="wx-dot"></span>':''}</span><span>${label}</span></button>`).join('')}</nav>`;
}
function renderWechat(tab = 'chats') {
  const body = tab === 'chats' ? wechatChatList()
    : tab === 'contacts' ? wechatContacts()
    : tab === 'groups' ? `<div class="wx-chat-list">${state.wechat.chats.filter(c=>c.type==='group').map(c=>`<button class="wx-chat-row" data-act="open-chat" data-id="${c.id}"><span class="wx-avatar-wrap">${groupAvatar(c)}</span><span class="grow"><span class="wx-chat-name">${esc(c.name)} (${(c.members?.length||0)+(c.groupOnly?.length||0)+1})</span></span></button>`).join('')||empty('还没有群聊')}</div>`
    : tab === 'discover' ? wechatDiscover()
    : tab === 'moments' ? wechatMoments()
    : wechatMe();
  return { title:'微信', hideBar:true, noHomeBtn:true,
    body:`<div class="wx-app wx-${tab}">${wxHeader(tab)}${body}</div>`,
    footer: tab==='moments' ? '' : wxTabbar(tab==='groups'?'contacts':tab) }; // 朋友圈页无底栏，照模板
}
function renderChat(chatId) {
  const c = state.wechat.chats.find(x => x.id === chatId);
  if (!c) return { title:'微信', body: empty('聊天不存在') };
  const title = c.type === 'group' ? `${c.name}（${(c.members?.length || 0) + (c.groupOnly?.length || 0) + 1}）` : personById(c.personId).name;
  let lastDay = '';
  const body = byTime(c.messages,'asc').map(m => {
    const me = m.from === 'owner', p = personById(m.from);
    const day = (m.time || '').slice(0, 10);
    const sep = day !== lastDay ? `<div class="msg-time">${fmtTime(m.time)}</div>` : '';
    lastDay = day;
    return sep + `<div class="msg-row ${me ? 'me' : ''}">${avatarHTML(p)}
      <div>${c.type === 'group' && !me ? `<div class="msg-name">${esc(p.name)}</div>` : ''}
      ${m.kind === 'voice' ? `<div class="bubble wx-voice"><span>${esc(m.seconds || 3)}″</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 0 6"/><path d="M9.5 6.5a10 10 0 0 1 0 11"/><path d="M13 4a14 14 0 0 1 0 16"/></svg></div>${m.text ? `<div class="wx-transcript">${esc(m.text)}</div>` : ''}${m.audio ? `<audio class="wx-voice-audio" controls src="${esc(m.audio)}"></audio>` : ''}`
        : m.image && !m.text ? `<img loading="lazy" class="msg-img" src="${esc(m.image)}" alt="">` : `<div class="bubble">${m.image ? `<img loading="lazy" src="${esc(m.image)}" alt="">` : ''}${esc(m.text)}</div>`}
      ${m.quote ? `<div class="wx-quote">${esc(m.quote.name)}：${esc(m.quote.text)}</div>` : ''}</div></div>`;
  }).join('') || empty('还没有消息，去编辑器添加');
  const stickers = state.wechat.stickers.length ? `<div style="display:flex;gap:8px;padding:8px 12px;background:#f7f7f7;overflow-x:auto">${state.wechat.stickers.map(s => `<img loading="lazy" src="${esc(s)}" style="width:56px;height:56px;object-fit:contain" alt="">`).join('')}</div>` : '';
  const unread = state.wechat.chats.reduce((n, x) => n + (x.id === c.id || x.dnd ? 0 : x.unread || 0), 0);
  return { title, hideBar:true, body: `<div class="wx-chat-head"><button data-act="back-chat">‹${unread ? `<span class="wx-unread-badge">${unread}</span>` : ''}</button><span class="wx-chat-title">${esc(title)}</span><span class="wx-chat-more">${dotsIcon}</span></div><div class="chat-bg">${body}</div>`,
    footer: stickers + `<div class="chat-input"><span class="ic round"><svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 0 6"/><path d="M9.5 6.5a10 10 0 0 1 0 11"/><circle cx="15" cy="12" r="1.4" fill="#191919" stroke="none"/></svg></span><span class="box" aria-hidden="true">可按住 <b>转文字</b></span><span class="ic round"><svg viewBox="0 0 24 24"><circle cx="8.6" cy="9.6" r="1.15" fill="#191919" stroke="none"/><circle cx="15.4" cy="9.6" r="1.15" fill="#191919" stroke="none"/><path d="M6.8 13.6a6.2 6.2 0 0 0 10.4 0"/></svg></span><span class="ic round"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12"/></svg></span></div>` };
}

/* ---------------- Bubble：机主是 ARTIST，机主右边绿气泡、粉丝左边白气泡（Daniel 2026-12-23 更正） ---------------- */
function renderBubble(tab = 'chat') {
  const b = state.bubble;
  const days = `<span class="b-days"><i>bubble</i> <span class="b-heart">❤</span> <b>+${esc(b.days)}</b></span>`;
  if (tab === 'profile') return { title:'', hideBar:true, noHomeBtn:true, body:
    `<div class="b-profile" style="${b.background ? `background-image:url(${esc(b.background)})` : ''}">
      <div class="b-prof-status"><span>${fmtClock()}</span>${statusIcons(true)}</div>
      <button class="b-prof-x" data-act="tab" data-tab="chat" aria-label="关闭">✕</button>
      <span class="b-prof-trans" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M18.6 2.8v3.6h-3.6"/></svg><i>A</i></span>
      <div class="b-prof-main">
        ${avatarHTML({ name:b.name, avatar:b.avatar, color:'#f2a7bb' }, 'round')}
        <div class="b-prof-name"><span class="artist-tag">ARTIST</span> ${esc(b.name)}</div>
        <div class="b-prof-bio">${esc(b.bio)}</div>
        <div class="b-prof-days">${days}</div>
        <span class="b-prof-home">${esc(b.name.split(' ')[0])}的主页 <span>›</span></span>
      </div>
    </div>` };
  const msgs = b.messages.length ? byTime(b.messages,'asc').map(m => {
    const me = m.from === 'owner';
    const p = me ? { name:b.name, avatar:b.avatar, color:'#f2a7bb' } : personById(m.from, 'bubble');
    if (me) return `<div class="b-msg me">
      <div class="b-col"><div class="b-who right"><span class="artist-tag">ARTIST</span> ${esc(b.name)}</div>
      <div class="b-bubble-row me"><span class="b-meta"><span class="b-check">✓</span><span class="b-time">${fmtTime(m.time)}</span></span>
      ${m.image ? `<div class="b-bubble b-bubble-img"><img loading="lazy" class="b-msg-img" src="${esc(m.image)}" alt="">${m.text ? `<span class="b-img-text">${esc(m.text)}</span>` : ''}</div>` : `<div class="b-bubble">${esc(m.text)}</div>`}</div></div>${avatarHTML(p)}</div>`; // v84 机主图片消息：右边绿气泡里显示图片，可带文字
    return `<div class="b-msg">${avatarHTML(p)}
      <div class="b-col"><div class="b-who">${esc(p.name)}</div>
      <div class="b-bubble-row"><div class="b-bubble">${esc(m.text)}</div><span class="b-time">${fmtTime(m.time)}</span></div></div></div>`;
  }).join('') : empty('还没有 Bubble 消息');
  return { title:'', hideBar:true, noHomeBtn:true, body:
    `<div class="bubble-app">
      <div class="b-status"><span>${fmtClock()}</span>${statusIcons()}</div>
      <div class="b-head"><button class="b-back" data-act="app-back" aria-label="返回">‹</button>
        <button class="b-title" data-act="tab" data-tab="profile">${esc(b.name)}</button>
        <span class="b-head-ic"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></span>
        <button class="b-head-dots" data-act="tab" data-tab="profile" aria-label="主页">${dotsIcon}</button></div>
      <div class="b-days-row">${days}</div>
      <div class="b-list">${msgs}</div>
    </div>`,
    footer: `<div class="b-input"><span class="b-input-box" aria-hidden="true"></span><span class="b-smile"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2"/><circle cx="9" cy="9.5" r=".6" fill="currentColor"/><circle cx="15" cy="9.5" r=".6" fill="currentColor"/></svg></span><span class="b-send" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.5 12 5.5l6 6"/></svg></span></div>` };
}

/* ---------------- 社交类通用 ---------------- */
function socialPost(p, app) {
  const a = p.authorId === 'owner' ? null : personById(p.authorId, app);
  return `<article class="post">
    <div class="row">${avatarHTML(a || owner(app), 'round')}<b>${esc(a ? a.name : owner(app).name)}</b>
    ${p.authorId === 'owner' ? '<span class="verified">✔</span>' : ''}<span class="sub">${fmtDate(p.time)}</span></div>
    ${p.title ? `<div style="font-weight:600;margin-top:8px">${esc(p.title)}</div>` : ''}
    ${p.text ? `<div style="margin-top:6px;line-height:1.55;white-space:pre-wrap">${esc(p.text)}</div>` : ''}
    ${imgs(p.images)}
    ${(p.likers || []).length ? `<div class="row" style="margin-top:6px">${p.likers.map(l => avatarHTML(l.personId ? personById(l.personId, app) : l, 'round')).join('')}<span class="sub">${p.likers.length} 人赞了</span></div>` : ''}
    <div class="acts"><span>♡ ${esc(p.likes || '')}</span><span>💬 ${esc(p.comments ?? p.replies ?? '')}</span>${p.reposts !== undefined ? `<span>🔁 ${esc(p.reposts)}</span>` : ''}<span>↗</span></div>
    ${(p.commentList || []).length ? `<div class="wb-comment-dark">${byTime(p.commentList,'asc').map(cm => `<div class="comment"><span class="cn">${esc(cm.personId ? personById(cm.personId, 'weibo').name : cm.name)}</span>${cm.replyTo ? `回复<span class="cn">${esc(cm.replyTo)}</span>` : ''}：${esc(cm.text)}</div>`).join('')}</div>` : ''}
  </article>`;
}

/* ---------------- Instagram（照 Daniel 2026-12-23 浅色模板） ---------------- */
const blueV = '<svg class="blue-v" viewBox="0 0 24 24" role="img" aria-label="蓝V认证"><polygon fill="#0095f6" points="12.00,0.90 14.41,3.02 17.55,2.39 18.58,5.42 21.61,6.45 20.98,9.59 23.10,12.00 20.98,14.41 21.61,17.55 18.58,18.58 17.55,21.61 14.41,20.98 12.00,23.10 9.59,20.98 6.45,21.61 5.42,18.58 2.39,17.55 3.02,14.41 0.90,12.00 3.02,9.59 2.39,6.45 5.42,5.42 6.45,2.39 9.59,3.02"/><path fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="m8.2 12.4 2.5 2.5 5.1-5.4"/></svg>';
const igVerified = blueV;
const igIcon = {
  plus:'<svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg>',
  heart:'<svg viewBox="0 0 24 24"><path d="M12 20.3S3.8 15.2 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.6-8.2 10.7-8.2 10.7Z"/></svg>',
  heartFill:'<svg viewBox="0 0 24 24"><path fill="#ff2d55" stroke="#ff2d55" d="M12 20.3S3.8 15.2 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.6-8.2 10.7-8.2 10.7Z"/></svg>',
  comment:'<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.2-5A8.5 8.5 0 1 1 21 11.5Z"/></svg>',
  repost:'<svg viewBox="0 0 24 24"><path d="M17 3.5 20.5 7 17 10.5M20.5 7H8a5 5 0 0 0-5 5M7 20.5 3.5 17 7 13.5M3.5 17H16a5 5 0 0 0 5-5"/></svg>',
  send:'<svg viewBox="0 0 24 24"><path d="M21 3 10.2 13.8M21 3l-6.8 18-3.4-7.6L3.2 10Z"/></svg>',
  save:'<svg viewBox="0 0 24 24"><path d="M6 3.5h12V21l-6-4.2L6 21Z"/></svg>',
  home:'<svg viewBox="0 0 24 24"><path class="fill" d="M12 3 3 10.5V21h6v-6h6v6h6V10.5Z"/></svg>',
  reels:'<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="m10 8.8 5.2 3.2-5.2 3.2Z"/></svg>',
  search:'<svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',
  me:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.2" r="3.2"/><path d="M5.8 19.2c1.3-2.8 3.5-4.2 6.2-4.2s4.9 1.4 6.2 4.2"/></svg>',
  grid:'<svg viewBox="0 0 24 24"><path class="fill" d="M4 4h4.5v4.5H4Zm5.8 0h4.4v4.5h-4.4ZM15.5 4H20v4.5h-4.5ZM4 9.8h4.5v4.4H4Zm5.8 0h4.4v4.4h-4.4Zm5.7 0H20v4.4h-4.5ZM4 15.5h4.5V20H4Zm5.8 0h4.4V20h-4.4Zm5.7 0H20V20h-4.5Z"/></svg>',
  tag:'<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.6c1.2-2.4 3.2-3.6 5.8-3.6s4.6 1.2 5.8 3.6"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/></svg>',
  threads:'<svg viewBox="0 0 24 24"><path d="M15.5 6.2c2.8 1.1 4.5 3.4 4.5 6.3 0 4.2-3.4 7.5-8 7.5S4 16.7 4 12s3.6-8 8-8c3.4 0 6.2 1.8 7.4 4.6M15.8 9.1c-.7-1-1.9-1.6-3.3-1.6-2.3 0-4 2-4 4.5s1.7 4.5 4 4.5c1.8 0 3.2-1.1 3.7-2.9.3-1.2-.2-2.5-1.3-3-1-.5-2.4 0-3 1.1"/></svg>',
};
function igAuthor(p) {
  const pr = state.social.instagram.profile;
  if (p.authorId === 'owner') return { name:pr.username || pr.name, avatar:pr.avatar, color:pr.color || '#f2a7bb', verified:pr.verified !== false, location:p.location || '' };
  const a = personById(p.authorId, 'instagram');
  return { name:a.username || a.name, avatar:a.avatar, color:a.color, verified:!!a.verified, location:p.location || a.location || '' };
}
function igPersonRef(ref) {
  if (ref?.personId) { const a = personById(ref.personId, 'instagram'); return { name:a.username || a.name, avatar:a.avatar, color:a.color, verified:!!a.verified }; }
  return { name:ref?.name || '', avatar:ref?.avatar || '', color:ref?.color || '#f2a7bb', verified:!!ref?.verified };
}
function igPost(p) {
  const a = igAuthor(p), images = (p.images || []).filter(Boolean);
  // 点赞行只显示填了用户名的点赞人：没填名字的不占位（不显示「? TA 赞了」）
  const likers = (p.likers || []).map(igPersonRef).filter(l => (l.name || '').trim());
  // v48 机主点赞：红心 + 机主进点赞行（头像叠放第一、名字在前，不重复）
  if (p.ownerLiked) {
    const pr = state.social.instagram.profile, me = { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb', verified: pr.verified !== false };
    if (me.name && !likers.some(l => l.name === me.name)) likers.unshift(me);
  }
  const media = images.length
    ? `<div class="ig-media-wrap"><div class="ig-carousel" data-ig-carousel>${images.map(src => `<img loading="lazy" class="ig-media" src="${esc(src)}" alt="" draggable="false">`).join('')}</div>${images.length > 1 ? `<span class="ig-count">1/${images.length}</span>` : ''}</div>
       ${images.length > 1 ? `<div class="ig-dots">${images.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}`
    : '<div class="ig-media ig-empty">在编辑器添加图片</div>';
  // v52 点赞行：粗体用户名 +「和其他用户赞了」（点赞总数大于 1 或多位点赞人时，
  // 即使编辑器只填了一位点赞人也这样显示，照 IG 截图）；点赞人不带蓝V。
  const likeCountRaw = String(p.likes ?? '').trim();
  const likeCountNum = parseFloat(likeCountRaw.replace(/,/g, ''));
  const hasOtherLikers = likers.length > 1 || /[wk万千]/i.test(likeCountRaw) || (Number.isFinite(likeCountNum) && likeCountNum > 1);
  const likeText = likers.length ? `<b>${esc(likers[0].name)}</b>${hasOtherLikers ? ' 和其他用户赞了' : ' 赞了'}` : '';
  return `<article class="ig-post">
    <header class="ig-post-head"><span class="ig-ava-ring">${avatarHTML(a,'round')}</span>
      <span class="grow"><span class="ig-user">${esc(a.name)}${a.verified ? igVerified : ''}</span>
      ${a.location ? `<span class="ig-location">${esc(a.location)}</span>` : ''}</span>
      <span class="ig-menu" aria-hidden="true"><i></i><i></i></span></header>
    ${media}
    <div class="ig-actions">
      <span class="ig-act${p.ownerLiked ? ' ig-liked' : ''}">${p.ownerLiked ? igIcon.heartFill : igIcon.heart}${p.likes ? `<b>${esc(p.likes)}</b>` : ''}</span>
      <span class="ig-act">${igIcon.comment}${(p.comments || (p.commentList || []).length) ? `<b>${esc(p.comments || (p.commentList || []).length)}</b>` : ''}</span>
      <span class="ig-act">${igIcon.repost}${p.shares ? `<b>${esc(p.shares)}</b>` : ''}</span>
      <span class="ig-act">${igIcon.send}${p.sends ? `<b>${esc(p.sends)}</b>` : ''}</span>
      <span class="ig-act ig-save">${igIcon.save}</span>
    </div>
    ${likers.length ? `<div class="ig-likers"><span class="stack">${likers.map(l => avatarHTML(l,'round')).join('')}</span><span>${likeText}</span></div>` : ''}
    ${p.text ? `<div class="ig-caption"><b>${esc(a.name)}${a.verified ? blueV : ''}</b> ${esc(p.text)}</div>` : ''}
    ${byTime(p.commentList || [],'asc').filter(cm => (cm.text || '').trim() || igPersonRef(cm).name.trim()).map(cm => { const c = igPersonRef(cm); return `<div class="ig-comment"><span class="ig-comment-main"><b>${esc(c.name.trim() || '新朋友')}${c.verified ? blueV : ''}</b> ${esc(cm.text || '')}</span><span class="ig-comment-heart" aria-hidden="true">${igIcon.heart}</span></div>`; }).join('')}
    <div class="ig-time">${fmtDate(p.time)}</div>
  </article>`;
}
const igStatus = () => `<div class="ig-status"><span>${fmtClock()}</span>${statusIcons()}</div>`;
const igCapsule = tab => `<nav class="ig-capsule" aria-label="Instagram 底栏">
  <button data-act="tab" data-tab="home" class="${tab === 'home' ? 'on' : ''}" aria-label="主页">${igIcon.home}</button>
  <span class="decor" aria-hidden="true">${igIcon.reels}</span>
  <span class="decor" aria-hidden="true">${igIcon.send}</span>
  <span class="decor" aria-hidden="true">${igIcon.search}</span>
  <button data-act="tab" data-tab="me" class="${tab === 'me' ? 'on' : ''}" aria-label="我">${igIcon.me}</button>
</nav>`;
function igHome(s) {
  const pr = s.profile;
  const stories = [{ name:'你的快拍', person:{ name:pr.username || pr.name, avatar:pr.avatar, color:pr.color || '#f2a7bb' }, mine:true },
    ...peopleOf('instagram').map(pp => ({ name:pp.username || pp.name, person:pp }))];
  return `${igStatus()}
  <header class="ig-top"><span class="ig-top-ic">${igIcon.plus}</span>
    <span class="ig-wordmark">Instagram <span class="ig-chev">⌄</span></span>
    <span class="ig-top-ic ig-heart-dot">${igIcon.heart}<i></i></span></header>
  <section class="ig-stories">${stories.map(st => `<div class="ig-story">
      <span class="ring ${st.mine ? 'mine' : ''}">${avatarHTML(st.person,'round')}${st.mine ? '<i class="ig-story-plus">+</i>' : ''}</span>
      <span class="ig-story-name">${esc(st.name)}</span></div>`).join('')}</section>
  ${s.posts.length ? byTime(s.posts).map(igPost).join('') : empty('还没有帖子')}`;
}
function igMe(s) {
  const pr = s.profile, mine = s.posts.filter(p => p.authorId === 'owner');
  // v52 发现用户：编辑器单独添加的推荐用户；没自定义过（null）时沿用其他人前 6 位
  const discover = Array.isArray(s.discoverUsers) ? s.discoverUsers.map(igPersonRef).filter(pp => (pp.name || '').trim()) : peopleOf('instagram').slice(0, 6);
  return `${igStatus()}
  <header class="ig-me-top"><span class="ig-top-ic">${igIcon.plus}</span>
    <span class="ig-me-user">${pr.locked ? `<span class="ig-lock">${igIcon.lock}</span>` : ''}${esc(pr.username || pr.name)}${pr.verified !== false ? blueV : ''}<span class="ig-chev">⌄</span></span>
    <span class="ig-me-tools"><span class="ig-threads-ic">${igIcon.threads}</span><span class="ig-burger"><i></i><i></i><i></i></span></span></header>
  <section class="ig-profile">
    <div class="ig-profile-main">
      <span class="ig-note-wrap${pr.note ? ' has-note' : ''}">${pr.note ? `<span class="ig-note">${esc(pr.note)}</span>` : ''}<span class="ig-profile-ava">${avatarHTML({name:pr.name,avatar:pr.avatar,color:pr.color || '#f2a7bb'},'round')}<i class="ig-profile-plus" aria-hidden="true">+</i></span></span>
      <div class="ig-profile-stats">
        <span><b>${esc(pr.postsCount || mine.length)}</b><small>篇帖子</small></span>
        <span><b>${esc(pr.followers || '0')}</b><small>位粉丝</small></span>
        <span><b>${esc(pr.following || '0')}</b><small>关注</small></span>
      </div>
    </div>
    ${pr.name || pr.bio ? `<div class="ig-profile-bio"><b>${esc(pr.name)}</b>${pr.bio ? `<span>${esc(pr.bio)}</span>` : ''}</div>` : ''}
    <div class="ig-profile-btns"><span>编辑主页</span><span>分享主页</span><span class="ig-add-person" aria-label="添加用户"><svg viewBox="0 0 28 24" aria-hidden="true"><path d="M7 5v14M0.5 12h13" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round"/><circle cx="20.5" cy="8" r="3.6" fill="#6d28a8"/><path d="M14.8 20.5c.8-3.5 3-5.2 5.7-5.2s4.9 1.7 5.7 5.2Z" fill="#6d28a8"/></svg></span></div>
  </section>
  ${discover.length ? `<section class="ig-discover"><header><b>发现用户</b><span>显示全部</span></header>
    <div class="ig-discover-row">${discover.map(pp => `<article class="ig-discover-card"><i class="ig-card-x">×</i>
      <span class="ig-discover-ava">${avatarHTML(pp,'round')}</span><b class="ig-discover-name"><span>${esc(pp.username || pp.name)}</span>${pp.verified ? blueV : ''}</b><small>推荐用户</small><span class="ig-follow-btn">关注</span></article>`).join('')}</div></section>` : ''}
  <nav class="ig-profile-tabs"><span class="on">${igIcon.grid}</span><span>${igIcon.reels}</span><span>${igIcon.repost}</span><span>${igIcon.tag}</span></nav>
  <section class="ig-grid">${mine.length ? mine.map(p => {
      const images = (p.images || []).filter(Boolean);
      return `<div class="ig-grid-cell">${images.length ? `<img loading="lazy" src="${esc(images[0])}" alt="">` : `<span>${esc((p.text || '帖子').slice(0, 18))}</span>`}${images.length > 1 ? '<i class="ig-multi">▣</i>' : ''}</div>`;
    }).join('') : '<div class="ig-grid-empty">还没有机主帖子，去编辑器添加吧</div>'}</section>`;
}
function renderInstagram(tab = 'home') {
  const s = state.social.instagram;
  return { title:'Instagram', hideBar:true, noHomeBtn:true,
    body:`<div class="ig-app">${tab === 'me' ? igMe(s) : igHome(s)}</div>`,
    footer: igCapsule(tab) };
}

/* ---------------- Threads（照 Daniel 2026-12-23 浅色模板；主页/我的可点，串文点开看评论详情） ---------------- */
const thIcon = {
  threads: igIcon.threads,
  search: igIcon.search, heart: igIcon.heart, comment: igIcon.comment,
  repost: igIcon.repost, send: igIcon.send, save: igIcon.save, plus: igIcon.plus,
  gear:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>',
  share:'<svg viewBox="0 0 24 24"><path d="M12 15V4M7.5 8 12 3.5 16.5 8M5 13v7h14v-7"/></svg>',
  homeSolid:'<svg viewBox="0 0 24 24"><path class="fill" d="M12 2.8 2.8 10.6c-.6.5-.9 1.2-.9 2V20a1.6 1.6 0 0 0 1.6 1.6h4.7v-6.2h7.6v6.2h4.7A1.6 1.6 0 0 0 22.1 20v-7.4c0-.8-.3-1.5-.9-2Z"/></svg>',
  heartFill:'<svg viewBox="0 0 24 24"><path class="fill" fill="#ff2d55" stroke="#ff2d55" d="M12 20.3S3.8 15.2 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.6-8.2 10.7-8.2 10.7Z"/></svg>',
  homeLine:'<svg viewBox="0 0 24 24"><path d="M12 3.2 3.4 10.8V20a1.4 1.4 0 0 0 1.4 1.4h4.4v-6h5.6v6h4.4A1.4 1.4 0 0 0 20.6 20v-9.2Z"/></svg>',
  bell:'<svg viewBox="0 0 24 24"><path d="M12 3a5.5 5.5 0 0 0-5.5 5.5V13l-1.7 3.2a.8.8 0 0 0 .7 1.2h13a.8.8 0 0 0 .7-1.2L17.5 13V8.5A5.5 5.5 0 0 0 12 3Zm-2.4 16a2.6 2.6 0 0 0 4.8 0M9.6 12.6l1.8 1.8 3.2-3.4"/></svg>',
  chart:'<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 16v-4M12 16V8M16 16v-6"/></svg>',
  image:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 3 3 3-3 5 5"/></svg>',
  sticker:'<svg viewBox="0 0 24 24"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M16 3v5h5M8.5 13h.01M15.5 13h.01M9 16.5c1.8 1.4 4.2 1.4 6 0"/></svg>',
  expand:'<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>',
};
function thTime(t) {
  if (!t) return '';
  const d = parseTime(t);
  if (!d) return String(t).slice(0, 10);
  const diff = dayDiff(d);
  if (diff === 0) return '今天';
  if (diff > 0 && diff < 30) return diff + '天';
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}
function thAuthor(p) {
  const pr = state.social.threads.profile;
  if (p.authorId === 'owner') return { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb', mine: true, verified: pr.verified !== false };
  const a = personById(p.authorId, 'threads');
  return { name: a.username || a.name, avatar: a.avatar, color: a.color, mine: false, verified: !!a.verified };
}
function thActs(o) {
  // v48/v84：帖子和评论红心都只看机主是否点赞（ownerLiked），不按点赞数自动变红
  const heart = o.ownerLiked ? `<span class="th2-liked">${thIcon.heartFill}${o.likes ? `<b>${esc(o.likes)}</b>` : ''}</span>`
    : `<span>${thIcon.heart}${o.likes ? `<b>${esc(o.likes)}</b>` : ''}</span>`;
  return `<div class="th2-acts">${heart}
    <span>${thIcon.comment}${o.replies ? `<b>${esc(o.replies)}</b>` : ''}</span>
    <span>${thIcon.repost}${o.shares ? `<b>${esc(o.shares)}</b>` : ''}</span>
    <span>${thIcon.send}${o.sends ? `<b>${esc(o.sends)}</b>` : ''}</span>
    <span>${thIcon.save}</span></div>`;
}
function thReply(cm, detail) {
  const c = cm.personId ? personById(cm.personId, 'threads') : cm;
  const who = { name: c.username || c.name || '', avatar: c.avatar, color: c.color };
  return `<article class="th2-reply${detail ? ' th2-reply-detail' : ''}">
    <div class="th2-ava">${avatarHTML(who, 'round')}</div>
    <div class="th2-main">
      <div class="th2-head"><b>${esc(who.name)}${c.verified ? blueV : ''}</b><span class="th2-time">${thTime(cm.time)}</span>
        ${detail ? `<span class="th2-at">${thIcon.threads}</span>` : `<span class="th2-dots">${dotsIcon}</span>`}</div>
      ${cm.replyTo ? `<div class="th2-replyto">回复 ${esc(cm.replyTo)}</div>` : ''}
      ${cm.text ? `<div class="th2-text">${esc(cm.text)}</div>` : ''}
      ${thActs(cm)}
    </div></article>`;
}
function thQuote(p) {
  if (!p.quoteText && !p.quoteName && !p.quoteImage) return '';
  const who = { name: p.quoteName || '', avatar: p.quoteAvatar, color: '#b8e6d5' };
  return `<div class="th2-quote">
    <div class="th2-quote-head">${avatarHTML(who, 'round')}<b>${esc(p.quoteName || '')}</b>${p.quoteTime ? `<span class="th2-time">${thTime(p.quoteTime)}</span>` : ''}</div>
    ${p.quoteText ? `<div class="th2-text">${esc(p.quoteText)}</div>` : ''}
    ${p.quoteImage ? `<img loading="lazy" class="th2-quote-img" src="${esc(p.quoteImage)}" alt="">` : ''}
  </div>`;
}
function thPost(p) {
  const a = thAuthor(p), images = (p.images || []).filter(Boolean);
  const media = images.length ? `<div class="th2-media">${images.map(src => `<img loading="lazy" src="${esc(src)}" alt="">`).join('')}${images.length > 1 ? `<span class="th2-count">1/${images.length}</span>` : ''}</div>` : '';
  const text = p.text ? (p.dashed
    ? `<div class="th2-dashed">${esc(p.text)}</div>`
    : `<div class="th2-text">${esc(p.text)}</div>`) : '';
  // 主页/我的页只显示串文本身，评论点开详情才看得到
  return `<article class="th2-post" data-act="th-open" data-id="${esc(p.id)}">
    <div class="th2-ava">${avatarHTML(a, 'round')}${a.mine ? '' : '<i class="th2-plus">+</i>'}</div>
    <div class="th2-main">
      <div class="th2-head"><b>${esc(a.name)}${a.verified ? blueV : ''}</b><span class="th2-time">${thTime(p.time)}</span>
        <span class="th2-at">${thIcon.threads}</span></div>
      ${text}${thQuote(p)}${media}
      ${thActs({ ...p, replies: p.replies || (p.commentList || []).length || '' })}
    </div></article>`;
}
function thDetail(s, p) {
  const pr = s.profile, a = thAuthor(p), images = (p.images || []).filter(Boolean);
  const me = { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb' };
  const comments = byTime(p.commentList || [],'asc');
  return `${thStatus()}
  <header class="th2-detail-top">
    <button class="th2-back" data-act="th-back" aria-label="返回">‹</button>
    <span class="th2-detail-title"><b>串文</b>${p.views ? `<small>${esc(p.views)}次浏览 ›</small>` : ''}</span>
    <span class="th2-detail-tools"><span>${thIcon.bell}</span><span class="th2-circle-dots">${dotsIcon}</span></span>
  </header>
  <article class="th2-detail-post">
    <div class="th2-detail-author"><span class="th2-ava">${avatarHTML(a, 'round')}</span>
      <b>${esc(a.name)}${a.verified ? blueV : ''}</b><span class="th2-time">${thTime(p.time)}</span></div>
    ${p.text ? `<div class="th2-detail-text">${esc(p.text)}</div>` : ''}
    ${thQuote(p)}
    ${images.length ? `<div class="th2-media">${images.map(src => `<img loading="lazy" src="${esc(src)}" alt="">`).join('')}${images.length > 1 ? `<span class="th2-count">1/${images.length}</span>` : ''}</div>` : ''}
    <div class="th2-detail-acts">${thActs({ ...p, replies: p.replies || comments.length || '' })}<span class="th2-chart">${thIcon.chart}</span></div>
  </article>
  <div class="th2-sort"><span class="th2-sort-pill">↑↓&nbsp; 最相关</span><span class="th2-sort-pill">☰&nbsp; 全部</span><span class="th2-sort-more">动态 ›</span></div>
  ${comments.length ? comments.map(cm => thReply(cm, true)).join('') : '<div class="th2-no-comments">还没有评论</div>'}`;
}
function thDetailFooter(s) {
  const pr = s.profile;
  const me = { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb' };
  return `<div class="th2-add-comment">${avatarHTML(me, 'round')}<span class="grow">添加到串文...</span>
    <span>${thIcon.image}</span><span>${thIcon.sticker}</span><span class="th2-gif">GIF</span><span>${thIcon.expand}</span></div>`;
}
const thStatus = () => `<div class="th2-status"><span>${fmtClock()}</span>${statusIcons()}</div>`;
function thCapsule(tab) {
  const pr = state.social.threads.profile;
  const me = { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb' };
  return `<nav class="th2-capsule" aria-label="Threads 底栏">
    <button data-act="tab" data-tab="home" class="${tab === 'home' ? 'on' : ''}" aria-label="主页">${tab === 'home' ? thIcon.homeSolid : thIcon.homeLine}</button>
    <span class="decor" aria-hidden="true">${thIcon.send}</span>
    <span class="decor" aria-hidden="true">${thIcon.plus}</span>
    <span class="decor" aria-hidden="true">${thIcon.heart}</span>
    <button data-act="tab" data-tab="me" class="th2-me-btn ${tab === 'me' ? 'on' : ''}" aria-label="我的">${avatarHTML(me, 'round')}</button>
  </nav>`;
}
function thHome(s) {
  const pr = s.profile;
  const me = { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb' };
  const hot = String(pr.hot || '').split('\n').map(x => x.trim()).filter(Boolean);
  return `${thStatus()}
  <header class="th2-top"><span class="th2-burger"><i></i><i></i></span>
    <span class="th2-wordmark">${thIcon.threads}<em>threads</em></span>
    <span class="th2-top-ic">${thIcon.search}</span></header>
  <section class="th2-compose">${avatarHTML(me, 'round')}
    <span class="grow"><b>${esc(me.name)}${pr.verified !== false ? blueV : ''}</b><span>有什么新鲜事吗？</span></span>
    <span class="th2-compose-side">${avatarHTML(me, 'round')}<i>★</i></span></section>
  <section class="th2-hot"><span class="th2-hot-label">↗<b>时下热搜</b></span>${hot.map(h => `<span class="th2-hot-item">↗ <b>${esc(h)}</b></span>`).join('')}</section>
  ${s.posts.length ? byTime(s.posts).map(p => thPost(p)).join('') : empty('还没有帖子')}`;
}
function thMe(s) {
  const pr = s.profile, mine = s.posts.filter(p => p.authorId === 'owner');
  // 粉丝数只用 Threads 自己的字段，留空按已添加的其他人数量，绝不继承微博
  const followers = pr.followers || s.posts.filter(p => p.authorId !== 'owner').length;
  const me = { name: pr.username || pr.name, avatar: pr.avatar, color: pr.color || '#f2a7bb' };
  const fans = peopleOf('threads').slice(0, 3);
  // 名字一行写得下就一行：按字宽估算自适应字号（31→20），不因空格把后半截跳到下一行；
  // 缩到 20 还写不下的超长名才自然折行
  const thName = String(pr.name || pr.username || '');
  const thUnits = [...thName].reduce((n, ch) => n + (/[\u2e80-\u9fff\uf900-\ufaff]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.55), 0) || 1;
  const thNameSize = Math.max(20, Math.min(31, Math.floor(228 / thUnits)));
  const thNameFit = thUnits * thNameSize <= 232;
  return `${thStatus()}
  <header class="th2-me-tools"><span>${thIcon.search}</span><span>${thIcon.gear}</span></header>
  <section class="th2-profile">
    <div class="th2-profile-top">
      <div class="grow"><div class="th2-profile-name" style="font-size:${thNameSize}px"><span class="th2-profile-name-text${thNameFit ? ' fit' : '' }">${esc(thName)}</span><span class="th2-profile-chev">⌄</span></div>
      <div class="th2-profile-user">${esc(pr.username || '')}${pr.verified !== false ? blueV : ''}</div>
      ${pr.bio ? `<div class="th2-profile-bio">${esc(pr.bio)}</div>` : ''}</div>
      <span class="th2-profile-ava">${avatarHTML(me, 'round')}</span>
    </div>
    <div class="th2-followers">${fans.length ? `<span class="stack">${fans.map(f => avatarHTML(f, 'round')).join('')}</span>` : ''}<span>${esc(followers)} 位粉丝${pr.views ? ` · ${esc(pr.views)}次近期浏览` : ''}</span></div>
    <div class="th2-profile-btns"><span>编辑主页</span><span>查看成效分析</span><span class="th2-share">${thIcon.share}</span></div>
  </section>
  <nav class="th2-tabs"><b>串文</b><span>回复</span><span>影音内容</span><span>转发</span></nav>
  ${mine.length ? mine.map(p => thPost(p)).join('') : empty('还没有机主串文')}`;
}
function renderThreads(tab = 'home') {
  const s = state.social.threads;
  const detail = typeof ui !== 'undefined' && ui.thPostId ? s.posts.find(p => p.id === ui.thPostId) : null;
  if (detail) return { title:'Threads', hideBar:true, noHomeBtn:true,
    body:`<div class="th2-app th2-detail">${thDetail(s, detail)}</div>`,
    footer: thDetailFooter(s) };
  return { title:'Threads', hideBar:true, noHomeBtn:true,
    body:`<div class="th2-app">${tab === 'me' ? thMe(s) : thHome(s)}</div>`,
    footer: thCapsule(tab) };
}
/* ---------------- 微博（照 Daniel 2026-12-23 模板：首页关注流/发现热搜/我/机主主页） ---------------- */
const wbStatus = light => `<div class="wb-status${light?' light':''}"><span class="wx-clock">${fmtClock()}</span>${statusIcons(light)}</div>`;
const wbBar = tab => { const pr = state.social.weibo.profile; return `<nav class="wb-tabbar">
  ${[['home','wb-home','首页'],['video','wb-video','视频'],['discover','wb-discover','发现'],['msg','wb-msg','消息'],['me','wb-me','我']].map(([id,ic,lb]) => {
    const badge = id==='video' ? pr.videoBadge : id==='msg' ? pr.msgBadge : '';
    const inner = `<span class="ic"><img loading="lazy" src="${assetURL('assets/icons/' + ic + '.png')}" alt="">${(id==='video'||id==='msg') ? `<i class="wb-badge num">${esc(badge || '1')}</i>` : ''}</span>${lb}`;
    return (id==='video'||id==='msg')
      ? `<span class="decor">${inner}</span>`
      : `<button data-act="tab" data-tab="${id}" class="${id===tab?'on':''}">${inner}</button>`;
  }).join('')}
</nav>`; };
const wbTopic = t => esc(t).replace(/(#[^#\s]+#|@[\w\u4e00-\u9fa5]+)/g, '<span class="wb-topic">$1</span>');
function wbPost(p) {
  const s = state.social.weibo;
  const a = p.authorId === 'owner'
    ? { name: s.profile.name, avatar: s.profile.avatar, color:'#f2a7bb' }
    : personById(p.authorId, 'weibo');
  const list = (p.images || []).filter(Boolean);
  const media = !list.length ? ''
    : list.length === 1 ? `<img loading="lazy" class="wb-media one" src="${esc(list[0])}" alt="">`
    : `<div class="wb-media grid${list.length===2?' two':''}">${list.slice(0,9).map(src=>`<img loading="lazy" src="${esc(src)}" alt="">`).join('')}</div>`;
  return `<article class="wb-post">
    <div class="wb-post-head"><span class="wb-ava">${avatarHTML(a,'round')}<i class="wb-v">V</i></span>
      <span class="grow"><span class="wb-name">${esc(a.name)}${p.authorId==='owner' && s.profile.svip!==false ? '<i class="wb-post-svip">♛</i>' : ''}</span>
      <span class="wb-meta">${fmtDate(p.time)}${p.source?' '+esc(p.source):''}</span></span>
      <span class="wb-drop">⌄</span></div>
    ${p.text ? `<div class="wb-text">${wbTopic(p.text)}</div>` : ''}
    ${media}
<div class="wb-comment-pill">${avatarHTML({name:s.profile.name,avatar:s.profile.avatar,color:'#f2a7bb'},'round')}<span>有爱评论，说点好听的</span></div>
    <div class="wb-acts"><span><img loading="lazy" src="assets/icons/wb-repost.png" alt="">转发 ${esc(p.reposts||'')}</span><span><img loading="lazy" src="assets/icons/wb-comment.png" alt="">评论 ${esc(p.comments||'')}</span>${p.ownerLiked
      ? `<span class="wb-liked"><svg viewBox="0 0 24 24" aria-label="机主已点赞"><path fill="#ff8200" d="M7 21H4a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h3v11Zm1.2 0h8.3a2 2 0 0 0 2-1.6l1-6A2 2 0 0 0 17.5 11H14l.9-4.2c.2-1-.3-2-1.2-2.4-.8-.3-1.7 0-2.1.8L8.2 11v10Z"/></svg>${esc(p.likes||'')}</span>`
      : `<span><img loading="lazy" src="assets/icons/wb-like.png" alt="">${esc(p.likes||'')}</span>`}</div>
    ${(p.commentList || []).length ? `<div class="wb-comment-dark">${byTime(p.commentList,'asc').map(cm => `<div class="comment"><span class="cn">${esc(cm.personId ? personById(cm.personId, 'weibo').name : cm.name)}</span>${cm.replyTo ? `回复<span class="cn">${esc(cm.replyTo)}</span>` : ''}：${esc(cm.text)}</div>`).join('')}</div>` : ''}
  </article>`;
}
function renderWeibo(tab = 'home') {
  const s = state.social.weibo, pr = s.profile;
  const mine = byTime(s.posts.filter(p => p.authorId === 'owner'));
  let body;
  if (tab === 'profile') {
    const gender = pr.gender === '女' ? '<span class="wb-gender female">♀</span>' : pr.gender === '男' ? '<span class="wb-gender male">♂</span>' : '';
    const svip = pr.svip === false ? '' : `<span class="wb-svip"><i>♛</i>SVIP${esc(pr.svipLevel ?? '5')}</span>`;
    const redV = pr.redV === false ? '' : '<i class="wb-v big">V</i>';
    const capsules = [pr.vIndex, pr.fieldTag].filter(Boolean);
    body = `<div class="wb-profile">
      <section class="wb-cover" style="${pr.cover ? `background-image:url(${esc(pr.cover)})` : ''}">
        ${wbStatus(true)}
        <div class="wb-cover-nav"><button data-act="tab" data-tab="me" aria-label="返回">‹</button>
          <span class="wb-cover-acts"><span class="like">♡ 喜欢你</span><span class="round">⌕</span><span class="round">${dotsIcon}</span></span></div>
      </section>
      <section class="wb-profile-card">
        <div class="wb-profile-top"><span class="wb-ava big">${avatarHTML({name:pr.name,avatar:pr.avatar,color:'#f2a7bb'},'round')}${redV}</span>
          <span class="wb-profile-name"><b>${esc(pr.name)}</b>${gender}${svip}</span></div>
        <div class="wb-profile-stats"><span><b>${esc(pr.followers)}</b><small>粉丝</small></span><span><b>${esc(pr.following)}</b><small>关注</small></span><span><b>${esc(pr.repostLike||'')}</b><small>转评赞</small></span></div>
        ${capsules.length ? `<div class="wb-capsules">${capsules.map(c=>`<span>${esc(c)}</span>`).join('')}<span class="wb-capsule-drop">⌄</span></div>` : ''}
        ${pr.verified ? `<div class="wb-cert"><span class="wb-cert-ic">🛡</span>${esc(pr.verified)}</div>` : ''}
        ${pr.ip ? `<div class="wb-meta-row"><span class="wb-meta-ic">IP</span>${esc(pr.ip)}</div>` : ''}
        ${pr.bio ? `<div class="wb-bio">${esc(pr.bio)}</div>` : ''}
        ${pr.email ? `<div class="wb-meta-row wb-email"><span class="wb-mail-ic">✉</span>${esc(pr.email)}</div>` : ''}
        ${(pr.friendsCount||pr.followDays) ? `<div class="wb-friends">她有 <b>${esc(pr.friendsCount||'')}</b> 个好友，你已经关注她 <b>${esc(pr.followDays||'')}</b> 天了</div>` : ''}
        <div class="wb-profile-cards">
          <div class="wb-card"><span class="wb-card-txt"><b>◇ 超话</b><small>${esc(pr.chaohuaSub||'去看看')}</small></span>${pr.chaohuaImg?`<img loading="lazy" src="${esc(pr.chaohuaImg)}" alt="">`:''}</div>
          <div class="wb-card"><span class="wb-card-txt"><b>▷ 直播</b><small>${esc(pr.liveSub||'查看精彩回放')}</small></span></div></div>
        <nav class="wb-profile-tabs"><span>动态</span><b><img loading="lazy" src="assets/icons/weibo.png" alt="">微博</b><span>视频</span><span>超话</span><span>相册</span></nav>
      </section>
      <div class="wb-all"><span class="wb-all-txt">全部微博 (${esc(pr.postsCount || mine.length)})</span><span class="wb-filter">☰ 筛选</span></div>
      ${mine.length ? `<div class="wb-pinned"><span>♛</span>置顶</div>` + mine.map(wbPost).join('') : empty('还没有微博')}
    </div>`;
    return { title:'', hideBar:true, body,
      footer:`<nav class="wb-profile-bar"><span class="pill">✎ 我来发一帖</span><span class="wb-bar-item"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg><small>留言</small></span><span class="wb-bar-item"><svg viewBox="0 0 24 24"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/></svg><small>通知</small></span><span class="wb-bar-item"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5 12 8l3.5 3.5"/></svg><small>推荐</small></span><span class="wb-bar-item"><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.8-3.6 3.4-5.4 6.5-5.4 1.4 0 2.7.4 3.8 1.1M15.5 17.5l2 2 3.5-4"/></svg><small>已关注</small></span></nav>` };
  }
  if (tab === 'me') {
    const grid = [['wb-album','我的相册'],['wb-fav','赞/收藏'],['wb-history','浏览记录'],['wb-draft','草稿箱'],['wb-wallet','我的钱包'],['wb-order','微博购订单'],['wb-creator','创作中心'],['wb-skin','个性皮肤']];
    const visits = [{name:pr.name,avatar:pr.avatar,color:'#f2a7bb'}, ...peopleOf('weibo')];
    body = wbStatus() + `<div class="wb-me">
      <div class="wb-me-tools"><span><img loading="lazy" src="assets/icons/wb-tool-add.png" alt=""><i></i></span><span><img loading="lazy" src="assets/icons/wb-tool-scan.png" alt=""></span><span><img loading="lazy" src="assets/icons/wb-tool-gear.png" alt=""><i></i></span></div>
      <button class="wb-me-head" data-act="tab" data-tab="profile">${avatarHTML({name:pr.name,avatar:pr.avatar,color:'#f2a7bb'},'round')}
        <span class="grow"><b>${esc(pr.name)}</b><small class="wb-me-bio">简介：${esc(pr.bio||'')}</small><span class="wb-online">在线 ›</span></span></button>
      <div class="wb-me-stats">
        <span><b>${esc(pr.postsCount || mine.length)}</b>微博</span><span><b>${esc(pr.following)}</b>关注</span>
        <span><b>${esc(pr.followers)}</b>粉丝</span><span><b>${esc(pr.visitors||'')}</b>访客</span></div>
      <div class="wb-me-grid">${grid.map(([ic,lb])=>`<span><img loading="lazy" src="${assetURL('assets/icons/' + ic + '.png')}" alt="">${lb}</span>`).join('')}</div>
      <div class="wb-visits"><div class="wb-visits-head"><b>我的经常访问</b><span class="wb-visits-upd"><span class="wb-visits-stack">${visits.slice(0,3).map(p=>avatarHTML(p,'round')).join('')}</span>有更新 ›</span></div>
        <div class="wb-visit-row">${visits.map((p,i)=>`<${i===0?'button data-act="tab" data-tab="profile"':'span'} class="wb-visit"><span class="wb-ava">${avatarHTML(p,'round')}<i class="wb-v">V</i></span><span class="wb-visit-name">${esc(p.name)}</span></${i===0?'button':'span'}>`).join('')}</div>
        <div class="wb-visit-tip">添加桌面组件，随时关注博主动态 <span>去添加 ›</span></div></div>
      <div class="wb-tasks"><div class="wb-task"><span><b>任务中心</b><small>今日待领 ›</small></span><i class="wb-task-ic coin">¥</i></div><div class="wb-task"><span><b>暖冬答题赛</b><small>参与瓜分奖池 ›</small></span><i class="wb-task-ic earn">赚</i></div></div>
    </div>`;
  } else if (tab === 'discover') {
    const hot = String(pr.hotsearch || '').split('\n').map(x=>x.trim()).filter(Boolean);
    const rows = hot;
    body = wbStatus() + `<div class="wb-discover">
      <div class="wb-search"><span>猜你想搜：${esc(pr.name)}</span><span class="cam">⌕</span><b>搜索</b></div>
      <section class="wb-hot"><div class="wb-hot-head"><b>⌕ 微博热搜</b><span>问智搜 ›</span></div>
        ${rows.length ? `<div class="wb-hot-grid">${rows.slice(0,12).map(t=>{
          const m = t.match(/^(.*?)[\s|](热|新|娱)$/);
          return `<span>${esc(m?m[1]:t)}${m?` <i class="tag ${m[2]==='新'?'new':m[2]==='娱'?'ent':''}">${m[2]}</i>`:''}</span>`;
        }).join('')}</div>` : ''}
        <div class="wb-hot-more">更多热搜 ›</div></section>
      <div class="wb-feed-tabs"><b>热点</b><span>星品</span><span>热转</span><span>发布</span><span>指数</span><span>☰</span></div>
      ${s.posts.length ? byTime(s.posts).map(wbPost).join('') : empty('还没有微博')}
    </div>`;
  } else {
    const rings = [{name:pr.name,avatar:pr.avatar,color:'#f2a7bb'}, ...peopleOf('weibo')];
    body = wbStatus() + `<div class="wb-home">
      <div class="wb-home-tabs"><span class="chaohua">超话<i></i></span><span>推荐</span><b>关注⌄</b>
        <span class="wb-home-acts"><span>🧧</span><span class="wb-plus">＋</span></span></div>
      <div class="wb-rings">${rings.map(p=>`<span class="wb-ring"><span class="ring">${avatarHTML(p,'round')}</span><small>${esc(p.name)}</small></span>`).join('')}</div>
      ${s.posts.length ? byTime(s.posts).map(wbPost).join('') : empty('还没有微博')}
    </div>`;
  }
  return { title:'', hideBar:true, body, footer: wbBar(tab) };
}
/* ---------------- 小红书（照 Daniel 2026-12-23 三张模板：发现 / 我 / 笔记详情） ---------------- */
const xhsStatus = light => `<div class="xhs2-status${light ? ' light' : ''}"><span>${fmtClock()}</span>${statusIcons(light)}</div>`;
const xhsSvg = {
  bubble:'<svg viewBox="0 0 24 24"><path d="M12 3.5a8.5 8.5 0 1 0 4.6 15.2L21 20l-1.2-4.2A8.5 8.5 0 0 0 12 3.5Z"/></svg>',
  search:'<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  heart:'<svg viewBox="0 0 24 24"><path d="M12 20.3S3.8 15.2 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.6-8.2 10.7-8.2 10.7Z"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="m12 3.8 2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L12 16.5l-5.1 2.7L8 13.6 3.8 9.7l5.7-.7L12 3.8Z"/></svg>',
  comment:'<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 0 4.3 14.3L20 19.5l-1-3.7A8 8 0 0 0 12 4Z"/><circle cx="8.6" cy="11.6" r=".4" class="dot"/><circle cx="12" cy="11.6" r=".4" class="dot"/><circle cx="15.4" cy="11.6" r=".4" class="dot"/></svg>',
  share:'<svg viewBox="0 0 24 24"><path d="M13.5 4.5 20 11l-6.5 6.5v-4C8 13.5 5 15.5 3.5 19c-.3-6 3-10.5 10-11.5v-3Z"/></svg>',
  eye:'<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  scan:'<svg viewBox="0 0 24 24"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16"/></svg>',
};
const xhsAuthor = n => n.authorId === 'owner'
  ? { name: state.social.xhs.profile.name, avatar: state.social.xhs.profile.avatar, color:'#f2a7bb' }
  : personById(n.authorId, 'xhs');
const xhsRich = t => esc(t).replace(/#([^\s#<]+)/g, '<span class="xhs2-topic">#$1</span>');
const xhsDate = t => { const d = parseTime(t); return !d ? '' :
  `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const xhsBadge = v => v ? `<i class="xhs2-badge">${esc(v)}</i>` : '';

function xhsBar(tab) {
  const pr = state.social.xhs.profile;
  return `<nav class="xhs2-tabbar">
    <button data-act="tab" data-tab="home" class="${tab === 'home' ? 'on' : ''}">首页</button>
    <span class="decor" aria-hidden="true">市集</span>
    <span class="decor xhs2-plus" aria-hidden="true">＋</span>
    <span class="decor xhs2-msg" aria-hidden="true">消息${xhsBadge(pr.msgBadge)}</span>
    <button data-act="tab" data-tab="me" class="${tab === 'me' ? 'on' : ''}">我</button>
  </nav>`;
}
function noteHTML(n, i = 0, from = 'home') {
  const a = xhsAuthor(n);
  const img = (n.images || [])[0];
  // v71 封面比例照真机瀑布流封顶（约 1:1~4:5 交错），不再固定 196~286px/按原图高度撑成长条；
  // 发现页和「我」页共用这张卡，一起改短。真图 object-fit:cover 裁切填满，点开详情仍看原图。
  const ratio = ['1/1', '4/5', '10/11', '5/6'][i % 4];
  return `<button class="xhs2-note" data-act="tab" data-tab="detail:${esc(n.id)}:${from}">
    <span class="xhs2-note-img" style="aspect-ratio:${ratio}">${img ? `<img loading="lazy" src="${esc(img)}" alt="">`
      : `<span class="xhs2-note-ph"></span>`}
      ${n.video ? '<span class="xhs2-play">▶</span>' : ''}
      ${from === 'me' && n.views ? `<span class="xhs2-views">${xhsSvg.eye}${esc(n.views)}</span>` : ''}</span>
    <span class="xhs2-note-body">
      <span class="xhs2-note-title">${n.pinned && from === 'me' ? '<em>置顶</em>' : ''}${esc(n.title || n.text || '无标题')}</span>
      <span class="xhs2-note-foot">${avatarHTML(a, 'round')}<span class="xhs2-note-name">${esc(a.name)}${from === 'me' ? `<small>${xhsDate(n.time)}</small>` : ''}</span>
      <span class="xhs2-like${n.ownerLiked ? ' owner-liked' : ''}">${xhsSvg.heart}${esc(n.likes || '')}</span></span>
    </span></button>`;
}
const xhsWaterfall = (posts, from) => {
  if (!posts.length) return empty('还没有笔记');
  const cols = [[], []];
  posts.forEach((n, i) => cols[i % 2].push(noteHTML(n, i, from)));
  return `<div class="xhs2-waterfall"><div class="xhs2-col">${cols[0].join('')}</div><div class="xhs2-col">${cols[1].join('')}</div></div>`;
};
function xhsDetail(id, from) {
  const s = state.social.xhs;
  const n = s.posts.find(p => p.id === id) || s.posts[0];
  if (!n) return { title:'', hideBar:true, noHomeBtn:true, body: xhsStatus() + empty('还没有笔记'), footer: xhsBar('home') };
  const a = xhsAuthor(n);
  const imgs = (n.images || []).filter(Boolean);
  const comments = byTime(n.commentList || [],'asc');
  const commentHTML = cm => {
    const linked = cm.personId ? personById(cm.personId, 'xhs') : null;
    const who = linked || { name: cm.name || '网友', avatar: cm.avatar, color: cm.color || '#c9def6' };
    const isAuthor = (cm.personId && cm.personId === n.authorId) || (cm.name && cm.name === a.name);
    return `<div class="xhs2-comment">${avatarHTML(who, 'round')}
      <div class="grow"><div class="xhs2-comment-name">${esc(who.name)}${isAuthor ? '<em>作者</em>' : ''}${cm.replyTo ? `<span>回复 ${esc(cm.replyTo)}</span>` : ''}</div>
      <div class="xhs2-comment-text">${xhsRich(cm.text || '')}</div>
      <div class="xhs2-comment-meta">${esc(cm.time ? fmtDate(cm.time) : '')}${cm.time ? '　' : ''}回复</div></div>
      <span class="xhs2-comment-like">${xhsSvg.heart}${esc(cm.likes || '')}</span></div>`;
  };
  const body = `<div class="xhs2-app">
    ${xhsStatus()}
    <div class="xhs2-detail-head">
      <button class="xhs2-back" data-act="tab" data-tab="${from === 'me' ? 'me' : 'home'}" aria-label="返回">‹</button>
      ${avatarHTML(a, 'round')}<b class="grow">${esc(a.name)}</b>
      <span class="xhs2-follow decor" aria-hidden="true">关注</span>
      <span class="xhs2-head-ic decor" aria-hidden="true">${xhsSvg.share}</span>
    </div>
    <div class="xhs2-media">${imgs.length
      ? imgs.map(src => `<img loading="lazy" src="${esc(src)}" alt="">`).join('')
      : '<div class="xhs2-media-ph"></div>'}
      ${n.video ? '<span class="xhs2-play big">▶</span>' : ''}</div>
    ${imgs.length > 1 ? `<div class="xhs2-dots">${imgs.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    <div class="xhs2-detail-body">
      ${n.title && n.title.trim() ? `<h1>${esc(n.title)}</h1>` : ''}
      ${n.text ? `<p>${xhsRich(n.text)}</p>` : ''}
      ${n.collection ? `<div class="xhs2-capsule"><span>▱</span>合集<i>|</i>${esc(n.collection)}</div>` : ''}
      ${n.group ? `<div class="xhs2-capsule"><span>👥</span>群聊<i>|</i>${esc(n.group)}</div>` : ''}
      <div class="xhs2-detail-meta"><span>${esc(fmtDate(n.time))}</span><span class="xhs2-dislike">⊘ 不喜欢</span></div>
      <div class="xhs2-comments-head">共 ${esc(n.comments || comments.length)} 条评论</div>
      <div class="xhs2-comment-input">${avatarHTML(xhsAuthor({ authorId:'owner' }), 'round')}
        <span class="grow">爱评论的人运气都不差</span><span>🎙</span><span>▣</span></div>
      ${comments.map(commentHTML).join('') || '<div class="xhs2-no-comment">还没有评论，去编辑器给这篇笔记加评论吧</div>'}
    </div></div>`;
  const footer = `<div class="xhs2-detail-bar">
    <span class="xhs2-say">✎ 说点什么...</span>
    <span class="xhs2-act${n.ownerLiked ? ' owner-liked' : ''}">${xhsSvg.heart}<b>${esc(n.likes || '')}</b></span>
    <span class="xhs2-act">${xhsSvg.star}<b>${esc(n.collects || '')}</b></span>
    <span class="xhs2-act">${xhsSvg.comment}<b>${esc(n.comments || comments.length || '')}</b></span>
  </div>`;
  return { title:'', hideBar:true, noHomeBtn:true, body, footer };
}
function renderXhs(tab = 'home') {
  const s = state.social.xhs, pr = s.profile;
  s.posts.forEach(p => { p.commentList ??= []; p.images ??= []; });
  if (String(tab).startsWith('detail:')) {
    const [, id, from] = String(tab).split(':');
    return xhsDetail(id, from);
  }
  if (tab === 'me') {
    const mine = byTime(s.posts.filter(p => p.authorId === 'owner'));
    const body = `<div class="xhs2-me">
      <div class="xhs2-me-head" style="${pr.cover ? `background-image:linear-gradient(rgba(0,0,0,.18),rgba(0,0,0,.55)),url(${esc(pr.cover)})` : ''}">
        ${xhsStatus(true)}
        <div class="xhs2-me-tools"><span class="xhs2-burger"><i></i><i></i><i></i></span>
          <span class="grow"></span><span class="xhs2-edit-pill">✎ 编辑主页</span>
          <span class="xhs2-tool-ic">${xhsSvg.scan}</span><span class="xhs2-tool-ic">${xhsSvg.share}</span></div>
        <div class="xhs2-me-top">${avatarHTML({ name:pr.name, avatar:pr.avatar, color:'#f2a7bb' }, 'round')}
          <div class="grow"><div class="xhs2-me-name">${esc(pr.name)}<span>⌄</span></div>
          ${pr.xhsId ? `<div class="xhs2-me-sub">小红书号：${esc(pr.xhsId)}　▦</div>` : ''}
          ${pr.ip ? `<div class="xhs2-me-sub">IP：${esc(pr.ip)}</div>` : ''}
          ${pr.certified ? `<div class="xhs2-cert"><span>✔</span>${esc(pr.certified)}</div>` : ''}</div></div>
        <div class="xhs2-stats"><span><b>${esc(pr.following)}</b>关注</span><span><b>${esc(pr.followers)}</b>粉丝</span><span><b>${esc(pr.likesCollect)}</b>获赞与收藏</span></div>
        ${pr.bio ? `<div class="xhs2-bio">${esc(pr.bio)}</div>` : ''}
        <div class="xhs2-cards">
          <div><b>◷ 浏览记录</b><small>看过的笔记</small></div>
          <div><b>▦ 小工具</b><small>查看使用过的小工具</small></div>
          <div><b>👥 群聊</b><small>查看详情</small></div>
        </div>
      </div>
      <div class="xhs2-sheet">
        <div class="xhs2-me-tabs"><b>笔记</b><span>${xhsSvg.lock}评论</span><span>${xhsSvg.lock}收藏</span><span>${xhsSvg.lock}赞过</span><span class="xhs2-me-search">${xhsSvg.search}</span></div>
        ${xhsWaterfall([...mine].sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)), 'me')}
      </div></div>`;
    return { title:'', hideBar:true, noHomeBtn:true, body, footer: xhsBar(tab) };
  }
  const body = `<div class="xhs2-app">
    ${xhsStatus()}
    <div class="xhs2-home-head">
      <span class="xhs2-head-ic">${xhsSvg.bubble}</span>
      <span class="xhs2-home-tabs"><span class="xhs2-follow-tab">关注${xhsBadge(pr.followBadge)}</span><b>发现</b><span>${esc(pr.nearby || '附近')}</span></span>
      <span class="xhs2-head-ic">${xhsSvg.search}</span>
    </div>
    ${xhsWaterfall(byTime(s.posts), 'home')}
  </div>`;
  return { title:'', hideBar:true, noHomeBtn:true, body, footer: xhsBar('home') };
}
/* ---------------- 抖音（照 Daniel 2026-12-23 截图：推荐 feed + 我页） ---------------- */
const dySvg = {
  menu:'<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h13"/></svg>',
  search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  heart:'<svg viewBox="0 0 24 24"><path d="M12 20.5S3.5 15.4 3.5 9.6A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.6c0 5.8-8.5 10.9-8.5 10.9Z"/></svg>',
  comment:'<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 0 1 8 8 8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 0 1 12 4Z"/><circle cx="8.5" cy="12" r="1" class="fill"/><circle cx="12" cy="12" r="1" class="fill"/><circle cx="15.5" cy="12" r="1" class="fill"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8Z"/></svg>',
  share:'<svg viewBox="0 0 24 24"><path d="M13 5.5 20 12l-7 6.5v-4C7.5 14.5 4.8 16.4 3 20c.3-6.5 3.2-10.4 10-11Z"/></svg>',
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg>',
  tv:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="m10 10 5 2.5-5 2.5Z"/></svg>',
  cart:'<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11h10.8L20.5 8H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg>',
  clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>',
  wallet:'<svg viewBox="0 0 24 24"><path d="M4 7a2 2 0 0 1 2-2h12v3H6a2 2 0 0 0 0 4h14v7H6a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="15.5" r="1.2" class="fill"/></svg>',
  grid:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg>',
  people:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.7-3 2.8-4.5 5.5-4.5S13.8 16 14.5 19M16 5.8a3.2 3.2 0 0 1 0 5.6M17.5 14.8c1.7.5 2.7 1.8 3.1 4.2"/></svg>',
  back:'<svg viewBox="0 0 24 24"><path d="m14.5 5-7 7 7 7"/></svg>',
  dots:'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.7" class="fill"/><circle cx="12" cy="12" r="1.7" class="fill"/><circle cx="19" cy="12" r="1.7" class="fill"/></svg>',
  refresh:'<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5v4h-4"/></svg>',
  note:'<svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg>',
  copy:'<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  chat:'<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 0 1 8 8 8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 0 1 12 4Z"/></svg>',
};
const dyIsVideo = src => /^data:video\//i.test(src || '') || /\.(mp4|webm|mov)(\?|#|$)/i.test(src || '');
const dyMedia = p => p.media || p.video || (p.images || [])[0] || '';
function dyMediaHTML(p, cls) {
  const src = dyMedia(p);
  if (!src) return `<div class="${cls} dy-media-empty"></div>`;
  return dyIsVideo(src)
    ? `<video class="${cls}" src="${esc(src)}" autoplay muted loop playsinline preload="metadata"></video>`
    : `<img loading="lazy" class="${cls}" src="${esc(src)}" alt="" draggable="false">`;
}
function dyBar(tab, msgBadge) {
  return `<nav class="dy-tabbar ${tab === 'me' ? 'light' : ''}">
    <button data-act="tab" data-tab="home" class="${tab === 'home' ? 'on' : ''}">首页</button>
    <span class="decor">朋友</span><span class="decor dy-plus">＋</span>
    <span class="decor dy-msg">消息${msgBadge ? `<i>${esc(msgBadge)}</i>` : ''}</span>
    <button data-act="tab" data-tab="me" class="${tab === 'me' ? 'on' : ''}">我</button></nav>`;
}
// v70 视频日期：@名字 · 12月9日（同年只月日，往年带年份；只年月日不带时分）
function dyDate(t) {
  const d = parseTime(t);
  if (!d) return '';
  const md = `${d.getMonth() + 1}月${d.getDate()}日`;
  return d.getFullYear() === new Date().getFullYear() ? md : `${d.getFullYear()}年${md}`;
}
const dyNameSize = (name, width = 218, max = 25) => {
  const units = [...String(name || '')].reduce((a, c) => a + (/[\u4e00-\u9fff]/.test(c) ? 1 : c === ' ' ? 0.3 : 0.55), 0) || 1;
  return Math.max(17, Math.min(max, Math.floor(width / units)));
};
// v70 添加的人物主页（照 Daniel 第三张截图）：只有「其他人」里添加的人物能点右头像进来，机主头像不能点。
// 计数/认证/抖音号/简介/标签/群聊/作品音乐推荐数都在编辑器这个人下面填，截图账号数字不预填。
function dyPersonProfile(person) {
  const s = state.social.douyin, pr = s.profile;
  const works = byTime(s.posts.filter(p => p.authorId === person.id))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)); // 置顶在前，其余新的在前
  const tags = String(person.tags || '').split(/[,，]/).map(x => x.trim()).filter(Boolean);
  const certified = person.certified || (person.verified ? '抖音认证' : '');
  const stats = [[person.likes, '获赞'], [person.following, '关注'], [person.followers, '粉丝']];
  const tabCount = n => n ? ` <span>${esc(n)}</span>` : '';
  const body = `<div class="dy-person">
    <div class="dy-person-head" ${person.cover ? `style="background-image:linear-gradient(rgba(0,0,0,.05),rgba(0,0,0,.38)),url(${esc(person.cover)})"` : ''}>
      <div class="dy-status"><span>${fmtClock()}</span>${statusIcons(true)}</div>
      <div class="dy-person-tools">
        <button class="dy-person-back" data-act="dy-back-person" aria-label="返回视频">${dySvg.back}</button>
        <span class="dy-person-tool-right"><span class="dy-update decor">${dySvg.refresh}求更新</span>
          <i class="decor">${dySvg.search}</i><i class="decor">${dySvg.dots}</i></span>
      </div>
      <div class="dy-person-user">${avatarHTML(person, 'round dy-person-avatar')}
        <span class="dy-person-namebox"><b style="font-size:${dyNameSize(person.name, 205, 27)}px">${esc(person.name)}</b>
        ${certified ? `<span class="dy-cert"><i>V</i>${esc(certified)}</span>` : ''}
        ${(person.douyinId || person.username) ? `<small>抖音号：${esc(person.douyinId || person.username)} ${dySvg.copy}</small>` : ''}</span></div>
    </div>
    <div class="dy-person-sheet">
      <div class="dy-person-stats">${stats.map(([n, l]) => `<span><b>${esc(n || '0')}</b><small>${l}</small></span>`).join('')}</div>
      ${person.bio ? `<p class="dy-person-bio">${esc(person.bio)}</p>` : ''}
      ${(tags.length || person.ip) ? `<div class="dy-person-tags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}${person.ip ? `<span>IP：${esc(person.ip)}</span>` : ''}</div>` : ''}
      ${person.groupCount ? `<div class="dy-person-group"><span class="dy-person-group-ic">${dySvg.chat}</span>
        <span><b>群聊</b><small>${esc(person.groupCount)}个群聊</small></span></div>` : ''}
      <div class="dy-person-btns">${person.followed === '未关注' ? '<span class="follow decor">关注</span>' : `<span class="decor">${dySvg.people}已关注<small>⌄</small></span>`}
        <span class="decor">${dySvg.share}发私信</span><span class="dark decor">${dySvg.note}去听歌</span></div>
      <div class="dy-person-tabs"><b>作品${tabCount(person.worksCount || works.length)}<small>▾</small></b>
        <span>音乐${tabCount(person.musicCount)}</span><span>推荐${tabCount(person.recommendCount)}</span></div>
      <div class="dy-grid dy-person-grid">${works.map(p => `<button class="dy-work" data-act="dy-open-work" data-id="${esc(p.id)}" aria-label="打开这个作品">${dyMediaHTML(p, 'dy-work-media')}
        ${p.pinned ? '<span class="dy-pinned">置顶</span>' : ''}
        <span class="dy-views">${dySvg.heart}${esc(p.likes || p.views || '')}</span></button>`).join('')
        || '<p class="dy-empty">还没有作品，去编辑器「内容 → 抖音」添加他发的作品。</p>'}</div>
    </div></div>`;
  return { title:'', hideBar:true, noHomeBtn:true, body, footer: dyBar('home', pr.msgBadge) };
}
function renderDouyin(tab = 'home') {
  const s = state.social.douyin, pr = s.profile;
  pr.cover ??= ''; pr.douyinId ??= ''; pr.tags ??= ''; pr.mutual ??= ''; pr.following ??= '';
  pr.privateCount ??= ''; pr.msgBadge ??= ''; pr.certified ??= '歌手';
  s.posts.forEach(p => { p.media ??= ''; p.views ??= ''; p.shares ??= ''; p.saves ??= ''; p.images ||= []; p.pinned ??= false; });
  (s.people || []).forEach(pp => { pp.cover ??= ''; pp.douyinId ??= ''; pp.certified ??= ''; pp.tags ??= ''; pp.ip ??= '';
    pp.likes ??= ''; pp.following ??= ''; pp.followers ??= ''; pp.groupCount ??= '';
    pp.worksCount ??= ''; pp.musicCount ??= ''; pp.recommendCount ??= ''; pp.profileEnabled ??= false; });
  // v70 人物主页：只有编辑器里勾了「可点进抖音主页」的添加人物能进；没勾/机主/已删的人不进，回到推荐流
  if (tab !== 'me' && ui.dyPersonId) {
    const person = (s.people || []).find(pp => pp.id === ui.dyPersonId && pp.profileEnabled);
    if (person) return dyPersonProfile(person);
    ui.dyPersonId = null;
  }
  if (tab === 'me') {
    const mine = byTime(s.posts.filter(p => p.authorId === 'owner'));
    const tags = String(pr.tags || '').split(/[,，]/).map(x => x.trim()).filter(Boolean);
    const stats = [[pr.likes,'获赞'],[pr.mutual,'互关'],[pr.following,'关注'],[pr.followers,'粉丝']];
    const dyMeNameSize = dyNameSize(pr.name);
    const funcs = [[dySvg.tv,'主播中心'],[dySvg.cart,'我的订单'],[dySvg.clock,'观看历史'],[dySvg.wallet,'我的钱包'],[dySvg.grid,'全部功能']];
    const body = `<div class="dy-me">
      <div class="dy-me-head" ${pr.cover ? `style="background-image:linear-gradient(rgba(0,0,0,.08),rgba(0,0,0,.42)),url(${esc(pr.cover)})"` : ''}>
        <div class="dy-status"><span>${fmtClock()}</span>${statusIcons(true)}</div>
        <div class="dy-me-tools"><span class="dy-add-friend">＋ 添加好友</span>
          <span class="dy-me-tool-icons"><i>${dySvg.people}</i><i>${dySvg.search}</i><i>${dySvg.menu}</i></span></div>
        <div class="dy-me-user"><span class="dy-me-avatar-wrap">${avatarHTML({name:pr.name,avatar:pr.avatar,color:'#f2a7bb'},'round dy-me-avatar')}<span class="dy-green-plus">＋</span></span>
          <span class="dy-me-namebox"><b style="font-size:${dyMeNameSize}px"><span class="dy-me-name-text">${esc(pr.name)}</span><small class="dy-me-chev">⌄</small></b>
          ${pr.certified ? `<span class="dy-cert"><i>V</i>${esc(pr.certified)}</span>` : ''}
          <small>抖音号：${esc(pr.douyinId || '')}</small>
          <span class="dy-create">创建多闪仔仔</span></span></div>
      </div>
      <div class="dy-sheet">
        <div class="dy-stats">${stats.map(([n,l]) => `<span class="dy-stat"><b>${esc(n || '0')}</b><small>${l}</small></span>`).join('')}
          <span class="dy-edit-profile">编辑主页</span></div>
        ${pr.bio ? `<p class="dy-bio">${esc(pr.bio)}</p>` : ''}
        <div class="dy-tags">${tags.length ? tags.map(t => `<span>${esc(t)}</span>`).join('') : '<span>＋ 添加性别等标签</span>'}</div>
        <div class="dy-funcs">${funcs.map(([ic,l]) => `<span>${ic}<small>${l}</small></span>`).join('')}</div>
        <div class="dy-me-tabs"><b>作品 <small>▾</small></b><span>日常</span><span>收藏</span><span>喜欢</span><span>足迹</span></div>
        <div class="dy-grid">${mine.map(p => `<div class="dy-work">${dyMediaHTML(p,'dy-work-media')}
          <span class="dy-views">${dySvg.play}${esc(p.views || '')}</span></div>`).join('')
          || '<p class="dy-empty">还没有作品，去编辑器「内容 → 抖音」上传图片/视频。</p>'}</div>
      </div></div>`;
    return { title:'', hideBar:true, noHomeBtn:true, body, footer: dyBar('me', pr.msgBadge) };
  }
  const posts = byTime(s.posts);
  const idx = Math.max(0, Math.min(posts.length - 1, ui.douyinIndex || 0));
  ui.douyinIndex = idx;
  const p = posts[idx];
  let feed = '<div class="dy-feed-empty">还没有视频<br><small>去编辑器「内容 → 抖音」添加作品</small></div>';
  if (p) {
    const a = p.authorId === 'owner'
      ? { name: pr.name, username: pr.douyinId, avatar: pr.avatar, color:'#f2a7bb' }
      : personById(p.authorId, 'douyin');
    const rail = [[dySvg.heart,p.likes, p.ownerLiked ? ' dy-liked' : ''],[dySvg.comment,p.comments,''],[dySvg.star,p.saves,''],[dySvg.share,p.shares,'']];
    // v70 只有勾了「可点进抖音主页」的添加人物右头像能点进主页；没勾和机主自己发的头像都不能点（纯装饰）
    const canOpenPerson = p.authorId !== 'owner' && (s.people || []).some(pp => pp.id === p.authorId && pp.profileEnabled);
    const railAvatar = canOpenPerson
      ? `<button class="dy-rail-avatar dy-rail-avatar-btn" data-act="dy-open-person" data-id="${esc(p.authorId)}" aria-label="进入${esc(a.name)}的抖音主页">${avatarHTML(a,'round dy-rail-av')}<i>＋</i></button>`
      : `<span class="dy-rail-avatar">${avatarHTML(a,'round dy-rail-av')}<i>＋</i></span>`;
    const date = dyDate(p.time);
    feed = `${dyMediaHTML(p,'dy-media')}
      <div class="dy-rail">
        ${railAvatar}
        ${rail.map(([ic,n,cls]) => `<span class="dy-rail-item${cls || ''}">${ic}<small>${esc(n || '')}</small></span>`).join('')}
        <span class="dy-disc"><i></i></span>
      </div>
      <div class="dy-info"><b>@${esc(a.name || a.username)}</b>${date ? `<span class="dy-date">· ${esc(date)}</span>` : ''}
        ${p.text ? `<p>${esc(p.text)}</p>` : ''}</div>`;
  }
  const body = `<div class="dy-feed">
    <div class="dy-status"><span>${fmtClock()}</span>${statusIcons(true)}</div>
    <div class="dy-top"><span class="dy-top-menu">${dySvg.menu}</span>
      <span class="dy-top-tabs"><span>团购</span><span>关注</span><span>直播</span><span>商城</span><b>推荐</b></span>
      <span class="dy-top-search">${dySvg.search}</span></div>
    ${feed}</div>`;
  return { title:'', hideBar:true, noHomeBtn:true, dark:true, body, footer: dyBar('home', pr.msgBadge) };
}

/* ---------------- 音乐 ---------------- */
const songRow = s => `<div class="song">${s.cover ? `<img loading="lazy" src="${esc(s.cover)}" alt="">` : avatarHTML({name:s.title,color:'#c3aef0'})}
  <span class="grow"><b>${esc(s.title)}</b><span class="sub" style="display:flex;align-items:center;gap:5px">${s.artistAvatar ? `<img loading="lazy" src="${esc(s.artistAvatar)}" style="width:18px;height:18px;border-radius:50%;object-fit:cover" alt="">` : ''}${esc(s.artist)}${s.album ? ' · ' + esc(s.album) : ''}</span></span>
  ${s.audio ? `<audio controls src="${esc(s.audio)}" style="width:120px;height:32px"></audio>` : '<span>▶️</span>'}</div>`;
const qqSvg = {
  heart:'<svg viewBox="0 0 24 24"><path d="M12 20.5S3.5 15.3 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 5.7-8.5 10.9-8.5 10.9Z"/></svg>',
  add:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 4.5 19 12 12.5 14 10 20.5Z"/><path d="M16.5 16.5v5M14 19h5" stroke-linecap="round"/></svg>',
  vdots:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>',
  phones:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15"/><rect x="3" y="14" width="4" height="6.5" rx="1.6"/><rect x="17" y="14" width="4" height="6.5" rx="1.6"/></svg>',
  check:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#d9f6e8"/><path d="m8 12.4 2.6 2.6L16.2 9.4" fill="none" stroke="#18b978" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg>',
  pause:'<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4.5 8.5A8.5 8.5 0 1 1 3.6 14"/><path d="M3.4 4.8v4h4M12 8v4.4l3 1.8"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9.5 15.5v-5l6 2.5Z" fill="currentColor" stroke="none"/></svg>',
  layers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3.5 8.5 4.5L12 12.5 3.5 8Z"/><path d="m4 12.5 8 4.2 8-4.2M4 16.5l8 4.2 8-4.2"/></svg>',
  share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4m0 0L8.2 7.8M12 4l3.8 3.8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/></svg>',
  prev:'<svg viewBox="0 0 24 24"><path d="M7 6h2.5v12H7Z"/><path d="M19 6v12L10.5 12Z"/></svg>',
  next:'<svg viewBox="0 0 24 24"><path d="M14.5 6H17v12h-2.5Z"/><path d="M5 6v12l8.5-6Z"/></svg>',
  repeat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5v4h-4"/><text x="12" y="15.5" text-anchor="middle" font-size="8" fill="currentColor" stroke="none">1</text></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h13M4 12h13M4 18h9"/><path d="m16.5 15.5 5 2.5-5 2.5Z" fill="currentColor" stroke="none"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5M5 20h14"/></svg>',
  comment:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12Z"/></svg>',
  wave:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 10v4M9 7v10M13 4.5v15M17 8v8M21 11v2"/></svg>',
  shirt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M9 4 4 7l2 3 2-1v11h8V9l2 1 2-3-5-3a3 3 0 0 1-6 0Z"/></svg>',
  chevD:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 9 7 7 7-7"/></svg>',
};
// v51/v78 播放页共用：时长/进度。编辑器里写的时长优先显示（搜歌只有 30 秒试听，
// 不能把整首歌时长盖成 0:30）；没写才读音频本身的真实时长。
const fmtDur = sec => { sec = Math.max(0, Math.round(Number(sec) || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
// 写法宽容：3:08 / 03：08 / 3分08秒 / 3分8 / 188秒 / 188 都认
const parseDur = v => {
  const t = String(v ?? '').trim().replace(/：/g, ':').replace(/\s+/g, '');
  let m = t.match(/^(\d+):(\d{1,2})$/);
  if (m) return (+m[1]) * 60 + Math.min(59, +m[2]);
  m = t.match(/^(\d+)分(?:钟)?(?:(\d{1,2})秒?)?$/);
  if (m) return (+m[1]) * 60 + Math.min(59, +(m[2] || 0));
  m = t.match(/^(\d+(?:\.\d+)?)秒$/);
  if (m) return +m[1];
  return Number(t) || 0;
};
function playerTimes(kind, song) {
  const audio = kind === 'qq' ? (typeof qqAudio !== 'undefined' ? qqAudio : null) : (typeof amAudio !== 'undefined' ? amAudio : null);
  const isCur = song && (kind === 'qq' ? ui.qqSongId === song.id : ui.amSongId === song.id);
  const written = parseDur(song?.duration);
  const dur = written > 0 ? written
    : (isCur && audio && isFinite(audio.duration) && audio.duration > 0) ? audio.duration : 0;
  const cur = Math.min(dur || Infinity, (isCur && audio) ? (audio.currentTime || 0) : 0);
  return { cur: isFinite(cur) ? cur : 0, dur, pct: dur > 0 ? Math.min(100, cur / dur * 100) : 0 };
}
function renderQQMusic(tab = 'home') {
  const q = state.music.qq;
  const songs = q.songs || [];
  // 归属默认都在：旧歌没设过 played/liked 时算在已播和我喜欢里（迁移会补 true，编辑器可取消勾选）
  const playedSongs = songs.filter(x => x.played !== false);
  const likedSongs = songs.filter(x => x.liked !== false);
  const favSongs = songs.filter(x => x.fav);
  const cur = songs.find(x => x.id === ui.qqSongId) || songs[0] || {title:'还没有歌曲',artist:''};
  const playing = !!(ui.qqPlaying && cur.id && ui.qqSongId === cur.id);
  const cover = (sg,cls='') => sg && sg.cover ? `<img loading="lazy" class="${cls}" src="${esc(sg.cover)}" alt="">` : `<span class="qq-cover-fallback ${cls}">♪</span>`;
  const player = `<div class="qq-player" data-act="qq-open-player" role="button" aria-label="打开播放页">${cover(cur,'qq-player-cover')}<span class="grow"><b>${esc(cur.title)}</b>${cur.artist?` - ${esc(cur.artist)}`:''}${cur.vip?' <span class="qq-vip">VIP</span>':''}</span><img loading="lazy" class="qq-player-ic" src="assets/icons/qq-heart-line.png" alt=""><button class="qq-play-btn" data-act="qq-toggle" aria-label="${playing?'暂停':'播放'}">${playing ? `<span class="qq-pause-ic">${qqSvg.pause}</span>` : `<img loading="lazy" class="qq-play" src="assets/icons/qq-play.png" alt="">`}</button><img loading="lazy" class="qq-player-ic" src="assets/icons/qq-list.png" alt=""></div>`;
  const footer = player + (['fav','recent','like'].includes(tab) ? '' : `<nav class="qq-tabbar"><span class="decor"><img loading="lazy" class="ic" src="assets/icons/qq-star.png" alt="">聊天</span><button data-act="tab" data-tab="me" class="on"><img loading="lazy" class="ic" src="assets/icons/qq-me.png" alt="">我的</button></nav>`);
  // v51 QQ音乐播放页照 Daniel 截图：黑胶唱片封面/歌名歌手标签词曲/红心数与歌曲对应/进度播放暂停上下首；歌词不显示
  if (tab === 'player') {
    const sg = cur, t = playerTimes('qq', sg);
    const tags = [sg.listening ? `${esc(sg.listening)}人在听` : '', sg.plays ? `${qqSvg.phones}${esc(sg.plays)}` : '', 'HQ', sg.vip ? 'VIP' : '', '原声']
      .filter(Boolean).map(x => `<span class="qq-now-tag">${x}</span>`).join('');
    return { title:'', hideBar:true, noHomeBtn:true, footer:'', body:
    `<div class="qq-now">
      <div class="qq-status"><span>${fmtClock()}</span>${statusIcons()}</div>
      <div class="qq-now-top"><button data-act="qq-back" aria-label="返回上一页">${qqSvg.chevD}</button>
        <span class="qq-now-dots"><i></i><b></b><i></i></span>
        <span class="qq-now-top-ics"><span aria-hidden="true">${qqSvg.shirt}</span><span aria-hidden="true">${qqSvg.share}</span></span></div>
      <div class="qq-vinyl-card">
        <div class="qq-vinyl ${playing ? 'spinning' : ''}">${sg.cover ? `<img loading="lazy" src="${esc(sg.cover)}" alt="">` : '<span class="qq-vinyl-fallback">♪</span>'}</div>
        <svg class="qq-tonearm" viewBox="0 0 80 300" aria-hidden="true"><circle cx="58" cy="42" r="17" fill="#fff" stroke="#d8dde2"/><rect x="48" y="2" width="22" height="26" rx="5" fill="#c9ced4"/><path d="M58 42 L30 252" stroke="#9aa3ab" stroke-width="5" stroke-linecap="round"/><rect x="18" y="246" width="26" height="15" rx="7" fill="#fff" stroke="#d8dde2" transform="rotate(24 31 253)"/></svg>
        <span class="qq-vinyl-q">Q</span>
      </div>
      <div class="qq-now-main">
        <div class="qq-now-title-row"><h1>${esc(sg.title || '还没有歌曲')}</h1>
          <span class="qq-now-heart ${sg.likes ? 'has' : ''}" aria-label="红心数">${qqSvg.heart}${sg.likes ? `<small>${esc(sg.likes)}</small>` : ''}</span></div>
        <div class="qq-now-artist"><span>${esc(sg.artist || '')}</span>${tags}</div>
        ${sg.credits ? `<p class="qq-now-credits">${esc(sg.credits)}</p>` : ''}
        <div class="qq-now-acts" aria-hidden="true">
          <span>${qqSvg.wave}<small>Off</small></span><span>${qqSvg.download}</span>
          <span>${qqSvg.comment}${sg.comments ? `<small>${esc(sg.comments)}</small>` : ''}</span>
          <span class="qq-now-more">${qqSvg.vdots}<i></i></span></div>
        <input class="player-range qq-range" type="range" min="0" max="1000" value="${Math.round(t.pct * 10)}"
          data-seek="qq" data-player-progress="qq" style="--p:${t.pct}%" aria-label="播放进度">
        <div class="qq-now-times"><span data-player-cur="qq">${fmtDur(t.cur)}</span><span data-player-dur="qq">${fmtDur(t.dur)}</span></div>
        <div class="qq-now-controls">
          <span class="decor" aria-hidden="true">${qqSvg.repeat}</span>
          <button data-act="qq-prev" aria-label="上一首">${qqSvg.prev}</button>
          <button class="qq-now-play" data-act="qq-toggle" aria-label="${playing ? '暂停' : '播放'}">${playing ? qqSvg.pause : qqSvg.play}</button>
          <button data-act="qq-next" aria-label="下一首">${qqSvg.next}</button>
          <span class="decor" aria-hidden="true">${qqSvg.list}</span>
        </div>
      </div>
    </div>` };
  }
  // 列表页（我的收藏 / 最近播放 / 我喜欢）照 Daniel 2026-12-23 截图；私人歌单数字不预填，计数只数实际添加的歌
  const listPage = (kind) => {
    const isRecent = kind === 'recent';
    const list = isRecent ? playedSongs : kind === 'like' ? likedSongs : favSongs;
    const title = isRecent ? '最近播放' : kind === 'like' ? '我喜欢' : '我的收藏';
    const tabs = isRecent
      ? `<span>全部</span><b>歌曲<small>${list.length || ''}</small></b><span>专辑</span><span>歌单</span><span>视频</span>`
      : `<b>歌曲<small>${list.length || ''}</small></b><span>专辑</span><span>歌单</span><span>视频</span>`;
    const row = (sg, i) => {
      const on = cur.id && sg.id === cur.id;
      return `<button class="qq-list-row${on ? ' on' : ''}" data-act="qq-open" data-id="${esc(sg.id)}">
        ${isRecent ? '' : `<span class="qq-list-no">${i + 1}</span>`}
        <span class="grow"><b class="qq-list-title">${esc(sg.title)}</b>
          <span class="qq-list-meta"><span class="qq-list-artist">${esc(sg.artist || '')}</span>${sg.artistVerified ? `<span class="qq-artist-check">${qqSvg.check}</span>` : ''}${sg.vip ? '<span class="qq-vip-tag">VIP</span>' : ''}${sg.plays ? `<span class="qq-plays">${qqSvg.phones}${esc(sg.plays)}</span>` : ''}</span></span>
        ${isRecent && sg.likes ? `<span class="qq-red-heart">${qqSvg.heart}<small>${esc(sg.likes)}</small></span>` : ''}
        <span class="qq-row-ic">${qqSvg.add}</span><span class="qq-row-ic">${qqSvg.vdots}</span></button>`;
    };
    return { title:'', hideBar:true, footer, body:
    `<div class="qq-page qq-list-page"><div class="qq-status"><span>${fmtClock()}</span>${statusIcons()}</div>
     <div class="qq-list-head"><button data-act="tab" data-tab="me" aria-label="返回">‹</button><b>${title}</b>
       <span class="qq-list-head-ics">${isRecent ? `<span>${qqSvg.clock}</span><span>${qqSvg.book}</span>` : `<span>${qqSvg.layers}</span><span>${qqSvg.share}</span><span>${qqSvg.vdots}</span>`}</span></div>
     <nav class="qq-list-tabs">${tabs}</nav>
     ${isRecent
       ? `<div class="qq-sync-bar"><span class="qq-sync-ic">⇄</span>已同步其他设备播放过的歌曲<span class="grow"></span><span class="qq-sync-x">✕</span></div>`
       : `<div class="qq-kw-bar"><img loading="lazy" src="assets/icons/qq-search-logo.png" alt="">我的音乐关键词<span class="grow"></span><span class="qq-sync-x">✕</span></div>`}
     <div class="qq-play-all"><button class="qq-play-all-btn" data-act="qq-play-all" data-list="${kind}" aria-label="全部播放">${qqSvg.play}</button><b>全部播放 (${list.length})</b><span class="grow"></span><span class="qq-row-ic">${qqSvg.vdots}</span></div>
     <div class="qq-list">${list.map(row).join('') || empty(isRecent ? '还没有已播歌曲，去编辑器添加歌曲就会出现在这里' : kind === 'like' ? '我喜欢里还没有歌，去编辑器添加歌曲就会出现在这里' : '还没有收藏歌曲')}</div></div>` };
  };
  if (tab === 'fav' || tab === 'recent' || tab === 'like') return listPage(tab);
  const four = [0,1,2,3].map(i=>cover(playedSongs[i % Math.max(playedSongs.length,1)] || null)).join('');
  const albumSong = songs.find(x=>x.album) || cur;
  const body = `<div class="qq-page">
    <div class="qq-status"><span>${fmtClock()}</span>${statusIcons()}</div>
    <div class="qq-top"><div class="qq-search2"><img loading="lazy" class="qq-search-ic" src="assets/icons/qq-search-logo.png" alt="">${esc(q.searchHint || '搜索歌曲、歌手')}</div>
      <img loading="lazy" class="qq-top-ic" src="assets/icons/qq-mail.png" alt=""><img loading="lazy" class="qq-top-ic" src="assets/icons/qq-menu.png" alt=""></div>
    <div class="qq-card">
      <div class="qq-card-user">${avatarHTML({name:q.name,avatar:q.avatar,color:'#31c27c'},'round qq-avatar')}
        <span class="grow"><b class="qq-name">${esc(q.name)}</b></span></div>
      <div class="qq-card-row"><span><b class="qq-member-link">会员中心 ›</b></span>
        <span class="qq-card-acts"><span><img loading="lazy" src="assets/icons/qq-dress.png" alt=""><small>装扮</small></span><span><img loading="lazy" src="assets/icons/qq-checkin.png" alt=""><small>日签</small></span><span><img loading="lazy" src="assets/icons/qq-follow.png" alt=""><small>关注</small></span></span></div>
    </div>
    <div class="qq-my2">
      <button data-act="tab" data-tab="fav"><img loading="lazy" src="assets/icons/qq-fav.png" alt="">收藏<small>${esc(q.favCount || favSongs.length || '')}</small></button>
      <span class="decor"><img loading="lazy" src="assets/icons/qq-local.png" alt="">本地<small>${esc(q.localCount || '')}</small></span>
      <span class="decor"><img loading="lazy" src="assets/icons/qq-audio.png" alt="">有声<small>${esc(q.audioText || '精彩待收听')}</small></span>
      <span class="decor"><img loading="lazy" src="assets/icons/qq-bought.png" alt="">已购<small>${esc(q.boughtCount || '')}</small></span>
    </div>
    <button class="qq-sec" data-act="tab" data-tab="recent">最近播放 <span>›</span></button>
    <div class="qq-recent2">
      <button class="qq-rc" data-act="tab" data-tab="recent"><span class="qq-four">${four}</span><b>已播歌曲</b><small>${playedSongs.length ? playedSongs.length + ' 首' : ''}</small></button>
      <div class="qq-rc">${cover(albumSong,'qq-rc-cover')}<b>专辑</b><small>${esc(albumSong.album || albumSong.title || '')}</small></div>
      <button class="qq-rc" data-act="tab" data-tab="like"><span class="qq-like-cover">♥</span><b>歌单</b><small>我喜欢${likedSongs.length ? ' · ' + likedSongs.length + ' 首' : ''}</small></button>
    </div>
    <div class="qq-playlist-head"><b>自建歌单 <sup>${esc(q.playlistCount || '0')}</sup></b><span>收藏歌单 <sup>${esc(q.favPlaylistCount || '0')}</sup></span><span class="grow"></span><img loading="lazy" class="qq-head-ic" src="assets/icons/qq-plus.png" alt=""><img loading="lazy" class="qq-head-ic" src="assets/icons/qq-import.png" alt=""><span>›</span></div>
    <div class="qq-new-playlist"><span class="qq-plus"><img loading="lazy" src="assets/icons/qq-plus-box.png" alt=""></span><span><b>新建 / 导入歌单</b><small>支持图片、文字、QQ号等多种导入方式</small></span></div>
  </div>`;
  return { title:'', hideBar:true, body, footer };
}
/* ---------------- Apple Music（照 Daniel 2026-12-23 截图） ---------------- */
const amSvg = {
  home:'<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z"/></svg>',
  discover:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg>',
  radio:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/></svg>',
  library:'<svg viewBox="0 0 24 24"><path d="M5 4v16M10 4v16M15.5 5.5 19 20"/></svg>',
  search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg>',
  next:'<svg viewBox="0 0 24 24"><path d="M6 6v12l8-6Z"/><path d="M16 6h2.5v12H16Z"/></svg>',
  shuffle:'<svg viewBox="0 0 24 24"><path d="M4 7h4l8 10h4m0 0-3-3m3 3-3 3M4 17h4l2.5-3.2M13.5 10.2 16 7h4m0 0-3-3m3 3-3 3"/></svg>',
  list:'<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" class="fill"/><circle cx="4.5" cy="12" r="1.2" class="fill"/><circle cx="4.5" cy="18" r="1.2" class="fill"/></svg>',
  mic:'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/></svg>',
  disc:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.6"/></svg>',
  note:'<svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="m12 4 2.3 4.7 5.2.8-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 9.5l5.2-.8Z"/></svg>',
  tv:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="m10 10 5 2.5-5 2.5Z"/></svg>',
  film:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4"/></svg>',
  tag:'<svg viewBox="0 0 24 24"><path d="M4 4h7l9 9-7 7-9-9Z"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>',
  layers:'<svg viewBox="0 0 24 24"><path d="m12 4 9 4.5-9 4.5-9-4.5Z"/><path d="m3.5 12.5 8.5 4.2 8.5-4.2M3.5 16.5l8.5 4.2 8.5-4.2"/></svg>',
  pen:'<svg viewBox="0 0 24 24"><path d="m5 19 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L9 18Z"/></svg>',
  download:'<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5M5 20h14"/></svg>',
  pause:'<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>',
  prev:'<svg viewBox="0 0 24 24"><path d="M11 6v12L3 12Z"/><path d="M21 6v12l-8-6Z"/></svg>',
  nextBig:'<svg viewBox="0 0 24 24"><path d="M13 6v12l8-6Z"/><path d="M3 6v12l8-6Z"/></svg>',
  quote:'<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="13" rx="4"/><path d="M8 21l1.5-3M9.5 10.5c.2 1.8-1 3-2.5 3.5M15.5 10.5c.2 1.8-1 3-2.5 3.5"/></svg>',
  airplay:'<svg viewBox="0 0 24 24"><path d="m12 15 6 7H6Z"/><path d="M6.5 10.5a8 8 0 0 1 11 0M4 7a12 12 0 0 1 16 0"/></svg>',
  volLow:'<svg viewBox="0 0 24 24"><path d="M4 10v4h3.5L12 18V6l-4.5 4Z"/></svg>',
  volHigh:'<svg viewBox="0 0 24 24"><path d="M4 10v4h3.5L12 18V6l-4.5 4Z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/></svg>',
};
function renderAppleMusic(tab = 'home') {
  const a = state.music.apple, songs = a.songs || [];
  a.featuredTitle ??= '你是我的一场雨'; a.featuredArtist ??= '江语晨 · 最新发行'; a.featuredCover ??= '';
  a.discover ??= { section1:'热播金曲：国语流行', cardLabel:'专属精选', cardTitle:'', cardSub:'', cardCover:'', section2:'2026 热门歌曲', cards:[] };
  a.radio ??= { section1:'推荐电台', cardLabel:'专属精选', cardTitle:'', cardSub:'', cardCover:'', section2:'新近内容', items:[] };
  a.discover.cards ??= []; a.radio.items ??= [];
  const titles = { home:'主页', discover:'新发现', radio:'广播', library:'资料库', songs:'歌曲' };
  const head = `<div class="am2-status"><span>${fmtClock()}</span>${statusIcons()}</div>
    <div class="am2-head"><h1>${titles[tab] || '主页'}</h1>${avatarHTML({name:a.name,avatar:a.avatar,color:'#fa2d48'},'round am2-avatar')}</div>`;
  const cover = (sg, cls) => sg && sg.cover
    ? `<img loading="lazy" class="${cls}" src="${esc(sg.cover)}" alt="">`
    : `<span class="${cls} am2-cover-fallback">♪</span>`;
  const bigCard = (title, sub, img, sg, label = '专属精选') => `<${sg ? `button data-act="am-open" data-id="${esc(sg.id)}"` : 'div'} class="am2-bigcard" ${img ? `style="background-image:linear-gradient(rgba(0,0,0,.05),rgba(0,0,0,.48)),url(${esc(img)})"` : ''}>
      <span class="am2-bigcard-text">${label ? `<small>${esc(label)}</small>` : ''}<b>${esc(title)}</b><span>${esc(sub)}</span></span></${sg ? 'button' : 'div'}>`;
  // 新发现/广播的大卡与小卡：编辑器单独填，留空回退主页大卡；小卡可关联歌曲（留空字段跟随歌曲、点开播放），也可纯手动
  const pageBigCard = cfg => bigCard(cfg.cardTitle || a.featuredTitle, cfg.cardSub || a.featuredArtist,
    cfg.cardCover || a.featuredCover, null, cfg.cardLabel ?? '专属精选');
  const resolveCard = c => { const sg = songs.find(x => x.id === c.songId);
    return { sg, title:c.title || sg?.title || '还没有歌曲', sub:c.sub || sg?.artist || '', cover:c.cover || sg?.cover || '' }; };
  const manualSmallCard = c => { const r = resolveCard(c);
    return `<${r.sg ? `button data-act="am-open" data-id="${esc(r.sg.id)}"` : 'div'} class="am2-smallcard">${r.cover ? `<img loading="lazy" class="am2-small-cover" src="${esc(r.cover)}" alt="">` : '<span class="am2-small-cover am2-cover-fallback">♪</span>'}
      <b>${esc(r.title)}</b><small>${esc(r.sub)}</small></${r.sg ? 'button' : 'div'}>`; };
  const smallCard = sg => `<${sg ? `button data-act="am-open" data-id="${esc(sg.id)}"` : 'div'} class="am2-smallcard">${cover(sg,'am2-small-cover')}
      <b>${esc(sg ? sg.title : '还没有歌曲')}</b><small>${esc(sg ? sg.artist : '去编辑器添加')}</small></${sg ? 'button' : 'div'}>`;
  let body = `<div class="am2-page">${head}`;
  if (tab === 'home') {
    body += `<div class="am2-sec">专属精选推荐</div><div class="am2-hscroll">
      ${bigCard(a.featuredTitle, a.featuredArtist, a.featuredCover)}
      ${songs.map(sg => bigCard(sg.title, sg.artist, sg.cover, sg)).join('')}</div>
      <div class="am2-sec">最近播放 <span>›</span></div>
      <div class="am2-hscroll">${(songs.length ? songs : [null]).map(smallCard).join('')}</div>`;
  } else if (tab === 'discover') {
    const d = a.discover;
    body += `<div class="am2-sec">${esc(d.section1 || '热播金曲：国语流行')}</div><div class="am2-hscroll">${pageBigCard(d)}</div>
      <div class="am2-sec">${esc(d.section2 || '2026 热门歌曲')} <span>›</span></div>
      <div class="am2-hscroll">${d.cards.length ? d.cards.map(manualSmallCard).join('')
        : (songs.length ? songs : [null,null]).map(smallCard).join('')}</div>`;
  } else if (tab === 'radio') {
    const r = a.radio;
    const rows = r.items.length ? r.items.map(c => { const x = resolveCard(c);
        return `<${x.sg ? `button data-act="am-open" data-id="${esc(x.sg.id)}"` : 'div'} class="am2-song">${x.cover ? `<img loading="lazy" class="am2-song-cover" src="${esc(x.cover)}" alt="">` : '<span class="am2-song-cover am2-cover-fallback">♪</span>'}
        <span class="grow"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><span class="am2-more">${dotsIcon}</span></${x.sg ? 'button' : 'div'}>`; }).join('')
      : songs.map(sg => `<button class="am2-song" data-act="am-open" data-id="${esc(sg.id)}">${cover(sg,'am2-song-cover')}
        <span class="grow"><b>${esc(sg.title)}</b><small>${esc(sg.artist)}</small></span><span class="am2-more">${dotsIcon}</span></button>`).join('');
    body += `<div class="am2-sec">${esc(r.section1 || '推荐电台')}</div><div class="am2-hscroll">${pageBigCard(r)}</div>
      <div class="am2-sec">${esc(r.section2 || '新近内容')} <span>›</span></div>${rows
        || '<p class="am2-empty">还没有歌曲，去编辑器添加。</p>'}`;
  } else if (tab === 'songs') {
    body += `<button class="am2-back-row" data-act="app-back" aria-label="返回资料库">‹ 资料库</button>
      <div class="am2-song-actions">
        <button data-act="am-play-all">${amSvg.play}播放</button><button data-act="am-shuffle">${amSvg.shuffle}随机播放</button></div>
      ${songs.map(sg => `<button class="am2-song" data-act="am-open" data-id="${esc(sg.id)}">${cover(sg,'am2-song-cover')}
        <span class="grow"><b>${esc(sg.title)}</b><small>${esc(sg.artist)}${sg.album ? ' · ' + esc(sg.album) : ''}</small></span>
        <span class="am2-more">${dotsIcon}</span></button>`).join('')
        || '<p class="am2-empty">还没有歌曲，去编辑器「内容 → Apple Music」添加封面、歌名、歌手。</p>'}`;
  } else {
    const rows = [[amSvg.list,'播放列表'],[amSvg.mic,'艺人'],[amSvg.disc,'专辑'],[amSvg.note,'歌曲'],
      [amSvg.star,'专属推荐'],[amSvg.tv,'电视和电影'],[amSvg.film,'音乐视频'],[amSvg.tag,'类型'],
      [amSvg.layers,'合辑'],[amSvg.pen,'作曲者'],[amSvg.download,'已下载']];
    body += `<div class="am2-lib">${rows.map(([ic,t]) => t === '歌曲'
      ? `<button class="am2-lib-row" data-act="tab" data-tab="songs"><span class="am2-lib-ic">${ic}</span><span class="grow">${t}</span><span class="am2-chev">›</span></button>`
      : `<div class="am2-lib-row decor"><span class="am2-lib-ic">${ic}</span><span class="grow">${t}</span><span class="am2-chev">›</span></div>`).join('')}</div>
      <div class="am2-sec">最近添加</div>
      <div class="am2-hscroll">${(songs.length ? songs : [null]).map(smallCard).join('')}</div>`;
  }
  body += `</div>`;
  const cur = songs.find(x => x.id === ui.amSongId) || songs[0];
  const playing = !!(ui.amPlaying && cur && ui.amSongId === cur.id);
  // v51 Apple Music 播放页照 Daniel 截图：大封面/歌名歌手/星标/进度/音量；歌词不显示
  if (tab === 'player') {
    const sg = cur || { title:'还没有歌曲', artist:'' }, t = playerTimes('am', sg);
    const vol = Math.round((ui.amVolume ?? 0.7) * 100);
    return { title:'', hideBar:true, noHomeBtn:true, dark:true, footer:'', body:
    `<div class="am-now">
      <div class="am-now-status"><span>${fmtClock()}</span>${statusIcons(true)}</div>
      <button class="am-now-grab" data-act="am-back" aria-label="返回上一页"><i></i></button>
      ${sg.cover ? `<img loading="lazy" class="am-now-cover" src="${esc(sg.cover)}" alt="">` : '<div class="am-now-cover am-now-fallback">♪</div>'}
      <div class="am-now-main">
        <div class="am-now-title-row"><span class="grow"><h1>${esc(sg.title)}</h1><p>${esc(sg.artist || '')}</p></span>
          <button class="am-now-circle ${sg.starred ? 'starred' : ''}" data-act="am-star" aria-label="星标">${amSvg.star}</button>
          <span class="am-now-circle" aria-hidden="true">${dotsIcon}</span></div>
        <input class="player-range am-range" type="range" min="0" max="1000" value="${Math.round(t.pct * 10)}"
          data-seek="am" data-player-progress="am" style="--p:${t.pct}%" aria-label="播放进度">
        <div class="am-now-times"><span data-player-cur="am">${fmtDur(t.cur)}</span>
          ${playing ? '<span></span>' : '<span class="am-paused-pill">已暂停</span>'}
          <span data-player-remain="am">-${fmtDur(Math.max(0, t.dur - t.cur))}</span></div>
        <div class="am-now-controls">
          <button data-act="am-prev" aria-label="上一首">${amSvg.prev}</button>
          <button class="am-now-play" data-act="am-toggle" aria-label="${playing ? '暂停' : '播放'}">${playing ? amSvg.pause : amSvg.play}</button>
          <button data-act="am-next" aria-label="下一首">${amSvg.nextBig}</button>
        </div>
        <div class="am-volume"><span aria-hidden="true">${amSvg.volLow}</span>
          <input class="player-range am-vol-range" type="range" min="0" max="100" value="${vol}" data-volume="am" style="--p:${vol}%" aria-label="音量">
          <span aria-hidden="true">${amSvg.volHigh}</span></div>
        <div class="am-now-bottom" aria-hidden="true"><span>${amSvg.quote}</span><span>${amSvg.airplay}</span><span>${amSvg.list}</span></div>
      </div>
    </div>` };
  }
  const footer = `<div class="am2-dock">
    <div class="am2-mini" data-act="am-open-player" role="button" aria-label="打开播放页">${cur ? cover(cur,'am2-mini-cover') : '<span class="am2-mini-cover am2-cover-fallback">♪</span>'}
      <span class="grow"><b>${esc(cur ? cur.title : '未在播放')}</b>${cur ? `<small>${esc(cur.artist)}</small>` : ''}</span>
      <button class="am2-mini-btn" data-act="am-toggle" aria-label="${playing ? '暂停' : '播放'}">${playing ? amSvg.pause : amSvg.play}</button>
      <button class="am2-mini-btn" data-act="am-next" aria-label="下一首">${amSvg.next}</button></div>
    <nav class="am2-tabbar">
      ${[['home','主页'],['discover','新发现'],['radio','广播'],['library','资料库']].map(([id,label]) =>
        `<button data-act="tab" data-tab="${id}" class="${tab === id || (tab === 'songs' && id === 'library') ? 'on' : ''}">${amSvg[id]}${label}</button>`).join('')}
      <span class="am2-search">${amSvg.search}</span></nav></div>`;
  return { title:'', hideBar:true, noHomeBtn:true, body, footer };
}

/* ---------------- 美团 / 支付宝 / 设置 / 其他 ---------------- */
function renderMeituan() {
  const m = state.meituan;
  const shops = m.shops || [];
  const cats = [['mt-food','美食'],['mt-drink','甜点饮品'],['mt-market','超市便利'],['mt-fruit','蔬菜水果'],['mt-medicine','看病买药'],['mt-night','夜宵']];
  const tags = s => String(s.tags || '').split(/[，,]/).map(t => t.trim()).filter(Boolean)
    .map(t => `<span class="mt-tag">${esc(t)}</span>`).join('');
  const hot = s => s.hot ? '<span class="mt-hot">常点</span>' : '';
  const hero = shops[0];
  const heroCard = hero ? `<div class="mt-hero">
      ${hero.image ? `<img loading="lazy" class="mt-hero-img" src="${esc(hero.image)}" alt="">` : ''}
      <div class="mt-hero-body">
        <div class="mt-name-row"><b class="mt-name">${esc(hero.name)}</b>${hot(hero)}<span class="mt-delivery">${esc(hero.delivery || '美团快送')}</span></div>
        <div class="mt-line"><span class="mt-rating">${esc(hero.rating)}分</span><span>起送¥${esc(hero.minOrder)}</span><span>月售${esc(hero.monthly)}</span><span class="mt-kitchen">${esc(hero.kitchen)}</span><span>${esc(hero.fee)}</span><span class="mt-dist">${esc(hero.distance)}&ensp;${esc(hero.time)}</span></div>
        <div class="mt-tags">${tags(hero)}</div>
        ${hero.recommend ? `<div class="mt-recommend"><b>推荐理由</b><span>${esc(hero.recommend)}</span></div>` : ''}
      </div></div>` : '';
  const card = s => `<div class="mt-shop">
      <span class="mt-thumb-wrap">${s.image ? `<img loading="lazy" class="mt-thumb" src="${esc(s.image)}" alt="">` : avatarHTML({name:s.name,color:'#ffd94d'})}${s.badge ? `<span class="mt-badge">${esc(s.badge)}</span>` : ''}</span>
      <div class="grow">
        <div class="mt-name-row"><b class="mt-name">${esc(s.name)}</b>${hot(s)}<span class="mt-more">${dotsIcon}</span></div>
        <div class="mt-line"><span>月售${esc(s.monthly)}</span><span class="mt-kitchen">${esc(s.kitchen)}</span><span class="mt-delivery">${esc(s.delivery || '美团快送')}</span></div>
        <div class="mt-line"><span>起送 ¥${esc(s.minOrder)}</span><span>${esc(s.fee)}</span><span class="mt-dist">${esc(s.distance)}&ensp;${esc(s.time)}</span></div>
        <div class="mt-tags"><span class="mt-rating">${esc(s.rating)}分</span>${tags(s)}</div>
        ${s.coupon || s.couponExtra ? `<div class="mt-coupons">${s.coupon ? `<span class="mt-coupon"><b>神券</b> ${esc(s.coupon)}</span>` : ''}${s.couponExtra ? `<span class="mt-coupon">${esc(s.couponExtra)}</span>` : ''}</div>` : ''}
      </div></div>`;
  const barIcon = {
    home:'<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z"/><circle cx="12" cy="14.5" r="2.6"/></svg>',
    coupon:'<svg viewBox="0 0 24 24"><path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1a2.5 2.5 0 0 0 0-5Z"/><path d="M9.5 15.5c1.6-2.4 3.4-4.6 5-7"/></svg>',
    order:'<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="16" rx="4"/><path d="M9 12h6"/></svg>',
    me:'<svg viewBox="0 0 24 24"><path d="M7 20v-5.5A5 5 0 0 1 17 14.5V20"/><circle cx="12" cy="8" r="3.4"/></svg>' };
  return { title:'', hideBar:true, noHomeBtn:true, body:
    `<div class="mt-page">
     <div class="mt-head">
       <div class="mt-status"><span>${fmtClock()}</span>${statusIcons()}</div>
       <div class="mt-addr"><span class="mt-pin">◎</span><b>${esc(m.address || '选择收货地址')}</b><span>›</span><span class="mt-msg">…</span></div>
       <div class="mt-search"><span class="mt-search-hint">⌕&ensp;${esc(m.searchHint || '搜索商家或商品')}</span><b>搜索</b></div>
     </div>
     <div class="mt-cats">${cats.map(([ic,label]) =>
       `<span class="mt-cat"><span class="ci"><img loading="lazy" src="${assetURL('assets/icons/' + ic + '.png')}" alt="">${label === '蔬菜水果' ? '<span class="tag">抽免单</span>' : ''}</span>${label}</span>`).join('')}
       <span class="mt-cat-dots"><i class="on"></i><i></i></span></div>
     ${heroCard}
     <div class="mt-sec"><b>附近商家</b><span class="mt-sec-dim">特价外卖</span><span class="mt-sec-pill">一键下单</span></div>
     <div class="mt-list">${shops.slice(1).map(card).join('') || empty('还没有商家')}</div>
     </div>`,
    footer:`<nav class="mt-tabbar">${[['home','首页',1],['coupon','神券',0],['order','订单',0],['me','我的',0]]
      .map(([ic,label,on]) => `<span class="${on ? 'on' : ''}">${barIcon[ic]}${label}</span>`).join('')}</nav>` };
  // 六个分类和底栏只做装饰，不能点；地址/商家都在编辑器里改，手机内无入口
}
function renderAlipay() {
  const a = state.alipay;
  return { title:'支付宝', body:
    `<div style="background:#1677ff;color:#fff;padding:64px 18px 22px">
       <div class="row">${avatarHTML({name:a.name,avatar:a.avatar,color:'#7ab8ff'},'round')}<b>${esc(a.name)}</b></div>
       <div style="margin-top:18px;font-size:13px;opacity:.85">余额</div><div style="font-size:32px;font-weight:700">${esc(a.balance || '0.00')}</div></div>
     <div style="display:grid;grid-template-columns:repeat(4,1fr);text-align:center;background:#fff;padding:16px 6px;font-size:13px">
       ${[['📷','扫一扫'],['💳','付款码'],['🚇','出行'],['📱','充值'],['💰','余额宝'],['🏦','银行卡'],['🎁','红包'],['➕','更多']].map(([ic,t])=>`<span><span style="font-size:25px;display:block;margin-bottom:5px">${ic}</span>${t}</span>`).join('')}</div>
     <h4 style="padding:14px 16px 4px;margin:0">账单</h4>
     ${byTime(a.bills).map(b => `<div class="list-row">${avatarHTML({name:b.title,avatar:b.avatar,color:'#7ab8ff'},'round')}<span class="grow">${esc(b.title)}<span class="sub" style="display:block">${fmtDate(b.time)}</span></span><b>${esc(b.amount)}</b></div>`).join('') || empty('还没有账单')}` };
}
function renderSettings() {
  const o = state.settings;
  const chev = '<span class="set-chev">›</span>';
  const row = (ic, label, right = chev, act = '') =>
    `<button class="set-row" ${act ? `data-act="${act}"` : ''}><img loading="lazy" class="set-ic-img" src="${assetURL('assets/icons/' + ic + '.png')}" alt=""><span class="grow">${label}</span><span class="set-right">${right}</span></button>`;
  const plain = (label, badge) =>
    `<div class="set-plain"><span class="grow">${label}</span><span class="set-badge">${badge}</span>${chev}</div>`;
  const wifi = state.phone.wifiName ? `<span class="set-val">${esc(state.phone.wifiName)}</span>${chev}` : chev;
  return { title:'', hideBar:true, body:
    `<div class="set-page"><div class="set-title">设置</div>
     <div class="set-card set-owner-card">
       <div class="set-owner">${avatarHTML(owner('settings'))}<div class="grow"><b>${esc(o.name)}</b>
       <div class="sub">Apple账户、iCloud+等</div></div>${chev}</div>
       ${plain('Apple账户建议', 2)}
     </div>
     <div class="set-card set-finish">${plain('完成 iPhone 设置', 1)}</div>
     <div class="set-card set-group">
       ${row('set-flight','飞行模式','<span class="switch" data-switch></span>','toggle')}
       ${row('set-wifi','无线局域网', wifi)}
       ${row('set-bluetooth','蓝牙',`<span class="set-val">打开</span>${chev}`)}
       ${row('set-cellular','蜂窝网络')}
       ${row('set-hotspot','个人热点')}
       ${row('set-battery','电池')}
       ${row('set-vpn','VPN','<span class="switch on" data-switch></span>','toggle')}
     </div>
     <div class="set-card set-group set-more">
       ${row('set-general','通用')}
       ${row('set-accessibility','辅助功能')}
       ${row('set-action-button','操作按钮')}
       ${row('set-standby','待机显示')}
       ${row('set-control-center','控制中心')}
       ${row('set-wallpaper','墙纸')}
       ${row('set-search','搜索')}
       ${row('set-display','显示与亮度')}
       ${row('set-camera','相机')}
       ${row('set-home-screen','主屏幕与 App 资源库')}
       ${row('set-siri','Siri')}
     </div>
     <div class="set-search"><span class="set-search-ic"><svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="m17.2 17.2 6 6"/></svg>搜索</span><span class="set-mic"><svg viewBox="0 0 28 28" aria-hidden="true"><rect x="11" y="3" width="6" height="13" rx="3"/><path d="M6.5 13.5a7.5 7.5 0 0 0 15 0M14 21v4"/></svg></span></div></div>` };
}
function renderWeather() {
  const w = state.weather;
  const hrs = String(w.hourly || '').split('\n').filter(Boolean).map(l => l.trim().split(/\s+/));
  const days = String(w.daily || '').split('\n').filter(Boolean).map(l => l.trim().split(/\s+/));
  const los = days.map(d => Number(d[2]) || 0), his = days.map(d => Number(d[3]) || 0);
  const mn = Math.min(...los, Number(w.lo) || 0), mx = Math.max(...his, Number(w.hi) || 0), span = Math.max(1, mx - mn);
  return { title:'', hideBar:true, body:`<div class="wt">
    <div class="wt-head"><div class="wt-loc">我的位置</div><div class="wt-city">${esc(w.city)}</div>
    <div class="wt-temp">${esc(w.temp)}°</div>
    <div class="wt-hilo">最高${esc(w.hi)}°　最低${esc(w.lo)}°</div><div class="wt-cond">${esc(w.cond)}</div></div>
    <div class="wt-card"><div class="wt-note">${esc(w.note)}</div>
      <div class="wt-hrs">${hrs.map(h => `<span><i>${esc(h[0] || '')}</i><b>${esc(h[1] || '☀️')}</b><strong>${esc(h[2] || '')}°</strong></span>`).join('')}</div></div>
    <div class="wt-card"><div class="wt-card-t">▦ 每日天气预报</div>
      ${days.map(d => { const lo = Number(d[2]) || 0, hi = Number(d[3]) || 0;
        return `<div class="wt-drow"><span class="wt-day">${esc(d[0])}</span><span>${esc(d[1] || '')}</span><span class="wt-lo">${lo}°</span>
        <span class="wt-bar"><i style="left:${(lo - mn) / span * 100}%;width:${Math.max(8, (hi - lo) / span * 100)}%"></i></span><span>${hi}°</span></div>`; }).join('')}</div>
    <div class="wt-foot"><span>🗺</span><span class="wt-dots">➤ ● ○ ○ ○ ○ ○</span><span>☰</span></div></div>` };
}
function renderMap() {
  // v77 照 Daniel Apple 地图外滩截图：左上天气/AQI、右中毛玻璃胶囊、底部毛玻璃面板。
  // 面板展开=地点大圆图标+最近搜索；点拖动条/搜索胶囊收起成底部搜索胶囊，再点展开。搜索框只是样子，手机里不能打字。
  const m = state.map || {}, w = state.weather || {};
  const expanded = ui.mapSheet !== false;
  const svg = {
    cloud:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M8.5 21a5 5 0 1 1 .8-9.9A7 7 0 0 1 22.6 13 4.6 4.6 0 0 1 21.5 21Z" fill="#a7b4c2"/></svg>',
    layers:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M6 5v18l5-2.4V7.4L6 5Zm8 2.4v13.2l5 2.4V5l-5 2.4Z" fill="#111"/></svg>',
    loc:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M24 4 6.5 12.2l6.8 2.5 2.5 6.8L24 4Z" fill="none" stroke="#0a84ff" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    search:'<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="#3a3a3c" stroke-width="2.6"/><path d="m17.2 17.2 6 6" stroke="#3a3a3c" stroke-width="2.6" stroke-linecap="round"/></svg>',
    mic:'<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="11" y="3" width="6" height="13" rx="3" fill="#111"/><path d="M6.5 13.5a7.5 7.5 0 0 0 15 0M14 21v4" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round"/></svg>',
    home:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 13 14 4l10 9v10a1.5 1.5 0 0 1-1.5 1.5h-5v-7h-7v7h-5A1.5 1.5 0 0 1 4 23Z" fill="#0a84ff"/></svg>',
    work:'<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="9" width="22" height="14" rx="3" fill="#0a84ff"/><path d="M10 9V7a4 4 0 0 1 4-4h0a4 4 0 0 1 4 4v2h-2.5V7a1.5 1.5 0 0 0-3 0v2Z" fill="#0a84ff"/><path d="M3 14h22v2.4H3Z" fill="#fff" opacity=".85"/></svg>',
    building:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 24V10h8v14H4Zm10 0V5h10v19h-10Z" fill="#fff"/><g fill="#8e8e93"><path d="M6.5 13h2v2h-2Zm0 4h2v2h-2Zm3.5-4h2v2h-2Zm0 4h2v2h-2ZM16.5 8h2v2h-2Zm3.5 0h2v2h-2Zm-3.5 4h2v2h-2Zm3.5 0h2v2h-2Zm-3.5 4h2v2h-2Zm3.5 0h2v2h-2Z"/></g></svg>',
  };
  const aqi = Number(w.aqi) || 0;
  const aqiColor = aqi > 150 ? '#ff9500' : aqi > 100 ? '#ffcc00' : '#34c759';
  const searchRow = `<div class="amap-search-row">
      <button type="button" class="amap-search" data-act="map-sheet" aria-label="${expanded ? '收起地图面板' : '展开地图面板'}">
        <span class="amap-mag">${svg.search}</span><span>Apple “地图”</span><span class="amap-mic">${svg.mic}</span>
      </button>
      <span class="amap-avatar-wrap">${avatarHTML({ name:'我', avatar:m.avatar, color:'#f2a7bb' }, 'round amap-avatar')}</span>
    </div>`;
  const sheet = expanded ? `<section class="amap-card" aria-label="地图地点和最近搜索">
      <button type="button" class="amap-grab-btn" data-act="map-sheet" aria-label="收起地图面板"><span class="amap-grab"></span></button>
      ${searchRow}
      <div class="amap-sec">地点 <span>›</span></div>
      <div class="amap-places">
        <div class="amap-place-item"><i class="light">${svg.home}</i><b>${esc(m.homeName || '家')}</b><small class="blue">${esc(m.homeSub || '添加')}</small></div>
        <div class="amap-place-item"><i class="light">${svg.work}</i><b>${esc(m.workName || '工作')}</b><small class="blue">${esc(m.workSub || '添加')}</small></div>
        <div class="amap-place-item"><i class="grey">${svg.building}</i><b>${esc(m.placeName || '东方明珠')}</b><small>${esc(m.placeDist || '')}</small></div>
        <div class="amap-place-item"><i class="light plus">+</i><b>${esc(m.addName || '添加')}</b><small>&nbsp;</small></div>
      </div>
      <div class="amap-sec">最近搜索 <span>›</span></div>
      <div class="amap-recent"><i>${svg.search}</i><span class="grow"><b>${esc(m.recentName || '外滩')}</b><small>${esc(m.recentAddr || '上海市')}</small></span><span class="amap-dots">${dotsIcon}</span></div>
    </section>`
    : `<section class="amap-card collapsed" aria-label="地图搜索">${searchRow}</section>`;
  return { title:'地图', hideBar:true, noHomeBtn:true, body:`<div class="amap ${expanded ? 'sheet-open' : 'sheet-closed'}">
    <img loading="lazy" class="amap-img" src="${esc(m.image || 'assets/map-bund.svg')}" alt="" draggable="false">
    <div class="amap-status"><span class="amap-clock">${fmtClock()}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 5 10.5l6 2.2 2.2 6L21 3Z" fill="#111"/></svg></span>${statusIcons()}</div>
    <div class="amap-weather"><div class="amap-w-row">${svg.cloud}<b>${esc(w.temp || '')}°</b></div>
      <div class="amap-aqi">AQI ${esc(w.aqi || '')}<i style="background:${aqiColor}"></i></div></div>
    <div class="amap-capsule" aria-hidden="true"><span>${svg.layers}</span><i></i><span>${svg.loc}</span></div>
    ${sheet}
  </div>` };
}
function renderCamera() {
  const c = state.camera;
  const media = !c.image ? `<div class="cam-empty">${esc(c.note || '在编辑器上传一张图当取景画面')}</div>`
    : /^(data:video|\S+\.(mp4|mov|webm)(\?|$))/i.test(c.image)
      ? `<video class="cam-view-media" src="${esc(c.image)}" autoplay muted loop playsinline></video>`
      : `<img loading="lazy" class="cam-view-media" src="${esc(c.image)}" alt="">`;
  const flip = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M23 14a9 9 0 0 1-15.4 6.2M5 14a9 9 0 0 1 15.4-6.2"/><path d="M20.8 3.8v4.4h-4.4M7.2 24.2v-4.4h4.4"/></svg>';
  return { title:'相机', hideBar:true, dark:true, noHomeBtn:true, body:`<div class="cam-app">
    <div class="cam-head"><span class="cam-ev"><small>EV</small><b>-0.3</b></span><span class="cam-green-dot"></span>
      <span class="cam-controls" aria-hidden="true">
        <svg viewBox="0 0 28 28"><path d="M21 18.5A8.5 8.5 0 1 1 9.5 7a7 7 0 0 0 11.5 11.5Z"/><circle cx="20" cy="6" r="1"/><circle cx="23" cy="9" r="1"/><circle cx="18" cy="3.5" r=".8"/></svg>
        <svg viewBox="0 0 28 28"><path d="M15.5 2 6 16h6l-2 10 10.5-14h-6.2L15.5 2Z"/><circle cx="20" cy="20" r="4.6"/><path d="M18.4 22.2 20 18l1.6 4.2M19.1 20.8h1.8"/></svg>
        <svg viewBox="0 0 28 28"><circle cx="13" cy="13" r="8.5" stroke-dasharray="2 2.4"/><circle cx="13" cy="13" r="3.4"/><circle cx="20.5" cy="20.5" r="4.4"/><path d="M18.9 22.6 20.5 18.5l1.6 4.1M19.7 21.2h1.7"/></svg>
        <svg viewBox="0 0 28 28" class="cam-grid-ic">${[8,14,20].map(y=>[8,14,20].map(x=>`<circle cx="${x}" cy="${y}" r="1.8"/>`).join('')).join('')}</svg>
      </span></div>
    <div class="cam-view">${media}
      <span class="cam-grid-lines" aria-hidden="true"></span>
      <span class="cam-cross" aria-hidden="true"><i></i><b></b></span>
      <span class="cam-macro" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M14 21v-8M14 13c-4 0-6-2.7-6-7 3.5 0 6 2 6 5 0-3 2.5-5 6-5 0 4.3-2 7-6 7ZM14 21c-3.5.2-6-1.5-7.5-4.5C10 16.2 12.7 17.8 14 21Zm0 0c3.5.2 6-1.5 7.5-4.5C18 16.2 15.3 17.8 14 21Z"/></svg></span>
      <span class="cam-zoom" aria-hidden="true"><span>.5</span><b>1×</b><span>2</span><span>3</span></span>
    </div>
    <div class="cam-bottom">
      <span class="cam-shutter" aria-hidden="true"></span>
      <div class="cam-bottom-row">
        <span class="cam-thumb">${c.image && !/^data:video/i.test(c.image) ? `<img loading="lazy" src="${esc(c.image)}" alt="">` : ''}</span>
        <span class="cam-modes"><span>视频</span><b>照片</b></span>
        <span class="cam-flip" aria-hidden="true">${flip}</span>
      </div>
    </div></div>` };
}
/* ---------------- 照片图库（照 Daniel 2026-12-23 截图） ----------------
   图库大标题 + N个项目、右上菜单圆钮/选择胶囊（装饰）、五列无间隙网格，
   按上传时间新→旧排（时间在编辑器改）；点图进大图查看显示时间，可上一张/下一张。
   底部毛玻璃胶囊：图库（蓝选中）/ 精选集（装饰）+ 搜索圆钮（装饰）。手机内无上传入口。 */
function renderPhotos() {
  const list = sortedPhotos(state.photos);
  const cur = typeof ui !== 'undefined' && ui.photoId ? list.findIndex(p => p.id === ui.photoId) : -1;
  if (cur >= 0) {
    const p = list[cur];
    const d = p.time ? new Date(p.time) : null;
    const dateLabel = d && !isNaN(d) ? `${d.getMonth()+1}月${d.getDate()}日` : fmtPhotoTime(p.time);
    const timeLabel = d && !isNaN(d) ? `${d.getHours()<12?'上午':'下午'}${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}` : '';
    const ic = {
      share:'<svg viewBox="0 0 24 24"><path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/></svg>',
      heart:'<svg viewBox="0 0 24 24"><path d="M12 20.3S3.8 15.2 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.6-8.2 10.7-8.2 10.7Z"/></svg>',
      info:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
      sliders:'<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></svg>',
      trash:'<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v6M14 11v6"/></svg>'};
    return { title:'图库', hideBar:true, noHomeBtn:true, body:`<div class="ph-viewer">
      <div class="ph-viewer-top">
        <button class="ph-circle" data-act="photo-back" aria-label="返回图库">‹</button>
        <span class="ph-date-pill"><b>${esc(dateLabel)}</b><small>${esc(timeLabel)}</small></span>
        <span class="ph-circle decor" aria-hidden="true"><svg viewBox="0 0 24 24" class="ph-dots"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></span>
      </div>
      <div class="ph-viewer-main"><img loading="lazy" src="${esc(p.src)}" alt=""></div>
      <div class="ph-film">${list.map((x,i)=>`<button class="ph-film-cell${i===cur?' on':''}" data-act="photo-open" data-id="${esc(x.id)}" aria-label="第${i+1}张"><img loading="lazy" src="${esc(x.src)}" alt=""></button>`).join('')}</div>
      <div class="ph-viewer-bottom">
        <span class="ph-circle decor">${ic.share}</span>
        <span class="ph-bottom-pill"><span class="decor">${ic.heart}</span><span class="decor">${ic.info}</span><span class="decor">${ic.sliders}</span></span>
        <span class="ph-circle decor">${ic.trash}</span>
      </div></div>` };
  }
  const menuIc = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 8h20M6.5 14h15M9.5 20h9"/></svg>';
  const libraryIc = '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="7" y="7" width="17" height="15" rx="2.5"/><path d="M4 19V7.5A2.5 2.5 0 0 1 6.5 5H20"/><circle cx="12" cy="12" r="1.8"/><path d="m8 21 4.5-4.5 3 3L19 16l3 3"/></svg>';
  const collectionsIc = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M5 10.5 14 5l9 5.5-9 5.5-9-5.5Z"/><path d="m5 15.5 9 5.5 9-5.5"/></svg>';
  const searchIc = '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="m17.2 17.2 6 6"/></svg>';
  return { title:'图库', hideBar:true, noHomeBtn:true, body:`<div class="ph-app">
    ${typeof iosStatus === 'function' ? iosStatus() : ''}
    <div class="ph-head">
      <div class="ph-head-main"><h1>图库</h1><p>${list.length.toLocaleString('en-US')}个项目</p></div>
      <span class="ph-menu" aria-hidden="true">${menuIc}</span>
      <span class="ph-select" aria-hidden="true">选择</span>
    </div>
    <div class="ph-scroll">${list.length
      ? `<div class="ph-grid">${list.map(p =>
          `<button class="ph-cell" data-act="photo-open" data-id="${esc(p.id)}" aria-label="查看照片 ${esc(fmtPhotoTime(p.time))}"><img src="${esc(p.src)}" alt="" loading="lazy"></button>`).join('')}</div>`
      : '<div class="ph-empty">还没有照片<br><small>去编辑器「📝 内容 → 照片」上传，可以多选</small></div>'}
    </div></div>`,
    footer:`<div class="ph-dock"><nav class="ph-tabs">
      <span class="on">${libraryIc}<span>图库</span></span>
      <span aria-hidden="true">${collectionsIc}<span>精选集</span></span></nav>
      <span class="ph-search" aria-hidden="true">${searchIc}</span></div>` };
}
function renderNotes() {
  return { title:'备忘录', body: '<div class="wx-search">🔍 搜索</div>' + (state.notes.length
    ? byTime(state.notes).map(n => `<div class="big-card"><b>${esc(n.title)}</b><div class="sub">${fmtDate(n.time)}</div>
        <div style="margin-top:7px;line-height:1.6;white-space:pre-wrap">${esc(n.text)}</div></div>`).join('')
     : empty('还没有备忘录')) };
}
function renderMeitu() {
  const list = state.meitu.images || [];
  const img = list.length ? list[Math.floor(Math.random() * list.length)] : '';
  const media = !img ? '<div class="mtx-empty">美颜相机<br>去编辑器导入图片/视频</div>'
    : /^(data:video|\S+\.(mp4|mov|webm)(\?|$))/i.test(img)
      ? `<video src="${esc(img)}" autoplay muted loop playsinline></video>`
      : `<img loading="lazy" src="${esc(img)}" alt="">`;
  const tool = (svg,label) => `<span class="mtx-tool">${svg}<small>${label}</small></span>`;
  return { title:'美图秀秀', hideBar:true, noHomeBtn:true, body:`<div class="mtx-app">
    ${typeof iosStatus === 'function' ? iosStatus() : ''}
    <div class="mtx-top">
      <button class="mtx-x" data-act="app-back" aria-label="关闭">×</button>
      <span class="mtx-top-mid" aria-hidden="true">
        <svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="8" stroke-dasharray="1.6 2.2"/><circle cx="14" cy="14" r="3.6"/><path d="M5 23 23 5"/></svg>
        <svg viewBox="0 0 28 28"><path d="M23 14a9 9 0 0 1-15.4 6.2M5 14a9 9 0 0 1 15.4-6.2"/><path d="M20.8 3.8v4.4h-4.4M7.2 24.2v-4.4h4.4"/></svg>
        <b>3:4</b></span>
      <span class="mtx-dots" aria-hidden="true">${dotsIcon}</span>
    </div>
    <div class="mtx-view">${media}<span class="mtx-expand" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M10 5H5v5M18 23h5v-5"/></svg></span></div>
    <div class="mtx-bottom">
      <div class="mtx-modes"><span>苹果模式</span><span>经典</span><b>生图</b><span>胶片机</span><span>全部</span></div>
      <div class="mtx-tools">
        ${tool('<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="10"/><circle cx="10" cy="12" r="1.2" class="fill"/><circle cx="18" cy="12" r="1.2" class="fill"/><path d="M9.5 17.5c1.4 2 7.6 2 9 0-1.2 2.8-7.8 2.8-9 0Z"/></svg>','萌拍')}
        ${tool('<svg viewBox="0 0 28 28"><path d="m17.5 4.5 6 6L13 21l-6.5 1.5L8 16 17.5 4.5ZM15 8l5 5M5 5l.8 2L8 8l-2.2.8L5 11l-.8-2.2L2 8l2.2-1L5 5ZM23 18l.7 1.8L25.5 20.5l-1.8.7L23 23l-.7-1.8-1.8-.7 1.8-.7L23 18Z"/></svg>','风格妆')}
        <span class="mtx-shutter" aria-hidden="true"></span>
        ${tool('<svg viewBox="0 0 28 28"><path d="M7 22c-2-6 .5-15 7-16 5-.8 9 3 9 9v7M7 22h16M10 13c1-2 7-2 8 0v4c0 2-8 2-8 0v-4ZM22 4l.7 1.8 1.8.7-1.8.7L22 9l-.7-1.8-1.8-.7 1.8-.7L22 4Z"/></svg>','美颜')}
        ${tool('<svg viewBox="0 0 28 28"><circle cx="11" cy="10" r="6"/><circle cx="18" cy="17" r="6"/><circle cx="9" cy="19" r="5"/></svg>','滤镜调色')}
      </div>
      <div class="mtx-submodes"><span>Live实况</span><span>视频</span><b>拍摄</b><span>相册</span></div>
    </div></div>` };
}
const videoList = list => list.length
  ? byTime(list).map(v => `<div class="post">${v.cover ? `<img loading="lazy" class="media" src="${esc(v.cover)}" alt="">` : `<div style="height:190px;background:linear-gradient(140deg,#333,#777);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:44px;color:#fff">▶</div>`}
      <b>${esc(v.title)}</b><div class="row" style="margin-top:6px">${avatarHTML({name:v.author||'UP主',avatar:v.avatar,color:'#fb7299'},'round')}<span class="sub">${esc(v.author || '')}${v.views ? ' · ' + esc(v.views) : ''} · ${fmtDate(v.time)}</span></div></div>`).join('')
  : empty('还没有视频');

/* ---------------- 电话 / 信息（照 Daniel 2026-12-23 四张模板截图） ---------------- */
const iosStatus = () => `<div class="ios-status"><span>${fmtClock()}</span>${statusIcons()}</div>`;
const iosPersonSVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="17" r="8"/><path d="M7 43c2.4-9 9-13.5 17-13.5S38.6 34 41 43Z"/></svg>';
const iosAvatar = (p, initials=false) => p?.avatar
  ? `<span class="ios-avatar"><img loading="lazy" src="${esc(p.avatar)}" alt=""></span>`
  : `<span class="ios-avatar ios-avatar-grad">${initials ? esc((p?.name || '?').length <= 2 ? (p?.name || '?') : (p?.name || '?').slice(0,1)) : iosPersonSVG}</span>`;
function iosTime(t) {
  if (!t) return '';
  const d = new Date(t), now = new Date();
  if (isNaN(d)) return String(t);
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return d.toLocaleTimeString('zh-CN', { hour:'numeric', minute:'2-digit', hour12:true });
  if (diff === 1) return '昨天';
  if (diff > 1 && diff < 7) return '星期' + '日一二三四五六'[d.getDay()];
  return `${d.getMonth()+1}月${d.getDate()}日`;
}
const iosFilterIcon = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 8h20M6.5 14h15M9.5 20h9"/></svg>';
const iosSearchIcon = '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="m17.2 17.2 6 6"/></svg>';
const iosPhoneIcon = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M7.2 4.5c.8-.8 2-.8 2.8 0l2 2.2c.7.8.7 2 0 2.8L10.6 11c1.2 2.6 3.8 5.2 6.4 6.4l1.5-1.4c.8-.7 2-.7 2.8 0l2.2 2c.8.8.8 2 0 2.8l-1.5 1.5c-.8.8-2 1.1-3.1.8C12.7 21.4 6.6 15.3 4.9 9.1c-.3-1.1 0-2.3.8-3.1l1.5-1.5Z"/></svg>';
function phoneTabbar(on) {
  const icons = {
    recents:'<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11"/><path d="M14 8v6.5l4.5 2.5" class="ios-tab-cut"/></svg>',
    contacts:'<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11"/><circle cx="14" cy="11" r="3.6" class="ios-tab-cut"/><path d="M6.8 22.4c1.5-3.7 4.1-5.5 7.2-5.5s5.7 1.8 7.2 5.5" class="ios-tab-cut"/></svg>',
    keypad:'<svg viewBox="0 0 28 28">' + [7,14,21].map(y=>[7,14,21].map(x=>`<circle cx="${x}" cy="${y}" r="2.7"/>`).join('')).join('') + '</svg>'};
  return `<div class="ios-phone-dock"><nav class="ios-phone-tabs">${[['recents','通话'],['contacts','通讯录'],['keypad','拨号键盘']].map(([id,label]) =>
    `<button data-act="tab" data-tab="${id}" class="${id===on?'on':''}">${icons[id]}<span>${label}</span></button>`).join('')}</nav>
    <span class="ios-round-btn ios-search-btn" aria-hidden="true">${iosSearchIcon}</span></div>`;
}
function renderPhoneApp(tab='keypad') {
  if (!['recents','contacts','keypad'].includes(tab)) tab = 'keypad';
  let body = '';
  if (tab === 'keypad') {
    const keys = [['1',''],['2','ABC'],['3','DEF'],['4','GHI'],['5','JKL'],['6','MNO'],['7','PQRS'],['8','TUV'],['9','WXYZ'],['*',''],['0','+'],['#','']];
    const dial = typeof ui !== 'undefined' ? (ui.dial || '') : '';
    body = `<div class="ios-keypad-wrap"><div class="ios-dial-number">${esc(dial)}</div><div class="ios-keypad">
      ${keys.map(([k,sub]) => `<button data-act="dial" data-k="${k}"><b>${k}</b>${sub?`<small>${sub}</small>`:''}</button>`).join('')}
      <span></span><button class="ios-call-btn" data-act="dial-call" aria-label="拨打">${iosPhoneIcon}</button>
      ${dial ? '<button class="ios-dial-del" data-act="dial-del" aria-label="删除一位">⌫</button>' : '<span></span>'}
    </div></div>`;
  } else if (tab === 'contacts') {
    const book = state.contacts || { profile:{name:'',avatar:''}, people:[] };
    const letterOf = p => /^[A-Za-z]$/.test((p.letter || '').trim()) ? p.letter.trim().toUpperCase()
      : /^[A-Za-z]/.test((p.name || '').trim()) ? p.name.trim()[0].toUpperCase() : '#';
    const people = [...(book.people || [])].sort((a,b) => letterOf(a).localeCompare(letterOf(b)) || String(a.name).localeCompare(String(b.name),'zh'));
    let last = '';
    body = `<div class="ios-contacts">
      <div class="ios-topbar"><button class="ios-round-btn" data-act="app-back" aria-label="返回电话主页">‹</button><b>联系人</b><span class="ios-round-btn" aria-hidden="true">＋</span></div>
      <div class="ios-my-card">${book.profile?.avatar ? `<img loading="lazy" src="${esc(book.profile.avatar)}" alt="">` : iosAvatar(book.profile,true)}
        <span><b>${esc(book.profile?.name || '')}</b><small>我的名片</small></span></div>
      ${people.map(p => { const l = letterOf(p), head = l !== last ? `<div class="ios-letter">${l}</div>` : ''; last = l;
        return head + `<button class="ios-contact-row" data-act="call-contact" data-id="${esc(p.id)}">${iosAvatar(p,true)}<span>${esc(p.name || p.number || '')}</span></button>`; }).join('') || empty('还没有联系人，去编辑器添加')}
      <div class="ios-index">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('').join('<br>')}</div></div>`;
  } else {
    body = `<div class="ios-recents">
      <div class="ios-topbar"><span class="ios-edit-pill">编辑</span><b>通话</b><span class="ios-round-btn ios-filter-btn" aria-hidden="true">${iosFilterIcon}</span></div>
      ${byTime((state.calls || []).map((c, ci) => ({ ...c, _ci:ci }))).map(c => { const ci = c._ci; const missed = c.kind === '未接', arrow = c.kind === '呼出' ? '↗' : '↙';
        return `<div class="ios-call-row">${iosAvatar(c)}<span class="grow">
          <b class="${missed?'missed':''}">${esc(c.name || c.number || '')}</b>
          <small>${arrow} ${esc(c.location || c.kind || '')}</small></span>
          <span class="ios-row-time">${iosTime(c.time)}</span>
          <button class="ios-call-circle" data-act="call-record" data-i="${ci}" aria-label="回拨">${iosPhoneIcon}</button></div>`; }).join('') || empty('没有通话记录')}
    </div>`;
  }
  return { title:'电话', hideBar:true, noHomeBtn:true,
    body:`<div class="ios-app">${iosStatus()}${body}</div>`, footer:phoneTabbar(tab) };
}
function smsKeyOf(m) { return smsConversationKey(m); }
function smsLinkify(text) {
  return esc(text).replace(/(https?:\/\/[^\s<]+|\b\d{5,}\b)/g, '<span class="ios-sms-link">$1</span>').replace(/\n/g, '<br>');
}
function smsDetailTime(t) {
  if (!t) return '';
  const d = new Date(t), now = new Date();
  if (isNaN(d)) return String(t);
  const hm = d.toLocaleTimeString('zh-CN', { hour:'numeric', minute:'2-digit', hour12:true });
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return '今天 ' + hm;
  if (diff === 1) return '昨天 ' + hm;
  return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 ${hm}`;
}
function renderSmsApp() {
  const all = state.sms || [];
  const key = typeof ui !== 'undefined' ? ui.smsKey : null;
  if (key) {
    const msgs = all.map((m, idx) => ({ m, idx })).filter(x => smsKeyOf(x.m) === key)
      .sort((a,b) => compareSmsChronological(a.m, b.m) || (b.idx - a.idx)).map(x => x.m);
    const head = msgs[msgs.length-1] || (state.smsConversations || []).find(m => smsKeyOf(m) === key) || { name:key };
    const unread = all.filter(m => m.unread).length;
    let lastT = 0;
    const bubbles = msgs.map(m => {
      const t = m.time ? new Date(m.time).getTime() : 0;
      const sep = (t && (!lastT || t - lastT > 3600e3)) ? `<div class="ios-sms-time">${smsDetailTime(m.time)}</div>` : '';
      if (t) lastT = t;
      return sep + `<div class="ios-sms-bubble ${m.mine ? 'mine' : ''}">${smsLinkify(m.text || '')}</div>`;
    }).join('');
    return { title:'信息', hideBar:true, noHomeBtn:true, body:`<div class="ios-app ios-sms-detail">${iosStatus()}
      <div class="ios-sms-detail-head">
        <button class="ios-sms-back" data-act="sms-back" aria-label="返回信息列表"><span class="ios-sms-back-chev">‹</span>${unread?`<span class="ios-sms-back-badge">${unread>99?'99+':unread}</span>`:''}</button>
        <span class="ios-sms-detail-person">${iosAvatar(smsDisplay(head))}<span class="ios-sms-detail-name">${esc(smsDisplay(head).name)} <span class="ios-chevron">›</span></span></span>
        <span class="ios-sms-detail-spacer"></span>
      </div>
      <div class="ios-sms-thread">${bubbles || empty('没有信息')}</div></div>`,
      footer:`<div class="ios-sms-compose"><span class="ios-sms-plus" aria-hidden="true">＋</span>
        <span class="ios-sms-input" aria-hidden="true"><span>信息 · 短信</span><span class="ios-mic" aria-hidden="true"><svg viewBox="0 0 28 28"><rect x="11" y="3" width="6" height="13" rx="3"/><path d="M6.5 13.5a7.5 7.5 0 0 0 15 0M14 21v4"/></svg></span></span></div>` };
  }
  // 列表按人分组：同名/同号码合成一个会话，显示最新一条
  const groups = new Map();
  for (const m of all) {
    const k = smsKeyOf(m), g = groups.get(k);
    if (!g || compareSmsChronological(m, g) > 0) groups.set(k, { ...m, _key:k, unread: (g?.unread || m.unread) });
    else if (m.unread) g.unread = true;
  }
  for (const meta of state.smsConversations || []) {
    const k = smsKeyOf(meta);
    if (k && !groups.has(k)) groups.set(k, { ...meta, text:'', _key:k });
  }
  const list = byTime([...groups.values()]), unread = all.filter(m => m.unread).length;
  return { title:'信息', hideBar:true, noHomeBtn:true, body:`<div class="ios-app ios-sms">${iosStatus()}
    <div class="ios-topbar"><span class="ios-edit-pill">编辑</span><span></span>
      <span class="ios-round-btn ios-filter-btn" aria-hidden="true">${iosFilterIcon}${unread?`<i class="ios-filter-badge">${unread>99?'99+':unread}</i>`:''}</span></div>
    <h1 class="ios-big-title">信息</h1>
    <div class="ios-sms-list">${list.map(m => `<button class="ios-sms-row" data-act="sms-open" data-key="${esc(m._key)}">
      <span class="ios-unread-dot ${m.unread?'on':''}"></span>${iosAvatar(smsDisplay(m))}
      <span class="grow"><span class="ios-sms-head"><b>${esc(smsDisplay(m).name)}</b>
      <span class="ios-row-time">${iosTime(m.time)} <span class="ios-chevron">›</span></span></span>
      <span class="ios-sms-preview">${esc(m.text || '')}</span></span></button>`).join('') || empty('没有信息')}</div></div>`,
    footer:`<div class="ios-sms-dock"><span class="ios-sms-search">${iosSearchIcon}<span>搜索</span><span class="ios-mic" aria-hidden="true"><svg viewBox="0 0 28 28"><rect x="11" y="3" width="6" height="13" rx="3"/><path d="M6.5 13.5a7.5 7.5 0 0 0 15 0M14 21v4"/></svg></span></span>
      <span class="ios-round-btn ios-compose-btn" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M6 22h16M18.5 4.5l5 5L11 22H6v-5L18.5 4.5Z"/></svg></span></div>` };
}

/* ---------------- YouTube（照 Daniel 2026-12-23 首页 / 我页截图，无广告） ---------------- */
const ytStatus = () => `<div class="yt-status"><span>${fmtClock()}</span>${statusIcons()}</div>`;
const ytIcon = {
  bell:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 3a7 7 0 0 0-7 7v4.2L4.8 19a1.5 1.5 0 0 0 1.3 2.3h15.8A1.5 1.5 0 0 0 23.2 19L21 14.2V10a7 7 0 0 0-7-7Zm-3.2 20a3.4 3.4 0 0 0 6.4 0"/></svg>',
  search:'<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path d="m17.5 17.5 6 6"/></svg>',
  gear:'<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="3.2"/><path d="M14 3.5v3M14 21.5v3M3.5 14h3M21.5 14h3M6.6 6.6l2.1 2.1M19.3 19.3l2.1 2.1M21.4 6.6l-2.1 2.1M8.7 19.3l-2.1 2.1"/></svg>',
  home:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="m4 13 10-9 10 9v10a1.5 1.5 0 0 1-1.5 1.5h-5v-7h-7v7h-5A1.5 1.5 0 0 1 4 23V13Z"/></svg>',
  shorts:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M9 3.5c4.8-.4 10.2 3 11.4 7.1.8 2.8-.7 5.2-3.2 6.5l-4.1 2.2c-2.2 1.2-4.7.2-5.6-2.1-.7-1.9.2-4 1.9-5l4-2.3-4.9-.2c-1.9-.1-3.2-1.7-3-3.6.2-1.5 1.6-2.5 3.5-2.6Zm1.2 14.8 6.7-3.7-6.1-3.4-.6 7.1Z"/></svg>',
  plus:'<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="10.5"/><path d="M14 8.5v11M8.5 14h11"/></svg>',
  clock:'<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="10"/><path d="M14 8v6.5l4.5 2.5"/></svg>',
  thumb:'<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M8 24H4.5A1.5 1.5 0 0 1 3 22.5v-10A1.5 1.5 0 0 1 4.5 11H8m0 13 1.2-8.2c.2-1.4 1.2-2.5 2.6-3L15 9V5.2c0-1.7 2-2.6 3.2-1.4 1.1 1.1 1.5 2.7 1.1 4.3L18.7 11h4.8a2.2 2.2 0 0 1 2.1 2.7l-1.7 7.6A2.6 2.6 0 0 1 21.4 23H8"/></svg>',
};
const ytProfile = () => state.video?.youtubeProfile || { name:'', handle:'', avatar:'', color:'#f2a7bb' };
const ytVideos = () => byTime(state.video?.youtube || []);
const ytCover = (v, cls='') => `<span class="yt-cover ${cls}">${v.cover
  ? `<img loading="lazy" src="${esc(v.cover)}" alt="" draggable="false">`
  : `<span class="yt-cover-empty" aria-hidden="true"><i></i></span>`}
  ${v.duration ? `<span class="yt-duration">${esc(v.duration)}</span>` : ''}</span>`;
const ytMeta = v => [v.author, v.views, v.time ? fmtDate(v.time) : ''].filter(Boolean).map(esc).join(' · ');
function ytTabbar(on) {
  const pr = ytProfile();
  return `<nav class="yt-tabbar" aria-label="YouTube">
    <button data-act="tab" data-tab="home" class="${on==='home'?'on':''}" aria-label="首页">${ytIcon.home}</button>
    <span class="yt-tab-decor" aria-hidden="true">${ytIcon.shorts}</span>
    <span class="yt-tab-decor" aria-hidden="true">${ytIcon.plus}</span>
    <button data-act="tab" data-tab="me" class="yt-me-tab ${on==='me'?'on':''}" aria-label="我">${avatarHTML({name:pr.name||'我',avatar:pr.avatar,color:pr.color||'#f2a7bb'},'round')}</button>
  </nav>`;
}
function renderYouTube(tab='home') {
  const videos = ytVideos(), pr = ytProfile();
  if (tab === 'me') {
    const history = videos.filter(v => v.history !== false);
    const liked = videos.filter(v => v.liked);
    return { title:'YouTube', hideBar:true, noHomeBtn:true,
      body:`<div class="yt-app yt-me">${ytStatus()}
        <div class="yt-me-top"><span class="yt-account">账号 <i aria-hidden="true">⌄</i></span>
          <span class="yt-top-icons" aria-hidden="true">${ytIcon.bell}${ytIcon.search}${ytIcon.gear}</span></div>
        <div class="yt-profile">${avatarHTML({name:pr.name||'我',avatar:pr.avatar,color:pr.color||'#f2a7bb'},'round')}
          <span class="grow"><b>${esc(pr.name || '未设置名字')}</b>${pr.handle ? `<small>${esc(pr.handle)}</small>` : ''}</span></div>
        <div class="yt-profile-btns" aria-hidden="true"><span class="dark">创建频道</span><span>订阅 Premium</span></div>
        <h2 class="yt-sec">历史记录 <span aria-hidden="true">›</span></h2>
        ${history.length ? `<div class="yt-history">${history.map(v => `<article class="yt-history-card">
          ${ytCover(v,'small')}<div class="yt-history-meta"><b>${esc(v.title || '未命名视频')}</b>
          <span class="yt-dots" aria-hidden="true">${dotsIcon}</span></div>
          ${v.author ? `<p>${esc(v.author)}</p>` : ''}</article>`).join('')}</div>`
          : '<p class="yt-empty">还没有历史记录</p>'}
        <h2 class="yt-sec yt-library-title">媒体库</h2>
        <div class="yt-library">
          <div class="yt-library-row"><span class="yt-library-art">${ytIcon.clock}</span>
            <span class="grow"><b>稍后观看</b><small>私享</small></span><span class="yt-dots" aria-hidden="true">${dotsIcon}</span></div>
          <div class="yt-library-row"><span class="yt-library-art">${ytIcon.thumb}</span>
            <span class="grow"><b>赞过的视频</b><small>${liked.length ? liked.length + ' 个视频 · ' : ''}私享</small></span><span class="yt-dots" aria-hidden="true">${dotsIcon}</span></div>
        </div>
      </div>`, footer:ytTabbar('me') };
  }
  return { title:'YouTube', hideBar:true, noHomeBtn:true,
    body:`<div class="yt-app yt-home">${ytStatus()}
      <div class="yt-home-top"><span class="yt-logo" aria-label="YouTube"><i aria-hidden="true"></i><b>YouTube</b></span>
        <span class="yt-top-icons" aria-hidden="true">${ytIcon.bell}${ytIcon.search}</span></div>
      <div class="yt-chips" aria-hidden="true"><b>首页</b><span>订阅</span><span>音乐</span><span>直播</span><span>播客</span><span>更多</span></div>
      <div class="yt-feed">${videos.length ? videos.map(v => `<article class="yt-video">
        ${ytCover(v)}
        <div class="yt-video-meta">${avatarHTML({name:v.author||'频道',avatar:v.avatar,color:'#e5e5e5'},'round')}
          <span class="grow"><b>${esc(v.title || '未命名视频')}</b>${ytMeta(v) ? `<small>${ytMeta(v)}</small>` : ''}</span>
          <span class="yt-dots" aria-hidden="true">${dotsIcon}</span></div>
      </article>`).join('') : '<p class="yt-empty">还没有视频，去编辑器添加吧</p>'}</div>
    </div>`, footer:ytTabbar('home') };
}

/* ---------------- KakaoTalk（照 Daniel 2026-12-24 截图：친구/소식、채팅列表、聊天室） ---------------- */
function renderKakaoTalk(tab = 'friends') {
  const k = state.kakao ??= { profile:{name:'江语晨',avatar:''}, friends:[], news:[], chats:[] };
  k.friends ??= []; k.news ??= []; k.chats ??= [];
  const av = (name, avatar, cls='') => avatar
    ? `<span class="kk-av ${cls}"><img loading="lazy" src="${esc(avatar)}" alt=""></span>`
    : `<span class="kk-av ${cls} kk-av-fallback">${esc((name || '?').slice(0, 1))}</span>`;
  const nav = on => `<nav class="kk-nav">
    <button data-act="tab" data-tab="friends" class="${on==='friends'||on==='news'?'on':''}" aria-label="친구"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></button>
    <button data-act="tab" data-tab="chats" class="${on==='chats'?'on':''}" aria-label="채팅"><svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.9 2 11.7c0 3 1.8 5.7 4.6 7.2L6 22l3.4-1.9c.8.2 1.7.3 2.6.3 5.5 0 10-3.9 10-8.7S17.5 3 12 3Z"/></svg></button>
    <span class="kk-nav-decor" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="12" r="6"/><circle cx="16" cy="12" r="6"/></svg></span>
    <span class="kk-nav-decor" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 12H6.2L5 8Zm4 0a3 3 0 0 1 6 0"/></svg></span>
    <span class="kk-nav-decor" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg></span></nav>`;
  if (tab === 'room') {
    const chat = k.chats.find(c => c.id === ui.kakaoChatId) || k.chats[0];
    if (!chat) return { title:'', hideBar:true, body:`<div class="kk-app">${iosStatus()}<p class="kk-empty">还没有聊天，去编辑器添加。</p></div>`, footer:nav('chats') };
    const bubbles = (chat.messages || []).map(m => m.who === 'owner'
      ? `<div class="kk-row mine"><span class="kk-time">${esc(m.time || '')}</span><span class="kk-bubble mine">${esc(m.text || '')}</span></div>
         ${m.image ? `<div class="kk-row mine"><img loading="lazy" class="kk-img" src="${esc(m.image)}" alt=""></div>` : ''}`
      : `<div class="kk-row them">${av(m.senderName || chat.name, m.avatar || chat.avatar, 'small')}
           <span class="kk-them-main"><small>${esc(m.senderName || chat.name)}</small>
           <span class="kk-them-line"><span class="kk-bubble them">${esc(m.text || '')}</span><span class="kk-time">${esc(m.time || '')}</span></span>
           ${m.image ? `<img loading="lazy" class="kk-img" src="${esc(m.image)}" alt="">` : ''}</span></div>`).join('');
    return { title:'', hideBar:true, noHomeBtn:true, footer:`<div class="kk-compose" aria-hidden="true">
        <span class="kk-plus">＋</span><span class="kk-input">메시지 입력</span><span>☺</span><span>#</span><span class="kk-send">➤</span></div>`,
      body:`<div class="kk-app kk-room">${iosStatus()}
        <div class="kk-room-head"><button data-act="kakao-back" aria-label="返回">←</button>
          <b>${esc(chat.name)}${chat.memberCount ? ` <span>${esc(chat.memberCount)}</span>` : ''}</b>
          <span class="kk-head-icons" aria-hidden="true">⌕ ☰</span></div>
        <div class="kk-thread">${bubbles || '<p class="kk-empty">还没有消息，去编辑器排对话。</p>'}</div></div>` };
  }
  if (tab === 'chats') {
    const rows = [...k.chats].sort((a, b) => (b.pinned - a.pinned)).map(c => {
      const last = (c.messages || [])[c.messages.length - 1];
      return `<button class="kk-chat-row" data-act="kakao-open" data-id="${esc(c.id)}">${av(c.name, c.avatar, 'squircle')}
        <span class="grow"><b>${esc(c.name)}${c.memberCount ? ` <span class="kk-count">${esc(c.memberCount)}</span>` : ''}${c.pinned ? ' <span class="kk-pin">📌</span>' : ''}</b>
        <small>${esc(last?.text || (last?.image ? '사진을 보냈습니다.' : ''))}</small></span>
        <span class="kk-chat-side"><small>${esc(c.time ? fmtDate(c.time) || c.time : '')}</small>
        ${c.unread ? `<i class="kk-unread">${esc(c.unread)}</i>` : ''}</span></button>`;
    }).join('');
    return { title:'', hideBar:true, body:`<div class="kk-app">${iosStatus()}
      <div class="kk-head"><h1>채팅</h1><span class="kk-head-icons" aria-hidden="true">⌕ 💬⁺ ⚙</span></div>
      <div class="kk-chat-list">${rows || '<p class="kk-empty">还没有聊天，去编辑器添加。</p>'}</div></div>`, footer:nav('chats') };
  }
  const pills = `<div class="kk-pills">
    <button data-act="tab" data-tab="friends" class="${tab!=='news'?'on':''}">친구</button>
    <button data-act="tab" data-tab="news" class="${tab==='news'?'on':''}">소식</button></div>`;
  const head = `${iosStatus()}<div class="kk-head kk-profile-head">${av(k.profile.name, k.profile.avatar, 'small')}
    <h1>${esc(k.profile.name || '')}</h1><span class="kk-head-icons" aria-hidden="true">⌕ 👤⁺ 🎁 ⚙</span></div>${pills}
    <div class="kk-banner"><span><b>${esc(k.bannerTitle || '')}</b><small>${esc(k.bannerSub || '')}</small></span><span aria-hidden="true">🎁 📅</span></div>`;
  if (tab === 'news') {
    const posts = byTime(k.news).map(n => `<article class="kk-news">
      <div class="kk-news-head">${av(n.name, n.avatar, 'small')}<b>${esc(n.name)}</b><small>${esc(n.time ? fmtDate(n.time) : '')}</small></div>
      ${n.text ? `<p>${esc(n.text)}</p>` : ''}${n.image ? `<img loading="lazy" class="kk-news-img" src="${esc(n.image)}" alt="">` : ''}
      <div class="kk-news-acts"><span>♡ ${esc(n.likes || '')}</span><span>💬 ${esc(n.comments || '')}</span></div></article>`).join('');
    return { title:'', hideBar:true, body:`<div class="kk-app">${head}<div class="kk-news-list">${posts || '<p class="kk-empty">还没有소식，去编辑器添加。</p>'}</div></div>`, footer:nav('news') };
  }
  const updated = k.friends.filter(f => f.updated);
  const birthdays = k.friends.filter(f => f.birthday);
  return { title:'', hideBar:true, body:`<div class="kk-app">${head}
    ${updated.length ? `<div class="kk-sec">업데이트한 친구 ${updated.length}</div>
      <div class="kk-updated">${updated.map(f => `<span>${av(f.name, f.avatar, 'squircle')}<small>${esc(f.name)}</small></span>`).join('')}</div>` : ''}
    ${birthdays.length ? `<div class="kk-sec">생일인 친구 ${birthdays.length}</div>
      ${birthdays.map(f => `<div class="kk-friend-row">${av(f.name, f.avatar, 'squircle')}
        <span class="grow"><b>${esc(f.name)} 🎂</b><small>오늘</small></span><span class="kk-gift">선물하기</span></div>`).join('')}` : ''}
    <div class="kk-sec kk-friend-count"><span>친구 ${k.friends.length}</span><small>가나다순 · 업데이트순</small></div>
    ${k.friends.map(f => `<div class="kk-friend-row">${av(f.name, f.avatar, 'squircle')}
      <span class="grow"><b>${esc(f.name)}</b>${f.status ? `<small>${esc(f.status)}</small>` : ''}</span></div>`).join('')
      || '<p class="kk-empty">还没有好友，去编辑器添加。</p>'}
    </div>`, footer:nav('friends') };
}

/* ---------------- Weverse（照 Daniel 2026-12-24 截图：Home 社区/横幅/DM、艺人社区页） ---------------- */
function renderWeverse(tab = 'home') {
  const w = state.weverse ??= { profile:{name:'江语晨',avatar:''}, communities:[], banner:{}, dmCards:[], live:[], artistPage:{artists:[],posts:[]} };
  w.communities ??= []; w.dmCards ??= []; w.live ??= [];
  const ap = w.artistPage ??= { artists:[], posts:[] }; ap.artists ??= []; ap.posts ??= [];
  const nav = on => `<nav class="wv-nav">
    <button data-act="tab" data-tab="home" class="${on==='home'?'on':''}"><span class="wv-nav-ic">w</span><small>Home</small></button>
    <span class="wv-nav-decor" aria-hidden="true"><span class="wv-nav-ic">🛍</span><small>Shop</small></span>
    <span class="wv-nav-decor" aria-hidden="true"><span class="wv-nav-ic">➤</span><small>DM</small></span>
    <span class="wv-nav-decor" aria-hidden="true"><span class="wv-nav-ic">•••</span><small>More</small></span></nav>`;
  if (tab === 'community') {
    const community = w.communities.find(c => c.id === ui.wvCommunity);
    const name = ap.community || community?.name || 'Community';
    const color = ap.color || community?.color || '#7b3ff2';
    return { title:'', hideBar:true, body:`<div class="wv-app">
      <div class="wv-community-head" style="background:${esc(color)}">${iosStatus(true)}
        <div class="wv-community-top"><button data-act="wv-back" aria-label="返回">‹</button><b>${esc(name)}</b>
          <span class="wv-community-acts" aria-hidden="true">${community?.icon ? `<img loading="lazy" src="${esc(community.icon)}" alt="">` : ''} ⌕ ⋮</span></div>
        <div class="wv-community-tabs"><span>Feed</span><b>Artist</b><span>Media</span><span>LIVE</span></div></div>
      ${ap.artists.length ? `<div class="wv-artists">${ap.artists.map(a => `<span class="wv-artist">
        ${a.cover ? `<img loading="lazy" class="wv-artist-cover" src="${esc(a.cover)}" alt="">` : '<span class="wv-artist-cover wv-cover-fallback">♪</span>'}
        ${a.avatar ? `<img loading="lazy" class="wv-artist-av" src="${esc(a.avatar)}" alt="">` : `<span class="wv-artist-av wv-av-fallback">${esc((a.name||'?').slice(0,1))}</span>`}
        <small>${esc(a.name)}</small></span>`).join('')}</div>` : ''}
      <div class="wv-fanletter"><span class="wv-letter-ic">✉</span><span class="grow"><b>ファンレター</b><small>To ${esc(name)}</small></span><span>›</span></div>
      <div class="wv-posts">${byTime(ap.posts).map(p => `<article class="wv-post">
        <div class="wv-post-side">${p.avatar ? `<img loading="lazy" src="${esc(p.avatar)}" alt="">` : `<span class="wv-av-fallback">${esc((p.name||'?').slice(0,1))}</span>`}
          ${p.dateLabel ? `<b>${esc(p.dateLabel.split(' ')[0])}</b><small>${esc(p.dateLabel.split(' ').slice(1).join(' '))}</small>` : ''}</div>
        <div class="wv-post-main"><div class="wv-post-bubble"><b>${esc(p.name)} <span class="wv-verified">✔</span></b>
          <p>${esc(p.text || '')}</p>${p.image ? `<img loading="lazy" class="wv-post-img" src="${esc(p.image)}" alt="">` : ''}
          <small>${esc(p.time || '')}</small></div>
          <div class="wv-post-acts"><span>☆ ${esc(p.likes || '')}</span><span>💬 ${esc(p.comments || '')}</span></div></div>
        </article>`).join('') || '<p class="wv-empty">还没有艺人帖子，去编辑器添加。</p>'}</div>
      </div>`, footer:nav('home') };
  }
  const b = w.banner || {};
  return { title:'', hideBar:true, body:`<div class="wv-app">${iosStatus()}
    <div class="wv-head"><span></span><b class="wv-logo">weverse</b><span aria-hidden="true">🔔</span></div>
    <div class="wv-communities"><span class="wv-community-add" aria-hidden="true">＋</span>
      ${w.communities.map(c => `<button class="wv-community" data-act="wv-community" data-id="${esc(c.id)}">
        ${c.icon ? `<img loading="lazy" src="${esc(c.icon)}" alt="">` : `<span style="background:${esc(c.color || '#111')}">${esc((c.name || '?').slice(0, 4))}</span>`}
        <small>${esc(c.name)}</small></button>`).join('')}
      ${w.communities.length ? '' : '<p class="wv-empty">还没有社区，去编辑器添加。</p>'}</div>
    <div class="wv-banner" style="${b.image ? `background-image:linear-gradient(90deg,rgba(0,0,0,.18),transparent),url(${esc(b.image)})` : `background:${esc(b.color || '#12c2b2')}`}">
      ${b.tag ? `<span class="wv-banner-tag">${esc(b.tag)}</span>` : ''}
      <b>${esc(b.title || '')}</b><small>${esc(b.sub || '')}</small></div>
    ${w.dmCards.length ? `<div class="wv-sec"><b>${esc(w.dmTitle || 'Now on Weverse DM')}</b></div>
      <div class="wv-dm-row">${w.dmCards.map(c => `<article class="wv-dm-card">
        ${c.image ? `<img loading="lazy" src="${esc(c.image)}" alt="">` : '<span class="wv-dm-img wv-cover-fallback">➤</span>'}
        <b>${esc(c.title)}</b><small>${esc(c.sub || '')}</small></article>`).join('')}</div>` : ''}
    ${w.live.length ? `<div class="wv-sec"><b>● ${esc(w.liveTitle || 'On LIVE')}</b></div>
      <div class="wv-live-row">${w.live.map(l => `<article class="wv-live-card">
        ${l.image ? `<img loading="lazy" src="${esc(l.image)}" alt="">` : '<span class="wv-live-img wv-cover-fallback">▶</span>'}
        <span class="wv-live-badge">LIVE</span><b>${esc(l.title)}</b><small>${esc(l.artist || '')}</small></article>`).join('')}</div>` : ''}
    </div>`, footer:nav('home') };
}

/* ---------------- X（照 Daniel 2026-12-24 截图：为你推荐/正在关注时间线） ---------------- */
function renderX(tab = 'foryou') {
  const x = state.x ??= { profile:{name:'江语晨',handle:'',avatar:''}, posts:[] };
  x.posts ??= [];
  const posts = byTime(x.posts.filter(p => !p.feed || p.feed === 'both' || p.feed === tab));
  const navIcon = {
    home:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 2.8 10.4a1 1 0 0 0-.3.8V21a1 1 0 0 0 1 1h5.2a1 1 0 0 0 1-1v-6.2h4.6V21a1 1 0 0 0 1 1h5.2a1 1 0 0 0 1-1V11.2a1 1 0 0 0-.3-.8L12 2.6Z" fill="currentColor"/></svg>',
    search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="m16 16 5.2 5.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
    grok:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M20.5 12a8.5 8.5 0 1 1-2.6-6"/><path d="M21 3.5 12.5 12"/><path d="M15.5 8.5a4.5 4.5 0 1 0 1.4 3.2"/></svg>',
    bell:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v3.6c0 1.4-.5 2.8-1.4 3.9a.8.8 0 0 0 .6 1.3h13.6a.8.8 0 0 0 .6-1.3C18.5 15.4 18 14 18 12.6V9a6 6 0 0 0-6-6Zm-2.2 16.4a2.4 2.4 0 0 0 4.4 0H9.8Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    mail:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.6" y="5" width="18.8" height="14" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m3.4 7.2 8.6 6.4 8.6-6.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  };
  const nav = `<nav class="x-nav">
    <button data-act="tab" data-tab="foryou" class="on" aria-label="主页">${navIcon.home}</button>
    <span aria-hidden="true">${navIcon.search}</span><span aria-hidden="true">${navIcon.grok}</span>
    <span class="x-bell" aria-hidden="true">${navIcon.bell}${x.notifBadge ? `<i>${esc(x.notifBadge)}</i>` : ''}</span>
    <span aria-hidden="true">${navIcon.mail}</span></nav><span class="x-fab" aria-hidden="true">＋</span>`;
  return { title:'', hideBar:true, body:`<div class="x-app">${iosStatus()}
    <div class="x-head">${x.profile.avatar ? `<img loading="lazy" class="x-my-av" src="${esc(x.profile.avatar)}" alt="">` : '<span class="x-my-av x-av-fallback">?</span>'}
      <b class="x-logo">𝕏</b><span class="x-follow-ic" aria-hidden="true">👤⁺</span></div>
    <div class="x-tabs">
      <button data-act="tab" data-tab="foryou" class="${tab!=='following'?'on':''}">为你推荐</button>
      <button data-act="tab" data-tab="following" class="${tab==='following'?'on':''}">正在关注</button></div>
    <div class="x-feed">${posts.map(p => `<article class="x-post">
      ${p.avatar ? `<img loading="lazy" class="x-av" src="${esc(p.avatar)}" alt="">` : `<span class="x-av x-av-fallback">${esc((p.name||'?').slice(0,1))}</span>`}
      <div class="x-post-main">
        <div class="x-post-head"><b>${esc(p.name)}</b>${p.verified ? '<span class="x-verified">✔</span>' : ''}
          <span>@${esc((p.handle || '').replace(/^@/, ''))} · ${esc(p.timeLabel || (p.time ? fmtDate(p.time) : ''))}</span>
          <span class="x-post-logo" aria-hidden="true">𝕏</span></div>
        ${p.text ? `<p>${esc(p.text)}</p>` : ''}
        ${p.link ? `<span class="x-link">${esc(p.link)}</span>` : ''}
        ${p.image ? `<span class="x-img-wrap"><img loading="lazy" src="${esc(p.image)}" alt="">${p.isGif ? '<i>GIF</i>' : ''}</span>` : ''}
        <div class="x-acts"><span>💬 ${esc(p.replies || '')}</span><span>🔁 ${esc(p.reposts || '')}</span>
          <span>♡ ${esc(p.likes || '')}</span><span>📊 ${esc(p.views || '')}</span>
          <span aria-hidden="true">🔖</span><span aria-hidden="true">⬆</span></div>
      </div></article>`).join('') || '<p class="x-empty">还没有帖子，去编辑器添加。</p>'}</div>
    </div>`, footer:nav };
}

const RENDERERS = {
  wechat: renderWechat, bubble: renderBubble, instagram: renderInstagram, threads: renderThreads,
  weibo: renderWeibo, xhs: renderXhs, douyin: renderDouyin, qqmusic: renderQQMusic,
  applemusic: renderAppleMusic, meituan: renderMeituan, alipay: renderAlipay, settings: renderSettings,
  weather: renderWeather, map: renderMap, camera: renderCamera, photos: renderPhotos,
  notes: renderNotes, meitu: renderMeitu,
  bilibili: () => ({ title:'', hideBar:true, body:'<div class="vid-head"><b style="color:#fb7299;font-size:21px">bilibili</b><span>直播</span><b>推荐</b><span>热门</span><span style="margin-left:auto">🔍</span></div>' + videoList(state.video.bilibili),
    footer: tabbar([{id:'home',icon:'⌂',label:'首页'},{icon:'🧭',label:'动态',decor:true},{icon:'➕',label:'',decor:true},{icon:'🛍️',label:'会员购',decor:true},{icon:'👤',label:'我的',decor:true}],'home') }),
  youtube: renderYouTube,
  phone: renderPhoneApp,
  sms: renderSmsApp,
  kakaotalk: renderKakaoTalk,
  weverse: renderWeverse,
  x: renderX,
  safari: () => {
    const sf = state.safari ??= { bookmarks:[], readingList:[] };
    sf.bookmarks ??= []; sf.readingList ??= [];
    const tile = b => b.icon
      ? `<img loading="lazy" class="sf-tile" src="${esc(b.icon)}" alt="">`
      : `<span class="sf-tile sf-letter" style="background:${esc(b.color || '#c7c7cc')}">${esc(b.letter || (b.title || '?').slice(0, 1))}</span>`;
    return { title:'', hideBar:true, noHomeBtn:true,
      footer:`<div class="sf-bottom" aria-hidden="true"><span class="sf-round">‹</span>
        <span class="sf-search"><svg viewBox="0 0 24 24" class="sf-ic"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 5 5"/></svg>搜索或输入网站<svg viewBox="0 0 24 24" class="sf-ic"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span><span class="sf-round"><svg viewBox="0 0 24 24" class="ph-dots"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></span></div>`,
      body:`<div class="sf-app" ${sf.bgImage ? `style="background-image:url(${esc(sf.bgImage)})"` : ''}>${iosStatus()}
        <h2 class="sf-title">👤 个人收藏</h2>
        <div class="sf-grid">${sf.bookmarks.map(b => `<span class="sf-fav">${tile(b)}<small>${esc(b.title)}</small></span>`).join('')
          || '<p class="sf-empty">还没有收藏，去编辑器添加。</p>'}</div>
        <h2 class="sf-title">阅读列表</h2>
        <div class="sf-reading">${sf.readingList.map(r => `<article class="sf-read-card">
          ${r.icon ? `<img loading="lazy" class="sf-read-icon" src="${esc(r.icon)}" alt="">`
            : `<span class="sf-read-icon sf-letter" style="background:${esc(r.color || '#c7c7cc')}">${esc(r.letter || (r.title || '?').slice(0, 1))}</span>`}
          <span class="grow"><b>${esc(r.title)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}
          ${r.site ? `<span class="sf-site">${esc(r.site)}</span>` : ''}</span></article>`).join('')
          || '<p class="sf-empty">阅读列表是空的，去编辑器添加。</p>'}</div>
        <div class="sf-edit" aria-hidden="true">编辑</div>
      </div>` };
  },
};
