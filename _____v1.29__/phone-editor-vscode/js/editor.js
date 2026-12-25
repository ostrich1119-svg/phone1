// ===== 编辑器：所有上传/编辑入口都在这里，手机内一个都没有 =====
// 字段用 data-bind="owner.name" 这样的路径绑定到 state，输入即保存（见 state.js）。

let tab = 'phone', contentApp = 'instagram';
let edSmsConversationKey = null; // 信息对话串当前选中的会话（不进存档）
let edSmsDetailKey = null; // 信息会话详情当前选中的会话（不进存档）
const edSmsNewContact = { contactId:'', name:'', number:'', avatar:'' }; // 新增信息联系人草稿（不进存档，点添加才建会话）
// 微信聊天编辑的临时状态（不进存档）：当前展开的卡片、每张卡的草稿与提示
let wxOpenChat = null; const wxDrafts = {}, wxEdStatus = {};
// 搜歌临时状态（不进存档）：QQ音乐 / Apple Music 各一份，互不影响
const edSongTagStatus = { qq: '', apple: '' }; // 上传本地音乐同步标签的结果提示（不进存档）
const songSearch = {
  qq:    { q:'', loading:false, status:'', error:false, results:[] },
  apple: { q:'', loading:false, status:'', error:false, results:[] },
};
const get = path => path.split('.').reduce((o, k) => o?.[k], state);
function set(path, val) {
  const ks = path.split('.'), last = ks.pop();
  ks.reduce((o, k) => o[k], state)[last] = val;
}

/* ---------- 通用字段组件 ---------- */
// 标签大白话：括号里的说明拆成小字，短标签在前
const shortLabel = label => { const m = String(label).match(/^([^（(]+)[（(](.+)[）)]$/); return m ? [m[1].trim(), m[2]] : [label, '']; };
const F = (label, path, type = 'text', placeholder = '') => {
  const v = get(path) ?? '', [lb, hint] = shortLabel(label);
  const cap = `<span>${lb}${hint ? `<small class="f-hint">${hint}</small>` : ''}</span>`;
  if (type === 'textarea') return `<label class="f">${cap}<textarea data-bind="${path}">${esc(v)}</textarea></label>`;
  if (type === 'checkbox') return `<label class="f f-check"><input type="checkbox" data-bind="${path}" ${v ? 'checked' : ''}> <b>${lb}</b>${hint ? `<small class="f-hint">${hint}</small>` : ''}</label>`;
  if (type === 'datetime') return `<label class="f">${cap}<input type="datetime-local" data-bind="${path}" value="${esc(String(v).slice(0, 16))}"></label>`;
  if (type === 'date') return `<label class="f">${cap}<input type="date" data-bind="${path}" value="${esc(String(v).slice(0, 10))}"></label>`;
  return `<label class="f">${cap}<input type="${type}" data-bind="${path}" value="${esc(v)}"${placeholder ? ` placeholder="${esc(placeholder)}"` : ''}></label>`;
};
const Sel = (label, path, options) => { const [lb, hint] = shortLabel(label); return `<label class="f"><span>${lb}${hint ? `<small class="f-hint">${hint}</small>` : ''}</span>
  <select data-bind="${path}">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(get(path)) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`; };
const Img = (label, path, accept = 'image/*,.gif,.webp') => {
  const v = get(path);
  const [lb, hint] = shortLabel(label); return `<div class="f"><span>${lb}${hint ? `<small class="f-hint">${hint}</small>` : ''}</span><div class="row">
    ${v ? `<img class="thumb" src="${esc(v)}" alt="">` : ''}
    <input type="file" accept="${accept}" data-img="${path}" style="flex:1">
    ${v ? `<button class="btn ghost small" data-ed="clear-img" data-path="${path}">清除</button>` : ''}
  </div><input data-bind="${path}" value="${v && !String(v).startsWith('data:') ? esc(v) : ''}" placeholder="或粘贴图片链接"></div>`;
};
const Imgs = (label, path, accept = 'image/*,.gif,.webp') => {
  const list = get(path) || [];
  const [lb, hint] = shortLabel(label); return `<div class="f"><span>${lb}<small class="f-hint">可多选，最多9张${hint ? '；' + hint : ''}</small></span>
    <div class="row">${list.map((src, i) => `<span style="position:relative"><img class="thumb" src="${esc(src)}" alt="">
      <button class="btn danger small" data-ed="del-img" data-path="${path}" data-i="${i}" style="position:absolute;top:-6px;right:-6px;padding:0 6px">×</button></span>`).join('')}</div>
    <input type="file" accept="${accept}" multiple data-imgs="${path}"></div>`;
};
// v75 帖子/内容下拉简化：每个 App 的帖子（和歌曲、商家、视频等内容列表）都可自己取名，
// 编辑器顶部下拉选一条，下面一次只编辑选中的那一条，不再一次性展开一长列。
// 管理名字存在 edName，只在编辑器下拉里方便找，手机里不显示、不影响帖子本身内容。
const edItemSel = {}; // path -> 选中的下标（不进存档）
function edItemName(item, i, noun = '这一条', fallback = '') {
  const own = String(item?.edName || '').trim();
  if (own) return own;
  const base = String(fallback || item?.title || item?.name || item?.text || '').trim().replace(/\s+/g, ' ');
  return base ? (base.length > 18 ? base.slice(0, 18) + '…' : base) : `${noun} ${i + 1}`;
}
function edSelectedIndex(path, items) {
  const sel = Math.min(Math.max(0, edItemSel[path] ?? 0), Math.max(0, items.length - 1));
  edItemSel[path] = sel;
  return sel;
}
function edItemPicker(path, items, noun = '这一条', nameFn = null) {
  if (!items.length) return '';
  const sel = edSelectedIndex(path, items), counts = {};
  const names = items.map((it, i) => nameFn ? nameFn(it, i) : edItemName(it, i, noun));
  return `<label class="f"><span>选择要编辑的${noun}</span>
    <select data-item-select="${esc(path)}">${items.map((it, i) => {
      const nm = names[i]; counts[nm] = (counts[nm] || 0) + 1;
      const dup = names.filter(x => x === nm).length > 1;
      return `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(nm)}${dup ? `（第${counts[nm]}个）` : ''}</option>`;
    }).join('')}</select></label>`;
}
const edNameField = (path, i, noun = '这一条') =>
  F(`${noun}名字（自己起，只在编辑器下拉里方便找，手机里不显示）`, `${path}.${i}.edName`);
const edPickerHint = noun => `<p class="hint">给每条${noun}起个名字，在下拉里选一条，下面一次只改选中的那一条，不用往下滑找。</p>`;

// v83 嵌套列表下拉简化：帖子下面的评论/点赞人、朋友圈评论/点赞、微信已有消息、
// 群里单独成员等不再一次性展开一长列。顶部下拉选一条，下面一次只编辑选中的那一条；
// 每条可自己起管理名字（edName，只在编辑器下拉里方便找，手机里不显示）。
// 添加后下拉自动选中新条（add 处理器按 path 选中），删除回退上一条，↑↓ 移动时下拉跟着走。
function edSubList(path, items, noun, nameFn, renderItem, addBtn, opts = {}) {
  items.forEach(it => { if (it && typeof it === 'object') it.edName ??= ''; });
  const sel = edSelectedIndex(path, items), cur = items[sel];
  const title = opts.title === null ? '' : `<h4>${opts.title || noun}（${items.length}）</h4>`;
  const body = cur ? `<div class="item"><div class="item-head">
      <span>正在编辑：${esc(nameFn(cur, sel))}（${sel + 1}/${items.length}）</span>
      <span class="row"><button class="btn ghost small" data-ed="move" data-path="${path}" data-i="${sel}" data-d="-1">↑</button>
      <button class="btn ghost small" data-ed="move" data-path="${path}" data-i="${sel}" data-d="1">↓</button>
      <button class="btn danger small" data-ed="del" data-path="${path}" data-i="${sel}">${opts.deleteLabel || '删这条'}</button></span></div>
      ${opts.noEdName ? '' : edNameField(path, sel, noun)}
      ${renderItem(cur, sel)}
    </div>` : `<p class="hint">${opts.emptyHint || '还没有，点下面添加。'}</p>`;
  return `${title}${opts.hint ? `<p class="hint">${opts.hint}</p>` : ''}
    ${items.length ? edPickerHint(noun) : ''}
    ${edItemPicker(path, items, noun, nameFn)}
    ${body}${addBtn}`;
}
// 评论/点赞人下拉里显示的名字：管理名字优先，没起就显示评论人 + 内容开头
const edRefName = (app, noun) => (it, i) => {
  const who = it.personId ? personById(it.personId, app).name : (it.name || '');
  return edItemName(it, i, noun, who + (it.text ? (who ? '：' : '') + it.text : ''));
};

// v84 IG/Threads 帖子编辑分开三区：计数（只是数字）、点赞的人（逐个头像）、
// 评论/回复（逐条内容）各自一个独立框、各自标题说明，不再塞进同一个
// 「更多设置：计数 / 点赞 / 评论回复」折叠里混着看。kind 决定框的颜色区分。
const edPostSection = (kind, title, hint, inner) => `<div class="ed-post-sec ed-post-sec-${kind}">
  <div class="ed-post-sec-head"><b>${title}</b></div>
  ${hint ? `<p class="hint">${hint}</p>` : ''}${inner}</div>`;

// 通用集合编辑器：path 指向数组，fields 描述每项字段；v75 改下拉选一条只编辑这一条
function Col(path, title, fields, makeNew, extra = '', noun = '') {
  const items = get(path) || [];
  noun = noun || title.replace(/^[^\p{L}\p{N}]+/u, '').replace(/（[^）]*）/g, '').trim() || '这一条';
  const sel = edSelectedIndex(path, items), cur = items[sel];
  const body = cur ? `<div class="item"><div class="item-head"><span>正在编辑：${esc(edItemName(cur, sel, noun))}（${sel + 1}/${items.length}）</span>
      <span class="row"><button class="btn ghost small" data-ed="move" data-path="${path}" data-i="${sel}" data-d="-1">↑</button>
      <button class="btn ghost small" data-ed="move" data-path="${path}" data-i="${sel}" data-d="1">↓</button>
      <button class="btn danger small" data-ed="del" data-path="${path}" data-i="${sel}">删除</button></span></div>
      ${edNameField(path, sel, noun)}
      ${fields.filter((f, fi) => fi < 4 || f.type === 'checkbox').map(f => f.render ? f.render(`${path}.${sel}`) : F(f.label, `${path}.${sel}.${f.k}`, f.type, f.placeholder)).join('')}
      ${fields.some((f, fi) => fi >= 4 && f.type !== 'checkbox') ? `<details class="adv" data-details-key="col:${esc(path)}"><summary>更多设置（不常用，点开改）</summary>
        ${fields.filter((f, fi) => fi >= 4 && f.type !== 'checkbox').map(f => f.render ? f.render(`${path}.${sel}`) : F(f.label, `${path}.${sel}.${f.k}`, f.type, f.placeholder)).join('')}</details>` : ''}
    </div>` : '<p class="hint">还没有，点下面大按钮添加。</p>';
  return `<div class="ed-sec"><h3>${title}（${items.length}）</h3>${extra}${edPickerHint(noun)}
    ${edItemPicker(path, items, noun)}${body}
    <button class="btn big-add" data-ed="add" data-path="${path}" data-make="${makeNew}">＋ 添加${noun}</button></div>`;
}

// 人物列表一个一个切换：下拉选择选人（v67，不点头像），下面只编辑选中的一个人，不再长长一列往下滑
const edPersonSel = {}; // path -> 选中的下标
function switcherEditor(path, title, fields, makeNew, extra = '') {
  const items = get(path) || [];
  let sel = Math.min(edPersonSel[path] ?? 0, Math.max(0, items.length - 1));
  edPersonSel[path] = sel;
  const cur = items[sel];
  // 下拉选项：同名的人加序号分清（如粉丝重名），选哪个下面就编辑哪个
  const nameCount = {};
  const picker = items.length ? `<label class="f"><span>选择要编辑的人</span>
    <select data-person-select="${esc(path)}">${items.map((pp, i) => {
      const nm = pp.name || '没名字';
      nameCount[nm] = (nameCount[nm] || 0) + 1;
      const dup = items.filter(x => (x.name || '没名字') === nm).length > 1;
      return `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(nm)}${dup ? `（第${nameCount[nm]}个）` : ''}</option>`;
    }).join('')}</select></label>` : '';
  const body = cur ? `<div class="item"><div class="item-head"><span>正在编辑：${esc(cur.name || '没名字')}（${sel + 1}/${items.length}）</span>
      <span class="row"><button class="btn danger small" data-ed="person-del" data-path="${path}" data-i="${sel}">删除</button></span></div>
      ${fields.map(f => f.render ? f.render(`${path}.${sel}`) : F(f.label, `${path}.${sel}.${f.k}`, f.type, f.placeholder)).join('')}</div>`
    : '<p class="hint">还没有人，点下面添加。</p>';
  return `<div class="ed-sec"><h3>${title}（${items.length}）</h3>${extra}
    <p class="hint">在下拉框里选一个人，下面一次只改选中的那一个。</p>${picker}${body}
    <button class="btn big-add" data-ed="person-add" data-path="${path}" data-make="${makeNew}">＋ 添加一个人</button></div>`;
}
// 其他人编辑区：每个 app 单独一份列表，本 app 单独设置，不影响其他 app；手动添加永远保留
function peopleEditor(path, title, fields = null, extra = '') {
  (get(path) || []).forEach(pp => { pp.username ??= ''; pp.location ??= ''; pp.verified ??= false; pp.bio ??= ''; });
  return switcherEditor(path, title, fields || [
    { k:'name', label:'名字（只在本 App 显示）' }, { k:'username', label:'用户名（帖子头显示，可留空）' },
    { render: pp => Img('头像（照片）', pp + '.avatar') },
    { k:'verified', label:'蓝V认证（用户名后蓝色徽章）', type:'checkbox' },
    { k:'color', label:'头像底色（没头像时显示首字）', type:'color' },
    { k:'location', label:'地点（IG 帖子没填地点时显示）' },
    { k:'bio', label:'简介', type:'textarea' },
  ], 'person', extra);
}
// v70 抖音其他人：点推荐流右边头像进他的主页（照截图），主页资料都在这个人下面填；机主头像不能点
// 主页内容字段：勾了「可点进抖音主页」才展开编辑（能点就一定有主页接口可编辑）；没勾不展开、头像点不动，填过的内容保留
const dyProfileField = f => ({ render: pp => get(pp + '.profileEnabled')
  ? (f.img ? Img(f.label, pp + '.' + f.k) : F(f.label, pp + '.' + f.k, f.type))
  : (f.first ? '<p class="hint">没勾「可点进抖音主页」：推荐流右边头像点不动。勾上后这里展开主页内容编辑，头像就能点进主页。</p>' : '') });
const douyinPeopleFields = [
  { k:'name', label:'名字（推荐流 @名字 和主页大名）' },
  { render: pp => Img('头像（推荐流右边圆头像）', pp + '.avatar') },
  { k:'profileEnabled', label:'可点进抖音主页（勾上右边头像才能点进主页，下面展开主页内容编辑；不勾点不动）', type:'checkbox' },
  { render: pp => get(pp + '.profileEnabled') ? Sel('关注状态（主页按钮显示已关注还是关注）', pp + '.followed', [['已关注','已关注'],['未关注','未关注（显示红色关注按钮）']]) : '' },
  dyProfileField({ k:'cover', label:'主页背景图（主页顶部大图）', img:1, first:1 }),
  dyProfileField({ k:'douyinId', label:'抖音号（主页名字下面，留空不显示）' }),
  dyProfileField({ k:'certified', label:'认证（黄V旁，如 演员、抖音音乐人，留空不显示）' }),
  dyProfileField({ k:'bio', label:'简介（主页计数下面）', type:'textarea' }),
  dyProfileField({ k:'likes', label:'获赞数（主页，如 1.5亿）' }),
  dyProfileField({ k:'following', label:'关注数（主页）' }),
  dyProfileField({ k:'followers', label:'粉丝数（主页，如 1205.6万）' }),
  dyProfileField({ k:'tags', label:'标签（逗号分隔，如 已实名，留空不显示）' }),
  dyProfileField({ k:'ip', label:'IP属地（如 北京，留空不显示）' }),
  dyProfileField({ k:'groupCount', label:'群聊数量（填了主页显示群聊行，如 5）' }),
  dyProfileField({ k:'worksCount', label:'作品数（主页标签，留空按他作品条数）' }),
  dyProfileField({ k:'musicCount', label:'音乐数（主页标签，留空不显示数字）' }),
  dyProfileField({ k:'recommendCount', label:'推荐数（主页标签，留空不显示数字）' }),
  { k:'color', label:'头像底色（没头像时显示首字）', type:'color' },
];

const WEATHER_ICONS=[['☀️','☀️ 晴'],['🌤️','🌤️ 晴间多云'],['⛅','⛅ 多云'],['☁️','☁️ 阴'],['🌦️','🌦️ 阵雨'],['🌧️','🌧️ 小雨'],['⛈️','⛈️ 雷阵雨'],['🌨️','🌨️ 雪'],['❄️','❄️ 大雪'],['🌫️','🌫️ 雾'],['💨','💨 大风'],['🌙','🌙 夜晚晴']];
function weatherRowsHTML(kind){
  const daily=kind==='daily';
  const rows=String(state.weather[kind]||'').split('\n').filter(Boolean).map(l=>l.trim().split(/\s+/));
  return `<div class="f"><span>${daily?'每日':'逐小时'}</span><div class="weather-row weather-head"><span>${daily?'星期':'时间'}</span><span>天气图标</span><span>${daily?'最低':'温度'}</span>${daily?'<span>最高</span>':''}<span></span></div>`+rows.map((r,i)=>`<div class="weather-row">
    <input data-weather="${kind}" data-i="${i}" data-k="0" value="${esc(r[0]||'')}" placeholder="${daily?'星期':'时间'}">
    <select data-weather="${kind}" data-i="${i}" data-k="1">${WEATHER_ICONS.map(([v,t])=>`<option value="${v}" ${r[1]===v?'selected':''}>${t}</option>`).join('')}${r[1]&&!WEATHER_ICONS.some(([v])=>v===r[1])?`<option value="${esc(r[1])}" selected>${esc(r[1])}</option>`:''}</select>
    <input data-weather="${kind}" data-i="${i}" data-k="2" value="${esc(r[2]||'')}" placeholder="${daily?'最低':'温度'}">
    ${daily?`<input data-weather="${kind}" data-i="${i}" data-k="3" value="${esc(r[3]||'')}" placeholder="最高">`:''}
    <button type="button" data-ed="weather-del" data-kind="${kind}" data-i="${i}">删</button></div>`).join('')
    +`<button type="button" data-ed="weather-add" data-kind="${kind}">＋ 加一行</button></div>`;
}
const personOptions = (app, includeOwner = true) =>
  [...(includeOwner ? [['owner', '机主（' + ownerOf(app).name + '）']] : []),
   ...peopleOf(app).map(p => [p.id, p.name])];

/* ---------- 三步卡片：每个 App 分步，默认只展开当前一步 ---------- */
const edOpen = {}; // key -> 展开的步号（默认 0，只展开一步）
const STEP_WHERE = [
  [/通话台词/, '就在这一步写打电话时说的话：对方一句、机主一句排好，点本区「现在来电试一下」接听，或在手机里拨个电话，看台词逐句出现。'],
  [/机主|主页资料|资料|名片/, '填完去手机里打开这个 App，看主页顶部。'],
  [/其他人|好友|粉丝|联系人/, '先在这里加人，后面发帖/评论时选他就行。'],
  [/帖子|消息|聊天|朋友圈|歌曲|商家|账单|视频|备忘录|书签|通话|信息|通知/, '填完去手机里打开这个 App，看列表里有没有出现。'],
  [/壁纸|外观|锁屏|应用/, '填完看手机预览的锁屏和桌面。'],
  [/备份|上手/, '导出带走，换电脑再导入恢复。'],
];
function wrapSteps(html, key) {
  const parts = String(html).split('<div class="ed-sec">').filter(x => x.trim());
  if (!parts.length) return html;
  const open = edOpen[key] ?? 0;
  return parts.map((part, i) => {
    const chunk = '<div class="ed-sec">' + part;
    const m = chunk.match(/<h3>([^<]*)<\/h3>/);
    let title = (m ? m[1] : '第' + (i + 1) + '步').replace(/^[\s\u{1F300}-\u{1FAFF}\u2600-\u27BF️]+/u, '').trim();
    title = title.replace(/（[^）]*）/g, '').trim() || ('第' + (i + 1) + '步');
    const where = (STEP_WHERE.find(([re]) => re.test(title)) || [null, '填完看手机预览检查。'])[1];
    const isOpen = i === open;
    return `<section class="step-card${isOpen ? ' open' : ''}">
      <button class="step-head" data-ed="step" data-key="${key}" data-i="${i}" aria-expanded="${isOpen}">
        <span class="step-num">${i + 1}</span><span class="step-title">${esc(title)}</span>
        <span class="step-chev">${isOpen ? '收起 ▴' : '展开 ▾'}</span></button>
      ${isOpen ? `<p class="step-where">👉 ${where}</p><div class="step-body">${chunk}</div>` : ''}
    </section>`;
  }).join('');
}

/* ---------- 各 tab ---------- */
function phoneTab() {
  const order = state.phone.apps;
  return `<div class="ed-sec"><h3>「设置」机主卡</h3><p class="hint">这里只改「设置」页顶部的名字和头像。每个 App 的机主资料和用户都是单独设置的、互不共通：微信在「💬 微信」页改，Bubble 在「📝 内容」选 Bubble 改，IG/Threads/微博/小红书/抖音/QQ音乐等在「📝 内容」选对应 App 改，改一处不影响其他 App。</p>
    ${F('设置里的名字（只影响设置页）', 'settings.name')}
    ${Img('设置里的头像（只影响设置页）', 'settings.avatar')}${F('头像底色（没头像时）', 'settings.color', 'color')}</div>
  <div class="ed-sec"><h3>外观：壁纸 / 主题颜色</h3><p class="hint">点一张壁纸就换（锁屏和桌面一起），也可以在下面上传自己的。主题颜色点选后编辑器和手机的强调色一起变。</p>
    <div class="wp-grid">${WALLPAPERS.map(w => `<button class="wp-item ${wallpaperURL() === w.src ? 'on' : ''}" data-ed="wallpaper" data-src="${w.src}">
      <img src="${w.src}" alt=""><span>${w.name}${wallpaperURL() === w.src ? ' ✓' : ''}</span></button>`).join('')}</div>
    ${Img('上传自己的壁纸', 'phone.wallpaper')}
    <h4>主题颜色</h4>
    <div class="theme-row">${THEMES.map(t => `<button class="theme-item ${(state.phone.theme || 'green') === t.id ? 'on' : ''}" data-ed="theme" data-id="${t.id}">
      <i style="background:${t.color}"></i><span>${t.name}</span></button>`).join('')}</div>
    <h4>锁屏文字颜色</h4><p class="hint">日期、大时钟和天气小字一起变，点一个颜色就换好并保存。默认白色，看不清就换深一点的颜色。</p>
    <div class="theme-row lock-color-row">${LOCK_TEXT_COLORS.map(c => `<button class="theme-item ${(state.phone.lockTextColor || '#ffffff').toLowerCase() === c.color ? 'on' : ''}" data-ed="lock-text-color" data-color="${c.color}">
      <i style="background:${c.color}"></i><span>${c.name}</span></button>`).join('')}</div></div>
  <div class="ed-sec"><h3>锁屏</h3><p class="hint">密码、运营商和锁屏通知都在这里改，手机里不能改。</p>${F('手机时间（年月日时分，锁屏和状态栏都显示这个；留空跟真实时间）','phone.fakeTime','datetime')}${F('解锁密码（4位或6位数字，留空不设；锁屏上滑后输入）', 'phone.password')}
    ${F('运营商（锁屏左上角）', 'phone.carrier')}${F('无线局域网名称（『设置』里显示）', 'phone.wifiName')}
    <p class="hint">锁屏天气组件和天气 App 用同一份数据：在「📝 内容 → 天气」改城市、温度、状况、最高/最低，锁屏马上跟着变，不用再单独填。</p>
    <h4>锁屏通知</h4>
    ${Col('phone.lockNotifs', '通知列表', [
      { k:'app', label:'App 名（填微信 / Bubble / Instagram 等，锁屏自动显示真图标）' }, { k:'title', label:'标题' }, { k:'text', label:'内容' }, { k:'time', label:'时间', type:'datetime' },
    ], 'notif').replace(/<div class="ed-sec">|<\/div>$/, '')}
  </div>
  ${eventsEditor()}
  <div class="ed-sec"><h3>🧩 应用管理</h3><p class="hint">装哪些应用、顺序、改名、Dock、红徽都在上面「🧩 应用」栏里改。</p></div>`;
}


// 事件剧本（v68 简化版）：剧本自己命名、下拉选一条只改这一条，不再长长一列。
// 一条剧本 = 什么时候开始 + 在哪里演 + 对方是谁 + 对话串（对方说/机主回交替，连成一串）。
// 微信/短信/Bubble/来电都用对话串；朋友圈评论/点赞/只弹通知是一句的事，填一句就行。
// v67 选人按发生类型分开：微信/朋友圈只列微信好友，Bubble 只列 Bubble 粉丝，短信只列信息里的人，来电列电话联系人，绝不串 app。
const EVENT_TYPES = [['wechat','💬 微信对话'],['sms','✉️ 短信对话'],['call','📲 来电（通话台词）'],
  ['bubble','🫧 Bubble 对话'],['moments-comment','💬 朋友圈评论'],['moments-like','❤️ 朋友圈点赞'],['notif','🔔 只弹通知'],['advance-time','🕐 推进手机时间']];
const EVENT_CHAIN_EDITOR_TYPES = ['wechat', 'sms', 'bubble', 'call'];
const EVENT_TRIGGERS = [
  ['delay','⏰ 打开手机几秒后'], ['unlock','🔓 解锁后'], ['open-app','📱 打开某个应用后'],
  ['open-chat','💬 点开某个聊天后'], ['home','🏠 回到桌面后'], ['view-post','👀 看完帖子返回后'],
  ['call-end','📞 接完电话后'], ['send-message','✉️ 预设消息出现后'], ['clock','🕐 到某个时间'], ['random','🎲 随机（一段时间里）'],
];
const EVENT_TRIGGER_LABEL = Object.fromEntries(EVENT_TRIGGERS);
let edEventSel = 0; // 下拉选中的剧本下标（不进存档）
const eventDisplayName = (ev, i) => String(ev?.name || '').trim() || `剧本 ${i + 1}`;
function normalizeEvent(ev, i) {
  ev.name = eventDisplayName(ev, i);
  ev.callContactId ??= ''; ev.stepIntervalSec ??= 3; ev.ownerIntervalSec ??= ev.stepIntervalSec;
  if (!Array.isArray(ev.steps) || !ev.steps.length)
    ev.steps = [{ id:(ev.id || 'ev') + '-s1', who:'them', text:ev.text || '' }];
  for (const st of ev.steps) { st.id ??= uid(); st.who = st.who === 'owner' ? 'owner' : 'them'; st.text ??= ''; }
  return ev;
}
function eventSummary(ev) {
  const wait = Math.max(0, Number(ev.delaySec) || 0);
  const waitText = wait ? `，再等 ${wait} 秒` : '，马上';
  const appName = id => { const a = appById(id); return a ? appDisplayName(a) : '某个应用'; };
  const chatName = id => { const c = state.wechat.chats.find(x => x.id === id);
    return c ? (c.type === 'group' ? (c.name || '群聊') : personById(c.personId, 'wechat').name) : '某个聊天'; };
  const when = {
    'delay': `打开手机 ${wait} 秒后`, 'unlock': `解锁后${waitText}`,
    'open-app': `打开${ev.triggerApp ? appName(ev.triggerApp) : '随便哪个应用'}后${waitText}`,
    'open-chat': `点开${ev.triggerChatId ? '和「' + chatName(ev.triggerChatId) + '」的' : '随便哪个'}聊天后${waitText}`,
    'home': `回到桌面后${waitText}`, 'view-post': `看完帖子返回后${waitText}`,
    'call-end': `接完电话后${waitText}`,
    'send-message': `编辑器预设的${ev.triggerApp ? appName(ev.triggerApp) : '微信/Bubble/信息'}消息出现后${waitText}`,
    'clock': `每天 ${ev.triggerTime || '？:？'} 到点`,
    'random': `打开手机后随机 ${ev.randomMinSec ?? 5}～${ev.randomMaxSec ?? 30} 秒里`,
  }[ev.trigger || 'delay'] || '';
  const what = (EVENT_TYPES.find(([v]) => v === ev.type) || [null, '发生一件事'])[1];
  const lines = EVENT_CHAIN_EDITOR_TYPES.includes(ev.type)
    ? `，对话串 ${(ev.steps || []).filter(st => String(st.text || '').trim()).length} 句` : '';
  return `${when} → ${what}${lines}${ev.repeat ? '（每次都发生）' : '（只演一次）'}`;
}
// 每种「在哪里演」只能选对应 app 里的人（v67 分开选人，朋友圈里不再混进 Bubble 粉丝）
function eventWhoOptions(type) {
  if (['wechat','moments-comment','moments-like'].includes(type))
    return [['','随便（第一个微信好友）'], ...peopleOf('wechat').map(x => [x.id, '微信好友：' + (x.name || '没名字')])];
  if (type === 'bubble')
    return [['','随便（第一个 Bubble 粉丝）'], ...(state.bubble.fans || []).map(x => [x.id, 'Bubble 粉丝：' + (x.name || '没名字')])];
  if (type === 'sms') {
    const seen = new Map();
    for (const m of state.sms || []) {
      const key = smsConversationKey(m);
      if (key && !seen.has(key)) seen.set(key, m.name || m.number);
    }
    return [['','随便（信息里第一个会话）'], ...[...seen].map(([key, name]) => [key, '信息里的人：' + name])];
  }
  return null; // 来电选电话联系人（单独字段）；只弹通知不用选人
}
const eventFromValid = (type, fromId) => !fromId || (eventWhoOptions(type) || []).some(([v]) => String(v) === String(fromId));
function eventWhoField(ev, i) {
  if (ev.type === 'call') {
    const contacts = state.contacts?.people || [];
    return Sel('谁打来（电话联系人）', `events.${i}.callContactId`,
      [['','用「来电」里设的人'], ...contacts.map(c => [c.id, c.name || c.number || '联系人'])])
      + '<p class="hint">选了联系人，来电名字和照片就用他的；不选就用「📝 内容 → 电话 → 来电」里设的人。接通后按下面对话串逐句显示台词。</p>';
  }
  const options = eventWhoOptions(ev.type);
  if (!options) return '<p class="hint">只弹通知不用选人。</p>';
  const label = ev.type === 'bubble' ? '对方是谁（只显示 Bubble 粉丝）'
    : ev.type === 'sms' ? '对方是谁（只显示信息里的人）'
    : '对方是谁（只显示微信好友）';
  const emptyHint = options.length < 2
    ? (ev.type === 'bubble' ? '<p class="hint">还没有 Bubble 粉丝，先去「📝 内容 → Bubble」加粉丝。</p>'
      : ev.type === 'sms' ? '<p class="hint">信息里还没有人，先去「📝 内容 → 信息」加一条短信。</p>'
      : '<p class="hint">还没有微信好友，先去「💬 微信」页加好友。</p>') : '';
  const smsHint = ev.type === 'sms' ? '<p class="hint">短信对话串会落到选中的信息会话里：对方在左边灰气泡，机主回复在右边绿气泡；只有号码、没有名字的会话也一样。</p>' : '';
  return Sel(label, `events.${i}.fromId`, options) + emptyHint + smsHint;
}

// v79 对话串紧凑填写：一句只占一行——序号 + 对方/机主 + 台词 + ↑↓×，
// 不再每句重复「谁说的 / 这一句」标签和大文本框，写很多句也不用一直往下滑。
// 台词框默认一行高，内容长了自动长高（最多约三行内滚动），旧存档数据和绑定路径不变。
function dialogueLineRow({ index, who, whoPath, textPath, movePath, themText = '对方', ownerText = '机主', extraClass = '', rowAttr = '' }) {
  const mine = who === 'owner';
  return `<div class="event-step dialogue-line ${extraClass} ${mine ? 'mine' : 'theirs'}" ${rowAttr}>
    <span class="event-step-num" aria-hidden="true">${index + 1}</span>
    <select class="dialogue-who" data-bind="${whoPath}" aria-label="第 ${index + 1} 句谁说的">
      <option value="them" ${mine ? '' : 'selected'}>${esc(themText)}</option>
      <option value="owner" ${mine ? 'selected' : ''}>${esc(ownerText)}</option>
    </select>
    <textarea class="dialogue-text" rows="1" data-bind="${textPath}" aria-label="第 ${index + 1} 句台词" placeholder="写这一句…">${esc(get(textPath) ?? '')}</textarea>
    <span class="dialogue-btns">
      <button class="btn ghost small" data-ed="move" data-path="${movePath}" data-i="${index}" data-d="-1" aria-label="第 ${index + 1} 句上移" title="上移">↑</button>
      <button class="btn ghost small" data-ed="move" data-path="${movePath}" data-i="${index}" data-d="1" aria-label="第 ${index + 1} 句下移" title="下移">↓</button>
      <button class="btn danger small" data-ed="del" data-path="${movePath}" data-i="${index}" aria-label="删除第 ${index + 1} 句" title="删除这一句">×</button>
    </span>
  </div>`;
}

// 对话串编辑：一句一行，选对方/机主，↑↓ 调顺序；两个大按钮分别加对方一句、机主一句
function eventStepsEditor(ev, i) {
  const themLabel = ev.type === 'call' ? '对方说的' : '对方发的';
  const ownerLabel = ev.type === 'call' ? '机主说的' : '机主回的';
  const rows = (ev.steps || []).map((st, si) => dialogueLineRow({
    index: si, who: st.who, whoPath: `events.${i}.steps.${si}.who`,
    textPath: `events.${i}.steps.${si}.text`, movePath: `events.${i}.steps`,
  })).join('');
  return `<h4>对话串（按顺序一句一句演）</h4>
    <p class="hint">一句一行：左边选对方/机主，中间直接写。${ev.type === 'call' ? '接通后按顺序逐句显示。' : '手机里不能打字，回复都在这里设定。'}</p>
    ${rows || '<p class="hint">还没有台词，点下面加一句。</p>'}
    <div class="row event-step-add">
      <button class="btn" data-ed="event-step-add" data-i="${i}" data-who="them">＋ ${themLabel}一句</button>
      <button class="btn" data-ed="event-step-add" data-i="${i}" data-who="owner">＋ ${ownerLabel}一句</button>
    </div>
    ${F('对方每句间隔（秒，第一句马上出现）', `events.${i}.stepIntervalSec`, 'number')}
    ${Sel('机主回复间隔（机主那句等几秒再出现）', `events.${i}.ownerIntervalSec`,
      [0.5,1,1.5,2,3,4,5,6,8,10,15,20,30].map(sec => [sec, sec + ' 秒']))}`;
}
function eventsEditor() {
  state.events ??= [];
  state.events.forEach(normalizeEvent);
  // 旧剧本若选了别的 app 的人（如朋友圈选了 Bubble 粉丝），自动清掉，回到「随便」
  for (const ev of state.events) if (!eventFromValid(ev.type, ev.fromId)) ev.fromId = '';
  edEventSel = Math.min(Math.max(0, edEventSel), Math.max(0, state.events.length - 1));
  const i = edEventSel, ev = state.events[i];
  const appOptions = [['','随便哪个应用'],
    ...[...APPS, ...(state.phone.customApps || [])].map(a => [a.id, appDisplayName(a)])];
  const chatOptions = [['','随便哪个聊天'],
    ...state.wechat.chats.map(c => [c.id, c.type === 'group' ? '群聊：' + (c.name || '群聊') : '好友：' + personById(c.personId, 'wechat').name])];
  const sendAppOptions = [['','随便（微信/Bubble/信息预设消息都算）'],['wechat','微信预设消息'],['bubble','Bubble 预设消息'],['sms','信息（短信）预设消息']];
  const triggerFields = () => {
    const t = ev.trigger || 'delay';
    if (t === 'delay') return F('打开手机几秒后（0=一打开就开始）', `events.${i}.delaySec`, 'number');
    if (t === 'clock') return F('每天几点（今天过了这个时间，就明天这个时间）', `events.${i}.triggerTime`, 'time');
    if (t === 'random') return F('最少等几秒', `events.${i}.randomMinSec`, 'number')
      + F('最多等几秒（在这段时间里随机开始）', `events.${i}.randomMaxSec`, 'number');
    let extra = '';
    if (t === 'open-app') extra = Sel('打开哪个应用', `events.${i}.triggerApp`, appOptions);
    if (t === 'open-chat') extra = Sel('点开哪个聊天', `events.${i}.triggerChatId`, chatOptions);
    if (t === 'send-message') extra = Sel('哪里的预设消息出现后', `events.${i}.triggerApp`, sendAppOptions) + '<p class="hint">串联用的：另一条剧本的预设消息（微信/Bubble/短信）出现后，这一条再开始。</p>';
    if (t === 'view-post') extra = '<p class="hint">点开 Threads 串文或小红书笔记，看完返回列表时算「看完」。</p>';
    return extra + F('再等几秒（0=马上开始）', `events.${i}.delaySec`, 'number');
  };
  // 下拉整理：剧本多也不用滑，在下拉里选哪条下面就只改哪条；重名带序号分清
  const nameCount = {};
  const picker = state.events.length ? `<label class="f"><span>选择要编辑的剧本</span>
    <select data-event-select>${state.events.map((e2, j) => {
      const nm = eventDisplayName(e2, j);
      nameCount[nm] = (nameCount[nm] || 0) + 1;
      const dup = state.events.filter((x, k) => eventDisplayName(x, k) === nm).length > 1;
      return `<option value="${j}" ${j === i ? 'selected' : ''}>${esc(nm)}${dup ? `（第${nameCount[nm]}个）` : ''}${e2.enabled === false ? ' · 没启用' : ''}</option>`;
    }).join('')}</select></label>` : '';
  const body = ev ? `<div class="item">
      <div class="item-head"><span>正在编辑：${esc(eventDisplayName(ev, i))}（${i + 1}/${state.events.length}）</span>
        <span class="row">
          <button class="btn ghost small" data-ed="event-fire" data-i="${i}">▶ 立即试一下</button>
          <button class="btn danger small" data-ed="event-del" data-i="${i}">删除这个剧本</button></span></div>
      <p class="hint">🎬 ${esc(eventSummary(ev))}</p>
      ${F('剧本名字（自己起，下拉里按这个名字选）', `events.${i}.name`)}
      ${F('启用（勾上才会自动演）', `events.${i}.enabled`, 'checkbox')}
      ${Sel('什么时候开始', `events.${i}.trigger`, EVENT_TRIGGERS)}
      ${triggerFields()}
      ${Sel('在哪里演', `events.${i}.type`, EVENT_TYPES)}${ev.type==='advance-time'?F('推进多少分钟（如 60=一小时，1440=一天）',`events.${i}.advanceMin`,'number'):''}
      ${eventWhoField(ev, i)}
      ${EVENT_CHAIN_EDITOR_TYPES.includes(ev.type) ? eventStepsEditor(ev, i)
        : ev.type === 'moments-like' ? '<p class="hint">点赞不用写内容，演的时候对方会赞机主的朋友圈。</p>'
        : F(ev.type === 'moments-comment' ? '评论写什么' : '通知写什么', `events.${i}.text`)}
      ${F('每次都发生（不勾只演一次，刷新页面也不会重演）', `events.${i}.repeat`, 'checkbox')}
      ${!ev.repeat && ev.firedOnce ? '<p class="hint">这条已经演过了，不会再自动演；想再看一遍点上面「▶ 立即试一下」，或点下面「↻ 从头再演一遍」。</p>' : ''}
    </div>` : '<p class="hint">还没有剧本，点下面添加一个。</p>';
  return `<div class="ed-sec"><h3>🎬 事件剧本（${state.events.length}）</h3>
    <p class="hint">给每个剧本起个名字，在下拉里选一个，下面一次只改选中的那一个。微信、短信、Bubble、来电都是对话串：对方说一句、机主回一句、对方再回，内容全在这里设定，手机里不能打字。勾上「启用」，玩手机（导出的只玩版也一样）到时候就自动演。</p>
    ${picker}${body}
    <button class="btn big-add" data-ed="event-add">＋ 添加一个剧本</button>
    <button class="btn ghost big-add" data-ed="event-replay">↻ 从头再演一遍</button></div>`;
}

function wechatTab() {
  return `<div class="ed-sec"><h3>微信资料（我这一边）</h3><p class="hint">微信单独设置：这里的名字、头像只影响微信，不影响其他 App。</p>
    ${Img('微信头像（只影响微信）', 'wechat.profile.avatar')}${F('微信名（只影响微信）', 'wechat.profile.name')}
    ${F('微信号（我页显示，留空显示微信名）', 'wechat.profile.id')}
    ${F('个性签名（我页显示）', 'wechat.profile.signature')}
    ${Img('朋友圈封面图', 'wechat.profile.momentsCover')}</div>`
  + peopleEditor('wechat.people', '👥 微信好友')
  + wxChatsEditor()
  + momentsEditor();
}

/* ---------- 微信聊天记录编辑（照空间设计：展开卡片 + 聊天内容框） ---------- */
const wxChatName = c => c.type === 'group' ? (c.name || '群聊') : personById(c.personId, 'wechat').name;
// 这条能选的发送人：好友=对方+机主；群聊=机主+群成员（联动好友+单独成员）
function wxSenders(c) {
  if (c.type !== 'group') return [personById(c.personId, 'wechat'), ownerOf('wechat')];
  const linked = (c.members || []).map(id => peopleOf('wechat').find(p => p.id === id)).filter(Boolean);
  return [ownerOf('wechat'), ...linked, ...(c.groupOnly || [])];
}
function wxDraft(c) {
  const d = wxDrafts[c.id] ||= { from:'', text:'', time:'', image:'', audio:'', seconds:'', type:'text', bulk:'', quote:'' };
  const senders = wxSenders(c);
  if (!senders.some(p => p.id === d.from)) d.from = (c.type === 'group' ? (senders[1] || senders[0]) : senders[0])?.id || 'owner';
  return d;
}
const wxDraftReady = d => d.type === 'image' ? !!(d.image || d.text.trim())
  : d.type === 'voice' ? !!(d.audio || d.seconds || d.text.trim()) : !!d.text.trim();
const wxAvatar = (p, size = 40) => `<span class="wx-ed-av" style="width:${size}px;height:${size}px">${p?.avatar ? `<img src="${esc(p.avatar)}" alt="">` : esc((p?.name || '?').slice(0, 1))}</span>`;

function wxChatsEditor() {
  const chats = state.wechat.chats;
  const sel = edSelectedIndex('wechat.chats', chats), cur = chats[sel];
  if (cur) wxOpenChat = cur.id; // 下拉选中的聊天直接展开编辑，一次只展开一个
  return `<div class="ed-sec"><h3>好友 / 群聊（${chats.length}）</h3>
    <p class="hint">给每个聊天起个管理名字，在下拉里选一个，下面一次只改选中的那一个。加聊天记录在展开后的「聊天内容」框里：先选谁发的，再写一条点绿色按钮，或粘贴一大段批量导入。</p>
    ${edItemPicker('wechat.chats', chats, '聊天', (c, i) => edItemName(c, i, '聊天', wxChatName(c) + (c.type === 'group' ? '（群聊）' : '')))}
    ${cur ? wxChatCard(cur, sel) : '<p class="hint">还没有好友/群聊，点下面添加。</p>'}
    <button class="btn big-add" data-ed="add" data-path="wechat.chats" data-make="chat">＋ 添加好友 / 群聊</button></div>`;
}

function wxChatCard(c, ci) {
  const open = wxOpenChat === c.id, name = wxChatName(c);
  const head = c.type === 'group' && !c.avatar
    ? `<span class="wx-ed-av grid" style="width:40px;height:40px">${wxSenders(c).slice(1, 5).map(p => wxAvatar(p, 19)).join('') || wxAvatar({ name }, 40)}</span>`
    : wxAvatar(c.type === 'group' ? { name, avatar:c.avatar } : personById(c.personId, 'wechat'));
  const sub = [c.type === 'group' ? `群聊 · ${wxSenders(c).length}人` : '好友', `${(c.messages || []).length}条消息`,
    c.pinned ? '已置顶' : '', c.dnd ? '免打扰' : '', c.unread ? `未读${c.unread}` : ''].filter(Boolean).join(' · ');
  let body = '';
  if (open) {
    const d = wxDraft(c), senders = wxSenders(c);
    body = `<div class="wx-ed-body">
      ${edNameField('wechat.chats', ci, '聊天')}
      <div class="row wx-ed-meta">${Sel('类型', `wechat.chats.${ci}.type`, [['friend','好友'],['group','群聊']])}
      ${c.type === 'group' ? F('群名', `wechat.chats.${ci}.name`) : Sel('好友', `wechat.chats.${ci}.personId`, personOptions('wechat', false))}
      ${F('未读数', `wechat.chats.${ci}.unread`, 'number')}</div>
      ${c.type === 'group' ? Img('群头像（留空自动拼成员）', `wechat.chats.${ci}.avatar`) + wxGroupMembers(c, ci) : ''}
      <div class="row">${F('免打扰', `wechat.chats.${ci}.dnd`, 'checkbox')}
        <span class="sp"></span>
        <button class="btn ghost small" data-ed="move" data-path="wechat.chats" data-i="${ci}" data-d="-1">↑上移</button>
        <button class="btn ghost small" data-ed="move" data-path="wechat.chats" data-i="${ci}" data-d="1">↓下移</button>
        <button class="btn danger small" data-ed="del" data-path="wechat.chats" data-i="${ci}">删除这个${c.type === 'group' ? '群聊' : '好友'}</button></div>
      <div class="wx-ed-chatbox"><h4>聊天内容（${(c.messages || []).length}）</h4>
        ${c.type === 'group'
          ? `<p class="hint">这条是谁发的（点一颗选发送人）：</p>
             <div class="wx-ed-pills">${senders.map(p => `<button class="wx-ed-pill ${d.from === p.id ? 'on' : ''}" data-ed="wx-sender" data-i="${ci}" data-from="${esc(p.id)}">${wxAvatar(p, 24)}${p.id === 'owner' ? '机主 ' : ''}${esc(p.name)}</button>`).join('')}</div>
             ${senders.length < 2 ? '<p class="hint" style="color:#d33">群里还没有其他人，先在上面群成员框里加人。</p>' : ''}`
          : `<div class="wx-ed-two">${senders.map(p => `<button class="${d.from === p.id ? 'on' : ''}" data-ed="wx-sender" data-i="${ci}" data-from="${esc(p.id)}">${p.id === 'owner' ? `机主（${esc(p.name)}）发的` : `${esc(p.name)} 发的`}</button>`).join('')}</div>`}
        <div class="wx-ed-types">${[['text','💬 文字'],['image','📷 图片/GIF'],['voice','🎙 语音']].map(([t, label]) =>
          `<button class="${d.type === t ? 'on' : ''}" data-ed="wx-type" data-i="${ci}" data-type="${t}">${label}</button>`).join('')}</div>
        <textarea class="wx-ed-draft" data-wx-draft="${ci}" data-k="text" rows="2" placeholder="${d.type === 'voice' ? '语音转文字（可留空）…' : d.type === 'image' ? '图片说明（可留空，只发图也行）…' : '消息写在这里…'}">${esc(d.text)}</textarea>
        <div class="row wx-ed-attach">
          <label class="wx-ed-time"><input type="datetime-local" data-wx-draft="${ci}" data-k="time" value="${esc(d.time)}" title="不填=刚刚">${d.time ? `<button class="btn ghost small" data-ed="wx-clear-time" data-i="${ci}">清除</button>` : '<span class="hint">时间不填=刚刚</span>'}</label>
          ${d.type === 'image' ? `<label class="wx-ed-file ${d.image ? 'done' : ''}">${d.image ? '已附图 ✓ 换一张' : '📷 附图（GIF会动）'}<input type="file" accept="image/*,.gif,.webp" data-wx-attach="${ci}" hidden></label>
            ${d.image ? `<img class="thumb" src="${esc(d.image)}" alt=""><button class="btn ghost small" data-ed="wx-clear-attach" data-i="${ci}">去掉图</button>` : ''}` : ''}
          ${d.type === 'voice' ? `<label class="wx-ed-file ${d.audio ? 'done' : ''}">${d.audio ? '已选语音 ✓ 换一个' : '🎙 选语音文件'}<input type="file" accept="audio/*" data-wx-voice="${ci}" hidden></label>
            <label class="hint">时长 <input type="number" min="1" max="60" data-wx-draft="${ci}" data-k="seconds" value="${esc(d.seconds)}" placeholder="秒" style="width:56px"> 秒</label>` : ''}
        </div>
        <label class="hint">引用（可选）：<select data-wx-draft="${ci}" data-k="quote">
          <option value="">不引用</option>
          ${(c.messages || []).map((m, mi) => `<option value="${mi}" ${String(d.quote) === String(mi) ? 'selected' : ''}>引用 ${esc(m.from === 'owner' ? ownerOf('wechat').name : personById(m.from, 'wechat').name)}：${esc((m.text || (m.kind === 'voice' ? '[语音]' : '[图片]')).slice(0, 24))}</option>`).join('')}
        </select></label>
        <p class="hint">语音条：选「🎙 语音」写转文字和秒数就行，不选语音文件也能发，手机里是语音条+下面转文字。</p>
        <button class="btn wx-ed-add" data-ed="wx-add-msg" data-i="${ci}" ${wxDraftReady(d) ? '' : 'disabled'}>＋ 加这条消息</button>
        ${wxStickerBox(c, ci)}
        <textarea class="wx-ed-bulk" data-wx-draft="${ci}" data-k="bulk" rows="4" placeholder="${c.type === 'group'
          ? `或者粘贴一大段群聊，一行一条，名字写群成员的：&#10;${esc(senders[1]?.name || '成员')}：你到了吗&#10;机主：马上到`
          : '或者粘贴一大段对话，一行一条：&#10;对方：你到了吗&#10;机主：马上到'}">${esc(d.bulk)}</textarea>
        <button class="btn wx-ed-bulkbtn" data-ed="wx-bulk" data-i="${ci}">⬇ 批量导入对话</button>
        ${wxEdStatus[c.id] ? `<p class="hint wx-ed-status">${esc(wxEdStatus[c.id])}</p>` : ''}
        <div class="wx-ed-msgs">${edSubList(`wechat.chats.${ci}.messages`, c.messages || (c.messages = []), '消息',
          (m, mi) => edItemName(m, mi, '消息', (m.from === 'owner' ? '机主' : personById(m.from, 'wechat').name) + '：' + (m.text || (m.kind === 'voice' ? '🎙 语音' : m.kind === 'sticker' ? '😀 GIF 表情包' : m.image ? '📷 图片' : ''))),
          (m, mi) => wxMsgRow(c, ci, m, mi), '',
          { title:'已有消息（下拉选一条改）', deleteLabel:'删这条消息', emptyHint:'还没有消息，在上面加第一条吧。' })}</div>
      </div></div>`;
  }
  return `<div class="item wx-ed-card"><div class="wx-ed-head">${head}
    <span class="wx-ed-title"><b>${esc(name)}</b><small>${esc(sub)}</small></span>
    <button class="btn ghost small" data-ed="wx-pin" data-i="${ci}">${c.pinned ? '已置顶 ✓' : '置顶'}</button></div>${body}</div>`;
}

function wxGroupMembers(c, ci) {
  const names = wxSenders(c).map(p => p.id === 'owner' ? '机主' : p.name).join('、');
  return `<div class="wx-ed-members"><h4>群成员（${wxSenders(c).length}人，含机主）</h4>
    <p class="hint">从微信好友里选（联动）：名字头像自动跟随好友。</p>
    ${peopleOf('wechat').map(p => `<label class="wx-ed-member"><input type="checkbox" data-ed-member="${ci}" value="${p.id}" ${(c.members || []).includes(p.id) ? 'checked' : ''}>${wxAvatar(p, 26)}<span>${esc(p.name)}</span><small>${(c.members || []).includes(p.id) ? '已在群里 ✓' : '加进群'}</small></label>`).join('') || '<p class="hint">还没有微信好友，先在上面「微信好友」里加。</p>'}
    <p class="hint">单独添加群成员（只在这个群里，可改名换头像，手动加的不会被删）：</p>
    <div class="row"><input id="groupOnly-${ci}" placeholder="群成员名字" style="flex:1;border:1px solid #ddd;border-radius:8px;padding:8px">
    <button class="btn ghost small" data-ed="add-group-only" data-i="${ci}">＋ 加进群</button></div>
    ${edSubList(`wechat.chats.${ci}.groupOnly`, c.groupOnly || (c.groupOnly = []), '群成员',
      (pp, gi) => edItemName(pp, gi, '群成员', pp.name || '没名字'),
      (pp, gi) => `<div class="row" style="margin-top:6px">${wxAvatar(pp, 26)}
      <input data-bind="wechat.chats.${ci}.groupOnly.${gi}.name" value="${esc(pp.name)}" placeholder="群成员名字" style="flex:1;border:1px solid #ddd;border-radius:8px;padding:8px">
      <input type="file" accept="image/*" data-img="wechat.chats.${ci}.groupOnly.${gi}.avatar" style="width:110px"></div>`,
      '', { title:'单独添加的群成员（下拉选一个改）', deleteLabel:'移出群', emptyHint:'还没有单独添加的群成员，在上面填名字加进群。' })}
    <p class="hint">现在群里有：${esc(names)}。移出成员后，他以前发的消息还留着。</p></div>`;
}

function wxStickerBox(c, ci) {
  return `<div class="wx-ed-stickers"><h4>😀 GIF 表情包（${state.wechat.stickers.length}，全微信共用）</h4>
    <p class="hint">先在上面选好谁发的，再点一个表情包就发出去，时间用上面选的时间。</p>
    <div class="row">
      <label class="wx-ed-file">＋ 从相册导入 GIF<input type="file" accept="image/*,.gif,.webp" multiple data-stickers hidden></label>
      <label class="wx-ed-file">＋ 从文件导入 GIF 原文件<input type="file" accept=".gif,image/gif" multiple data-stickers hidden></label></div>
    <p class="hint">iPhone 相册有时会把 GIF 压成静图；要会动，先把 GIF「存储到文件」，再从文件选原文件。</p>
    <div class="wx-ed-stickergrid">${state.wechat.stickers.map((src, i) => `<span>
      <img src="${esc(src)}" alt="" data-ed="wx-send-sticker" data-i="${ci}" data-s="${i}" title="点一下发出去">
      <button data-ed="del" data-path="wechat.stickers" data-i="${i}" title="从表情包删掉（已发的不受影响）">✕</button></span>`).join('') || '<p class="hint">还没有表情包，导入几个吧。</p>'}</div></div>`;
}

// 已有消息：紧凑一行一条（谁发的 / 内容 / 时间 / 删），直接改即时生效
function wxMsgRow(c, ci, m, mi) {
  const base = `wechat.chats.${ci}.messages.${mi}`;
  const senders = wxSenders(c);
  const known = senders.some(p => p.id === m.from);
  const who = c.type === 'group'
    ? `<select class="wx-ed-who" data-bind="${base}.from">${known ? '' : `<option value="${esc(m.from)}" selected>${esc(personById(m.from, 'wechat').name)}（旧消息，选个人）</option>`}
       ${senders.map(p => `<option value="${esc(p.id)}" ${m.from === p.id ? 'selected' : ''}>${p.id === 'owner' ? '机主' : esc(p.name)}</option>`).join('')}</select>`
    : `<button class="wx-ed-who-pill ${m.from === 'owner' ? 'me' : 'them'}" data-ed="wx-toggle-from" data-i="${ci}" data-mi="${mi}" title="点一下切换谁发的">${m.from === 'owner' ? '机主' : esc(personById(c.personId, 'wechat').name)} ⇄</button>`;
  const media = m.kind === 'voice'
    ? `<span class="wx-ed-media">🎙<input type="number" min="1" max="60" data-bind="${base}.seconds" value="${esc(m.seconds ?? '')}" style="width:48px" title="语音秒数">秒
       <label class="wx-ed-file small">${m.audio ? '换语音' : '选语音'}<input type="file" accept="audio/*" data-img="${base}.audio" hidden></label></span>`
    : m.image ? `<span class="wx-ed-media"><img class="thumb" src="${esc(m.image)}" alt="">
       <label class="wx-ed-file small">换图<input type="file" accept="image/*,.gif,.webp" data-img="${base}.image" hidden></label></span>` : '';
  return `<div class="wx-ed-msg">${who}
    ${m.kind === 'sticker' ? '<span class="wx-ed-stickerlabel">😀 GIF 表情包（发出去会动）</span>'
      : `<input class="wx-ed-msgtext" data-bind="${base}.text" value="${esc(m.text || '')}" placeholder="${m.kind === 'voice' ? '转文字（可留空）' : '消息内容'}">`}
    ${media}
    <input class="wx-ed-msgtime" type="datetime-local" data-bind="${base}.time" value="${esc(String(m.time || '').slice(0, 16))}">
    ${m.quote ? `<span class="wx-ed-media">引用 <input data-bind="${base}.quote.name" value="${esc(m.quote.name || '')}" style="width:80px" title="被引用的人">：<input data-bind="${base}.quote.text" value="${esc(m.quote.text || '')}" title="被引用的内容"></span>` : ''}
    </div>`;
}

// 批量导入解析（照空间规则）：一行一条「名字：内容」；机主/我/她/微信名=机主，对方/他=对方；
// 群按成员名匹配；不认识的前缀整行保留（好友归对方、群归第一个成员）不丢内容；时间每条间隔1分钟倒推
function wxBulkImport(c, text) {
  const senders = wxSenders(c), owner = ownerOf('wechat');
  const fallback = c.type === 'group' ? (senders[1]?.id || 'owner') : c.personId;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  let unknown = 0;
  const msgs = lines.map((line, i) => {
    const m = line.match(/^([^:：]{1,16})[:：](.*)$/);
    let from = fallback, body = line;
    if (m) {
      const who = m[1].trim();
      if (['机主', '我', '她', owner.name].includes(who)) { from = 'owner'; body = m[2].trim(); }
      else if (c.type !== 'group' && ['对方', '他', personById(c.personId, 'wechat').name].includes(who)) { from = c.personId; body = m[2].trim(); }
      else {
        const hit = senders.find(p => p.name === who);
        if (hit) { from = hit.id; body = m[2].trim(); } else unknown++;
      }
    }
    const t = new Date(Date.now() - (lines.length - i) * 60000);
    t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    return { id:uid(), edName:'', from, text:body, time:t.toISOString().slice(0, 16) };
  });
  c.messages.push(...msgs);
  return { n:msgs.length, unknown };
}

function momentsEditor() {
  const moments = state.wechat.moments;
  moments.forEach(m => { m.ownerLiked ??= false; m.edName ??= ''; });
  const mi = edSelectedIndex('wechat.moments', moments), m = moments[mi];
  const body = m ? `<div class="item"><div class="item-head">
    <span>正在编辑：${esc(edItemName(m, mi, '朋友圈', personById(m.authorId, 'wechat').name + ' 的朋友圈'))}（${mi + 1}/${moments.length}）</span>
    <span class="row"><button class="btn ghost small" data-ed="move" data-path="wechat.moments" data-i="${mi}" data-d="-1">↑</button>
    <button class="btn ghost small" data-ed="move" data-path="wechat.moments" data-i="${mi}" data-d="1">↓</button>
    <button class="btn danger small" data-ed="del" data-path="wechat.moments" data-i="${mi}">删除</button></span></div>
    ${edNameField('wechat.moments', mi, '朋友圈')}
    ${Sel('作者（可选微信好友，也可先在上面微信好友里手动加）', `wechat.moments.${mi}.authorId`, personOptions('wechat'))}
    ${F('机主点赞了（别人发的朋友圈勾上，机主名字进点赞列表）', `wechat.moments.${mi}.ownerLiked`, 'checkbox')}
    ${F('文字', `wechat.moments.${mi}.text`, 'textarea')}
    ${Imgs('图片', `wechat.moments.${mi}.images`)}
    ${F('位置', `wechat.moments.${mi}.location`)}${F('日期', `wechat.moments.${mi}.time`, 'date')}
    ${edSubList(`wechat.moments.${mi}.likes`, m.likes || (m.likes = []), '点赞', edRefName('wechat', '点赞'), (l, li) => `
      <div class="row" style="margin-bottom:6px">
      <select data-bind="wechat.moments.${mi}.likes.${li}.personId" style="flex:1">
        <option value="">手动填写 →</option>
        ${peopleOf('wechat').map(pp => `<option value="${pp.id}" ${l.personId === pp.id ? 'selected' : ''}>${esc(pp.name)}</option>`).join('')}</select>
      <input data-bind="wechat.moments.${mi}.likes.${li}.name" value="${esc(l.name || '')}" placeholder="手动名字" style="flex:1"></div>`,
      `<button class="btn ghost small" data-ed="add" data-path="wechat.moments.${mi}.likes" data-make="like">＋ 加点赞</button>`,
      { title:'点赞（显示名字，不显示头像）', deleteLabel:'删点赞' })}
    ${edSubList(`wechat.moments.${mi}.comments`, m.comments || (m.comments = []), '评论', edRefName('wechat', '评论'), (cm, ci2) => `
      ${Sel('评论人', `wechat.moments.${mi}.comments.${ci2}.personId`, [['', '手动填写'], ...peopleOf('wechat').map(pp => [pp.id, pp.name])])}
      ${F('手动名字（选了联动可留空）', `wechat.moments.${mi}.comments.${ci2}.name`)}
      ${F('回复谁（留空是直接评论）', `wechat.moments.${mi}.comments.${ci2}.replyTo`)}
      ${F('内容', `wechat.moments.${mi}.comments.${ci2}.text`, 'textarea')}
      ${Img('表情图（可选）', `wechat.moments.${mi}.comments.${ci2}.image`)}`,
      `<button class="btn ghost small" data-ed="add" data-path="wechat.moments.${mi}.comments" data-make="comment">＋ 加评论</button>`,
      { title:'评论 / 回复', deleteLabel:'删评论' })}
  </div>` : '<p class="hint">还没有朋友圈，点下面添加。</p>';
  return `<div class="ed-sec"><h3>朋友圈（${moments.length}）</h3><p class="hint">机主和别人的都能编；点赞可选已有好友联动，也可手动填名字，手机里显示名字串，手动的不会被删。</p>
  ${edPickerHint('朋友圈')}
  ${edItemPicker('wechat.moments', moments, '朋友圈', (mm, i) => edItemName(mm, i, '朋友圈', personById(mm.authorId, 'wechat').name + (mm.text ? '：' + mm.text : ' 的朋友圈')))}
  ${body}
  <button class="btn big-add" data-ed="add" data-path="wechat.moments" data-make="moment">＋ 添加朋友圈</button></div>`;
}

function bubbleEditor() {
  const b = state.bubble;
  return `<div class="ed-sec"><h3>🫧 Bubble 机主主页</h3><p class="hint">机主是 ARTIST：机主在右边绿气泡，粉丝在左边白气泡。Bubble 单独设置：这里的名字、头像、粉丝只影响 Bubble，不影响其他 App。</p>
    ${F('名字', 'bubble.name')}${Img('头像', 'bubble.avatar')}${F('简介', 'bubble.bio', 'textarea')}
    ${Img('主页背景', 'bubble.background')}${F('bubble ❤️ +天数', 'bubble.days', 'number')}
    <p class="hint">视角：机主 ARTIST 在右边绿气泡（带已读勾），粉丝在左边白气泡（带名字头像）。</p></div>`
  + switcherEditor('bubble.fans', '👥 粉丝', [
      { k:'name', label:'名字' }, { render: p => Img('头像照片（不传就用下面纯色）', p + '.avatar') },
      { k:'color', label:'头像纯色（随机粉丝默认）', type:'color' },
    ], 'fan', `<p class="hint">点下面按钮随机生成粉丝（纯色头像），生成时还会自动带一条发言，手机 Bubble 里立刻能看到，名字和发言都能再改。</p>
      <div class="row" style="margin-bottom:10px">
      <button class="btn" data-ed="rand-fans" data-n="1">🎲 随机生成 1 个粉丝</button>
      <button class="btn ghost" data-ed="rand-fans" data-n="5">随机生成 5 个</button>
      <button class="btn ghost" data-ed="rand-fan-lines" data-n="5">随机生成 5 条粉丝发言</button></div>`)
  + (() => {
      b.messages ??= []; b.messages.forEach(m => { m.edName ??= ''; m.image ??= ''; }); // v84 机主图片消息
      const i = edSelectedIndex('bubble.messages', b.messages), m = b.messages[i];
      const senderName = mm => mm.from === 'owner' ? '机主' : (b.fans.find(f => f.id === mm.from)?.name || '粉丝');
      const body = m ? `<div class="item"><div class="item-head">
        <span>正在编辑：${esc(edItemName(m, i, '消息', senderName(m) + (m.text ? '：' + m.text : m.image ? '：[图片]' : '')))}（${i + 1}/${b.messages.length}）</span>
        <span class="row"><button class="btn ghost small" data-ed="move" data-path="bubble.messages" data-i="${i}" data-d="-1">↑</button>
        <button class="btn ghost small" data-ed="move" data-path="bubble.messages" data-i="${i}" data-d="1">↓</button>
        <button class="btn danger small" data-ed="del" data-path="bubble.messages" data-i="${i}">删</button></span></div>
        ${edNameField('bubble.messages', i, '消息')}
        ${Sel('发送人', `bubble.messages.${i}.from`, [['owner','机主（明星）'], ...b.fans.map(f => [f.id, f.name])])}
        ${F('内容', `bubble.messages.${i}.text`, 'textarea')}
        ${m.from === 'owner' ? Img('机主发的图片（可选，传了手机里右边绿气泡显示图片，可只发图片不写内容）', `bubble.messages.${i}.image`) : '<p class="hint">粉丝消息只发文字；要发图片，把发送人选成机主。</p>'}
        ${F('时间', `bubble.messages.${i}.time`, 'datetime')}
      </div>` : '<p class="hint">还没有消息，点下面添加。</p>';
      return `<div class="ed-sec"><h3>💬 Bubble 消息（${b.messages.length}）</h3><p class="hint">每条先选发送人（机主或粉丝），内容和时间都能改。机主可以发图片：选机主后在下面「机主发的图片」上传，或点「＋ 加机主图片消息」。</p>
        ${edPickerHint('消息')}
        ${edItemPicker('bubble.messages', b.messages, '消息', (mm, j) => edItemName(mm, j, '消息', senderName(mm) + (mm.text ? '：' + mm.text : mm.image ? '：[图片]' : '')))}
        ${body}
        <button class="btn big-add" data-ed="add" data-path="bubble.messages" data-make="bubbleMsg">＋ 加消息</button>
        <button class="btn big-add" data-ed="add" data-path="bubble.messages" data-make="bubbleImgMsg">🖼️ ＋ 加机主图片消息</button></div>`;
    })();
}

/* ---------- 内容 tab：各 app ---------- */
function socialEditor(appId, profileFields, postFields) {
  const s = state.social[appId];
  if (appId === 'threads') s.profile.verified ??= true;
  if (appId === 'threads' || appId === 'weibo' || appId === 'xhs') s.posts.forEach(p => { p.commentList ??= []; if (appId !== 'xhs') p.likers ??= []; });
  // v84 Threads 评论机主点赞开关：旧评论此前有赞数就红心，迁移时先按旧样子勾上，可再取消
  if (appId === 'threads') s.posts.forEach(p => (p.commentList || []).forEach(cm => { cm.ownerLiked ??= !!cm.likes; }));
  s.posts.forEach(p => { p.ownerLiked ??= false; p.edName ??= ''; }); // v48 机主点赞开关；v75 帖子管理名字
  const pf = f => f.render ? f.render(`social.${appId}.profile`) : f.img ? Img(f.label, `social.${appId}.profile.${f.k}`, f.accept) : F(f.label, `social.${appId}.profile.${f.k}`, f.type);
  return `<div class="ed-sec"><h3>机主资料</h3><p class="hint">只改这个 App 的机主，不影响其他 App。常用在前面，不常用的折叠在下面。</p>${profileFields.slice(0, 5).map(pf).join('')}
      ${profileFields.length > 5 ? `<details class="adv" data-details-key="profile:${esc(appId)}"><summary>更多设置（不常用，点开改）</summary>${profileFields.slice(5).map(pf).join('')}</details>` : ''}</div>`
  + (appId === 'douyin'
      ? peopleEditor(`social.${appId}.people`, '👥 其他人', douyinPeopleFields,
          '<p class="hint">这里添加的人物，勾上「可点进抖音主页」后，推荐流右边头像才能点进他的抖音主页，下面会展开主页内容编辑；没勾头像点不动，机主自己发的头像也不能点。</p>')
      : peopleEditor(`social.${appId}.people`, '👥 其他人'))
  + (() => {
    const postPath = `social.${appId}.posts`;
    const i = edSelectedIndex(postPath, s.posts), p = s.posts[i];
    // v83 点赞人/评论下拉取名；小红书评论不折叠，直接露在帖子下面（像 IG），其他 App 仍在更多设置里
    const likersHTML = p && p.likers !== undefined ? edSubList(`social.${appId}.posts.${i}.likers`, p.likers, '点赞人', edRefName(appId, '点赞人'), (l, li) => `
        <div class="row" style="margin-bottom:6px">
          <select data-bind="social.${appId}.posts.${i}.likers.${li}.personId" style="flex:1"><option value="">手动 →</option>
          ${peopleOf(appId).map(pp => `<option value="${pp.id}" ${l.personId === pp.id ? 'selected' : ''}>${esc(pp.name)}</option>`).join('')}</select>
          <input data-bind="social.${appId}.posts.${i}.likers.${li}.name" value="${esc(l.name || '')}" placeholder="手动名字" style="flex:1">
          <input type="file" accept="image/*" data-img="social.${appId}.posts.${i}.likers.${li}.avatar" style="width:110px"></div>`,
        `<button class="btn ghost small" data-ed="add" data-path="social.${appId}.posts.${i}.likers" data-make="like">＋ 加点赞人</button>`,
        { title: appId === 'threads' ? null : '点赞的人（一个点赞一个头像）', deleteLabel:'删点赞人',
          emptyHint: appId === 'threads' ? '还没有点赞人，点下面添加。' : '' }) : '';
    const commentsHTML = p && p.commentList !== undefined ? edSubList(`social.${appId}.posts.${i}.commentList`, p.commentList, '评论', edRefName(appId, '评论'), (cm, ci2) => `
          ${Sel('评论人', `social.${appId}.posts.${i}.commentList.${ci2}.personId`, [['', '手动填写'], ...peopleOf(appId).map(pp => [pp.id, pp.name])])}
          ${F('手动名字（选了联动可留空）', `social.${appId}.posts.${i}.commentList.${ci2}.name`)}
          ${Img('手动头像（选了联动可不传）', `social.${appId}.posts.${i}.commentList.${ci2}.avatar`)}
          ${F('回复谁（留空是直接评论）', `social.${appId}.posts.${i}.commentList.${ci2}.replyTo`)}
          ${F('蓝V认证（手动评论人，联动时跟随上面的人）', `social.${appId}.posts.${i}.commentList.${ci2}.verified`, 'checkbox')}
          ${F('评论内容', `social.${appId}.posts.${i}.commentList.${ci2}.text`, 'textarea')}
          ${appId === 'threads' ? F('机主点赞了这条评论（勾上，手机里这条评论的爱心变红）', `social.${appId}.posts.${i}.commentList.${ci2}.ownerLiked`, 'checkbox') : ''}
          ${F(appId === 'threads' ? '这条评论的点赞数（红心旁，留空不显示）' : '点赞数（红心旁，留空不显示）', `social.${appId}.posts.${i}.commentList.${ci2}.likes`)}
          ${F(appId === 'threads' ? '这条评论的回复数（气泡旁）' : '回复数（气泡旁）', `social.${appId}.posts.${i}.commentList.${ci2}.replies`)}
          ${F(appId === 'threads' ? '这条评论的转发数（双箭头旁）' : '转发数（双箭头旁）', `social.${appId}.posts.${i}.commentList.${ci2}.shares`)}
          ${appId === 'threads' ? F('这条评论的分享数（纸飞机旁）', `social.${appId}.posts.${i}.commentList.${ci2}.sends`) : F('收藏数（书签旁）', `social.${appId}.posts.${i}.commentList.${ci2}.saves`)}
          ${F('日期（显示在用户名旁）', `social.${appId}.posts.${i}.commentList.${ci2}.time`, 'date')}`,
        `<button class="btn ${appId === 'xhs' ? 'big-add' : 'ghost small'}" data-ed="add" data-path="social.${appId}.posts.${i}.commentList" data-make="comment">＋ 加评论/回复</button>`,
        { title: appId === 'threads' ? null : '💬 评论 / 回复', deleteLabel:'删评论',
          hint: appId === 'xhs' ? '别人评论加这里，不用翻更多设置；选上面已添加的人联动，或手动填名字头像，手动的不会被删。' : '' }) : '';
    // v84 Threads 三区分开：计数只是帖子下面那排数字，点赞的人是逐个头像，
    // 评论/回复是逐条内容（只在串文详情显示）。计数从 postFields 里抽出来单独成区，
    // 不再和点赞人、评论塞进同一个「更多设置」折叠。
    const thCountKeys = ['likes', 'replies', 'shares', 'sends', 'views'];
    const renderPostField = f => f.render ? f.render(`social.${appId}.posts.${i}`) : f.img ? Img(f.label, `social.${appId}.posts.${i}.${f.k}`, f.accept) : F(f.label, `social.${appId}.posts.${i}.${f.k}`, f.type);
    const thSections = appId === 'threads' && p ? `
      ${edPostSection('counts', '🔢 计数（只是数字）',
        '这里只填这条帖子下面那排数字。加下面「点赞的人」不会改这里的点赞数，想显示多少就在这里写多少。',
        `<div class="ed-count-grid">${postFields.filter(f => thCountKeys.includes(f.k)).map(renderPostField).join('')}</div>`)}
      ${edPostSection('likers', `❤️ 点赞的人（${(p.likers || []).length}）`,
        '逐个添加点赞的人，一人一个头像；和上面的点赞数是分开的，互不影响。', likersHTML)}
      ${edPostSection('comments', `💬 评论 / 回复（${(p.commentList || []).length}）`,
        '别人评论加这里，只在点开串文详情里显示、主页不显示。每条评论下面「这条评论的点赞数」等是那条评论自己的数字，不是帖子计数。', commentsHTML)}` : '';
    const body = p ? `<div class="item"><div class="item-head"><span>正在编辑：${esc(edItemName(p, i, '帖子', personById(p.authorId, appId).name + ' 的帖子'))}（${i + 1}/${s.posts.length}）</span>
      <span class="row"><button class="btn ghost small" data-ed="move" data-path="social.${appId}.posts" data-i="${i}" data-d="-1">↑</button>
      <button class="btn ghost small" data-ed="move" data-path="social.${appId}.posts" data-i="${i}" data-d="1">↓</button>
      <button class="btn danger small" data-ed="del" data-path="social.${appId}.posts" data-i="${i}">删除</button></span></div>
      ${edNameField(postPath, i, '帖子')}
      ${Sel('作者（机主或本 App 其他人）', `social.${appId}.posts.${i}.authorId`, personOptions(appId))}
      ${F('机主点赞了（别人发的内容勾上，手机里爱心变红）', `social.${appId}.posts.${i}.ownerLiked`, 'checkbox')}
      ${(appId === 'threads' ? postFields.filter(f => !thCountKeys.includes(f.k)) : postFields).map(renderPostField).join('')}
      ${Imgs('图片（多图）', `social.${appId}.posts.${i}.images`)}
      ${F('日期', `social.${appId}.posts.${i}.time`, 'date')}
      ${appId === 'threads' ? thSections : `<details class="adv" data-details-key="post-more:${esc(appId)}"><summary>更多设置：计数 / 点赞 / 评论回复</summary>
      ${likersHTML}
      ${appId === 'xhs' ? '' : commentsHTML}
      </details>
      ${appId === 'xhs' ? commentsHTML : ''}`}
    </div>` : '<p class="hint">还没有帖子，点下面添加。</p>';
    return `<div class="ed-sec"><h3>帖子（${s.posts.length}）</h3><p class="hint">先选作者，再写内容。选其他人就是他发的；${appId === 'threads' ? '每条帖子下面分开三区：🔢 计数、❤️ 点赞的人、💬 评论 / 回复，各改各的，不混在一起' : `计数、点赞在每条的「更多设置」里${appId === 'xhs' ? '，评论直接在帖子下面加，不用翻折叠' : '，评论也在里面'}`}。${appId === 'douyin' ? '下面的「日期」会显示在推荐流 @名字 旁边（如 · 12月9日）；作者选了勾过「可点进抖音主页」的其他人时，右边头像能点进他的主页，没勾和机主头像不能点。' : ''}</p>
    ${edPickerHint('帖子')}
    ${edItemPicker(postPath, s.posts, '帖子', (pp, j) => edItemName(pp, j, '帖子', personById(pp.authorId, appId).name + (pp.title || pp.text ? '：' + (pp.title || pp.text) : ' 的帖子')))}
    ${body}
    <button class="btn big-add" data-ed="add" data-path="social.${appId}.posts" data-make="post">＋ 添加帖子</button></div>`;
  })();
}

/* Instagram 编辑模块（照空间分区：机主资料 / 其他人 / 帖子） */
function instagramEditor() {
  const s = state.social.instagram, pr = s.profile;
  pr.verified ??= true; pr.locked ??= false; pr.note ??= '';
  s.posts.forEach(post => { post.location ??= ''; post.shares ??= ''; post.sends ??= ''; post.likers ||= []; post.commentList ||= []; post.images ||= []; post.ownerLiked ??= false; post.edName ??= ''; });
  peopleOf('instagram').forEach(pp => { pp.username ??= ''; pp.location ??= ''; pp.verified ??= false; });
  s.discoverUsers ??= peopleOf('instagram').slice(0, 6).map(pp => ({ id:uid(), personId:pp.id, name:'', avatar:'', color:pp.color || '#f2a7bb', verified:false }));
  s.discoverUsers.forEach(du => { du.edName ??= ''; });
  const refRow = (kind, postIndex, item, itemIndex) => {
    const base = `social.instagram.posts.${postIndex}.${kind}.${itemIndex}`;
    const linked = item.personId ? personById(item.personId, 'instagram') : null;
    const shownAvatar = linked?.avatar || item.avatar;
    return `<div class="row" style="margin-bottom:7px;align-items:center">
      ${shownAvatar ? `<img class="thumb" src="${esc(shownAvatar)}" alt="">` : ''}
      <select data-bind="${base}.personId" style="flex:1;min-width:110px">
        <option value="">手动填写 →</option>
        ${peopleOf('instagram').map(pp => `<option value="${pp.id}" ${item.personId === pp.id ? 'selected' : ''}>联动：${esc(pp.username || pp.name)}</option>`).join('')}
      </select>
      <input data-bind="${base}.name" value="${esc(item.name || '')}" placeholder="手动名字（联动可留空）" style="flex:1;min-width:110px">
      <label style="font-size:12px">换头像<input type="file" accept="image/*" data-img="${base}.avatar" style="width:105px"></label>
      ${item.avatar ? `<button class="btn ghost small" data-ed="clear-img" data-path="${base}.avatar">清头像</button>` : ''}
      </div>`;
  };
  return `<div class="ed-sec"><h3>机主资料</h3>
      <p class="hint">Instagram 单独设置：这里的头像、名字、用户名、简介只影响 IG，不影响其他 App；手机里不能上传。</p>
      ${Img('机主头像', 'social.instagram.profile.avatar')}
      ${F('名字（简介上方粗体）', 'social.instagram.profile.name')}
      ${F('用户名（顶栏和帖子头显示）', 'social.instagram.profile.username')}
      ${F('简介', 'social.instagram.profile.bio', 'textarea')}
      ${F('便签气泡（头像上方，留空不显示）', 'social.instagram.profile.note')}
      <div class="row">${F('蓝V认证（用户名后蓝色徽章）', 'social.instagram.profile.verified', 'checkbox')}${F('私密账号锁（用户名前小锁）', 'social.instagram.profile.locked', 'checkbox')}</div>
      ${F('帖子数（留空按机主帖子数）', 'social.instagram.profile.postsCount')}
      ${F('粉丝数', 'social.instagram.profile.followers')}${F('关注数', 'social.instagram.profile.following')}</div>`
  + peopleEditor('social.instagram.people', '👥 其他人')
  + (() => {
      const di = edSelectedIndex('social.instagram.discoverUsers', s.discoverUsers), du = s.discoverUsers[di];
      const linked = du?.personId ? personById(du.personId, 'instagram') : null;
      const shown = linked?.avatar || du?.avatar;
      const body = du ? `<div class="item"><div class="item-head">
        <span>正在编辑：${esc(edItemName(du, di, '发现用户', linked ? (linked.username || linked.name) : (du.name || '新推荐用户')))}（${di + 1}/${s.discoverUsers.length}）</span>
        <span class="row"><button class="btn ghost small" data-ed="move" data-path="social.instagram.discoverUsers" data-i="${di}" data-d="-1">↑</button>
        <button class="btn ghost small" data-ed="move" data-path="social.instagram.discoverUsers" data-i="${di}" data-d="1">↓</button>
        <button class="btn danger small" data-ed="del" data-path="social.instagram.discoverUsers" data-i="${di}">删除</button></span></div>
        ${edNameField('social.instagram.discoverUsers', di, '发现用户')}
        <div class="row" style="align-items:center">${shown ? `<img class="thumb" src="${esc(shown)}" alt="">` : ''}
        <select data-bind="social.instagram.discoverUsers.${di}.personId" style="flex:1;min-width:110px">
          <option value="">手动填写 →</option>
          ${peopleOf('instagram').map(pp => `<option value="${pp.id}" ${du.personId === pp.id ? 'selected' : ''}>联动：${esc(pp.username || pp.name)}</option>`).join('')}
        </select>
        <input data-bind="social.instagram.discoverUsers.${di}.name" value="${esc(du.name || '')}" placeholder="手动用户名（联动可留空）" style="flex:1;min-width:110px">
        <label style="font-size:12px">换头像<input type="file" accept="image/*" data-img="social.instagram.discoverUsers.${di}.avatar" style="width:105px"></label>
        ${du.avatar ? `<button class="btn ghost small" data-ed="clear-img" data-path="social.instagram.discoverUsers.${di}.avatar">清头像</button>` : ''}</div>
        ${F('蓝V认证（手动填时，联动时跟随上面的人）', `social.instagram.discoverUsers.${di}.verified`, 'checkbox')}
      </div>` : '<p class="hint">还没有推荐用户，点下面添加，手机里就不显示发现用户。</p>';
      return `<div class="ed-sec"><h3>发现用户（${s.discoverUsers.length}）</h3>
      <p class="hint">手机 IG「我」页的发现用户推荐卡在这里自己添加：可选上面已有的人联动（头像名字跟着变），也可手动填名字换头像；删掉就不显示，顺序就是卡片顺序。</p>
      ${edPickerHint('发现用户')}
      ${edItemPicker('social.instagram.discoverUsers', s.discoverUsers, '发现用户', (d2, j) => { const lk = d2.personId ? personById(d2.personId, 'instagram') : null; return edItemName(d2, j, '发现用户', lk ? (lk.username || lk.name) : (d2.name || '新推荐用户')); })}
      ${body}
      <button class="btn big-add" data-ed="add" data-path="social.instagram.discoverUsers" data-make="discoverUser">＋ 添加推荐用户</button></div>`;
    })()
  + (() => {
      const i = edSelectedIndex('social.instagram.posts', s.posts), post = s.posts[i];
      const body = post ? `<div class="item"><div class="item-head">
        <span>正在编辑：${esc(edItemName(post, i, '帖子', igAuthor(post).name + ' 的帖子'))}（${i + 1}/${s.posts.length}）</span>
        <span class="row"><button class="btn ghost small" data-ed="move" data-path="social.instagram.posts" data-i="${i}" data-d="-1">↑</button>
        <button class="btn ghost small" data-ed="move" data-path="social.instagram.posts" data-i="${i}" data-d="1">↓</button>
        <button class="btn danger small" data-ed="del" data-path="social.instagram.posts" data-i="${i}">删除</button></span></div>
        ${edNameField('social.instagram.posts', i, '帖子')}
        ${Sel('作者（机主或本 App 其他人）', `social.instagram.posts.${i}.authorId`, personOptions('instagram'))}
        ${F('机主点赞了（别人发的帖子勾上，红心 + 机主进点赞行）', `social.instagram.posts.${i}.ownerLiked`, 'checkbox')}
        ${F('文案（用户名后面显示）', `social.instagram.posts.${i}.text`, 'textarea')}
        ${F('地点（用户名下面显示）', `social.instagram.posts.${i}.location`)}
        ${Imgs('图片（多图横滑）', `social.instagram.posts.${i}.images`)}
        ${F('发布日期', `social.instagram.posts.${i}.time`, 'date')}
        ${edPostSection('counts', '🔢 计数（只是数字）',
          '这里只填帖子下面那排数字；评论数留空按下面评论条数。加「点赞的人」不会改这里的点赞数，想显示多少就在这里写多少。',
          `<div class="ed-count-grid">
          ${F('点赞数（爱心旁）', `social.instagram.posts.${i}.likes`)}
          ${F('评论数（气泡旁，留空按评论条数）', `social.instagram.posts.${i}.comments`)}
          ${F('转发数（双箭头旁）', `social.instagram.posts.${i}.shares`)}
          ${F('分享数（纸飞机旁）', `social.instagram.posts.${i}.sends`)}
          </div>`)}
        ${edPostSection('likers', `❤️ 点赞的人（${post.likers.length}）`,
          '逐个添加点赞的人，一人一个头像、不凑数；和上面的点赞数是分开的，互不影响。联动和手动都保留。',
          edSubList(`social.instagram.posts.${i}.likers`, post.likers, '点赞人', edRefName('instagram', '点赞人'), (l, li) => refRow('likers', i, l, li),
          `<button class="btn ghost small" data-ed="add" data-path="social.instagram.posts.${i}.likers" data-make="like">＋ 加一个点赞人</button>`,
          { title:null, deleteLabel:'删点赞人', emptyHint:'还没有点赞人，点下面添加。' }))}
        ${edPostSection('comments', `💬 评论（${post.commentList.length}）`,
          '别人评论加这里：选上面已添加的人联动，或直接手动填用户名；填好后手机里显示在帖子文案下面：粗体用户名 + 评论内容，右边一个小爱心。', `
          ${edSubList(`social.instagram.posts.${i}.commentList`, post.commentList, '评论', edRefName('instagram', '评论'), (cm, ci) => `
            ${Sel('评论人（选已添加的人，或选手动填写）', `social.instagram.posts.${i}.commentList.${ci}.personId`, [['', '手动填写用户名'], ...peopleOf('instagram').map(pp => [pp.id, '联动：' + (pp.username || pp.name)])])}
            ${F('手动用户名（选了联动可留空）', `social.instagram.posts.${i}.commentList.${ci}.name`)}
            ${F('评论内容', `social.instagram.posts.${i}.commentList.${ci}.text`, 'textarea')}
            ${F('蓝V认证（手动评论人，联动时跟随上面的人）', `social.instagram.posts.${i}.commentList.${ci}.verified`, 'checkbox')}`,
            '', { title:null, deleteLabel:'删这条评论', emptyHint:'还没有评论，点下面按钮加一条别人的评论。' })}
          <button class="btn big-add ig-ed-add-comment" data-ed="add" data-path="social.instagram.posts.${i}.commentList" data-make="comment">＋ 加一条别人评论</button>`)}
      </div>` : '<p class="hint">还没有帖子，点下面添加。</p>';
      return `<div class="ed-sec"><h3>帖子（${s.posts.length}）</h3>
      <p class="hint">每条先选作者；多图会显示 1/几 和圆点。每条帖子下面分开三区：🔢 计数、❤️ 点赞的人、💬 评论，各改各的，不混在一起，也不用翻折叠。</p>
      ${edPickerHint('帖子')}
      ${edItemPicker('social.instagram.posts', s.posts, '帖子', (pp, j) => edItemName(pp, j, '帖子', igAuthor(pp).name + (pp.text ? '：' + pp.text : ' 的帖子')))}
      ${body}
      <button class="btn big-add" data-ed="add" data-path="social.instagram.posts" data-make="post">＋ 添加帖子</button></div>`;
    })();
}

/* ---------- 搜歌（QQ音乐 / Apple Music 共用）：iTunes Search API ----------
   输入歌名/歌手 -> 结果列表（封面/歌名/歌手/专辑）-> 点选自动加一首歌，
   封面用放大图、试听用 previewUrl（30 秒）。需要联网；没网就手动填下面的歌曲。
   接口返回 Access-Control-Allow-Origin:*，双击 index.html（file://）也能 fetch。
   country=TW 中文歌名/歌手名最准（CN 区很多华语歌搜不到）；TW 没结果再试默认区。 */
const artworkBig = url => String(url || '').replace(/\/\d+x\d+bb\./, '/600x600bb.');
function normalizeSongResult(r) {
  if (!r || (r.kind && r.kind !== 'song') || !r.trackName) return null;
  return {
    trackId: r.trackId || '',
    title: r.trackName || '',
    artist: r.artistName || '',
    album: r.collectionName || '',
    cover: artworkBig(r.artworkUrl100 || r.artworkUrl60 || r.artworkUrl30 || ''),
    previewUrl: r.previewUrl || '',
    // v78 整首歌时长（接口给毫秒）：搜歌添加时自动填进歌曲时长，播放页右边显示整首、不是 30 秒试听
    duration: r.trackTimeMillis > 0 ? Math.floor(Math.round(r.trackTimeMillis / 1000) / 60) + ':' + String(Math.round(r.trackTimeMillis / 1000) % 60).padStart(2, '0') : '',
  };
}
async function itunesFetch(term, country) {
  const url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(term)
    + '&media=music&entity=song&limit=20' + (country ? '&country=' + country : '');
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) throw new Error('接口返回 ' + res.status);
    const data = await res.json();
    const seen = new Set(), out = [];
    for (const r of (data.results || [])) {
      const song = normalizeSongResult(r);
      if (!song) continue;
      const key = song.trackId || (song.title + '|' + song.artist + '|' + song.album);
      if (seen.has(key)) continue;
      seen.add(key); out.push(song);
    }
    return out;
  } finally { if (timer) clearTimeout(timer); }
}
async function itunesSearchSongs(term) {
  let results = await itunesFetch(term, 'TW');
  if (!results.length) results = await itunesFetch(term, ''); // 默认区兜底（英文/冷门歌）
  return results;
}
function songSearchBox(app, appLabel) {
  const st = songSearch[app];
  return `<div class="ed-sec"><h3>🔎 搜歌添加（联网自动带封面）</h3>
    <p class="hint">输入歌名或歌手，点「搜歌」；结果里点一首，就自动加到下面「歌曲」里，封面、歌名、歌手、专辑、整首歌时长和 30 秒试听都填好。需要联网，没网时在下面手动添加歌曲也一样。</p>
    <div class="song-search-row">
      <input type="search" data-song-q="${app}" value="${esc(st.q)}" placeholder="歌名或歌手，如 江语晨 / 晴天" autocomplete="off">
      <button class="btn" data-ed="song-search" data-app="${app}" ${st.loading ? 'disabled' : ''}>${st.loading ? '搜索中…' : '搜歌'}</button>
    </div>
    ${st.status ? `<p class="song-search-status${st.error ? ' err' : ''}">${esc(st.status)}</p>` : ''}
    ${st.results.length ? `<div class="song-results">${st.results.map((r, i) => `
      <button class="song-result" data-ed="song-pick" data-app="${app}" data-i="${i}" title="点选加到${esc(appLabel)}">
        ${r.cover ? `<img src="${esc(r.cover)}" alt="">` : '<span class="song-result-nocover">♪</span>'}
        <span class="grow"><b>${esc(r.title)}</b>
          <small>${esc(r.artist)}${r.album ? ' · ' + esc(r.album) : ''}${r.duration ? ' · 时长 ' + esc(r.duration) : ''}${r.previewUrl ? ' · 有30秒试听' : ''}</small></span>
        <span class="song-result-add">＋ 添加</span>
      </button>`).join('')}</div>` : ''}
  </div>`;
}
async function runSongSearch(app, rerender) {
  const st = songSearch[app];
  const term = st.q.trim();
  if (!term) { st.status = '先输入歌名或歌手，再点搜歌。'; st.error = true; rerender(); return; }
  if (st.loading) return;
  st.loading = true; st.error = false; st.status = '正在联网搜歌…'; st.results = [];
  rerender();
  try {
    const results = await itunesSearchSongs(term);
    st.results = results;
    st.error = !results.length;
    st.status = results.length
      ? `找到 ${results.length} 首，点一首就加进去。`
      : '没搜到这首歌。换个歌名/歌手试试，或在下面手动添加歌曲。';
  } catch (e) {
    st.results = []; st.error = true;
    st.status = '搜歌失败，可能是没联网。连上网再试，或在下面手动添加歌曲（封面、歌名、歌手自己填）。';
  }
  st.loading = false;
  rerender();
}
function pickSongResult(app, i) {
  const st = songSearch[app], r = st.results[i];
  if (!r) return false;
  if (r.trackId && state.music[app].songs.some(x => x.trackId === r.trackId)) {
    st.error = false;
    st.status = `《${r.title}》已经添加过了，在下面「歌曲」里。`;
    return true;
  }
  const song = { id: uid(), title: r.title, artist: r.artist, artistAvatar: '',
    album: r.album, cover: r.cover, audio: r.previewUrl, fav: app === 'qq', played: true, liked: true, vip: false, artistVerified: false, plays: '', likes: '', listening: '', credits: '', comments: '', duration: r.duration || '', starred: false,
    source: 'iTunes', trackId: r.trackId };
  state.music[app].songs.push(song);
  edItemSel[`music.${app}.songs`] = state.music[app].songs.length - 1; // 歌曲下拉选中刚加的这首
  st.error = false;
  // 留在搜歌这一步，方便连着加多首；状态行会告诉她加好了
  st.status = `已添加《${r.title}》✓ 在下面「歌曲」里可以改${app === 'qq' ? '，已进已播歌曲和我喜欢，手机里点那两张卡能看到' : ''}。可以继续点别的歌添加。`;
  return true;
}

/* ---------- 照片图库编辑：多选上传 + 每张改上传时间，图库按时间新→旧排 ---------- */
let edPhotoSelId = null; // 照片下拉选中的照片 id（不进存档；按时间重排也不会跳到别的照片）
function photosEditor() {
  state.photos = normalizePhotos(state.photos); // 旧字符串数组转对象，不丢图
  const sorted = sortedPhotos(state.photos);
  let si = sorted.findIndex(x => x.id === edPhotoSelId);
  if (si < 0) si = 0;
  const cur = sorted[si];
  if (cur) edPhotoSelId = cur.id;
  const i = cur ? state.photos.findIndex(x => x.id === cur.id) : -1;
  const counts = {};
  const names = sorted.map((x, j) => edItemName(x, j, '照片', fmtPhotoTime(x.time)));
  const picker = sorted.length ? `<label class="f"><span>选择要编辑的照片</span>
    <select data-photo-select>${sorted.map((x, j) => {
      const nm = names[j]; counts[nm] = (counts[nm] || 0) + 1;
      const dup = names.filter(y => y === nm).length > 1;
      return `<option value="${esc(x.id)}" ${x.id === cur.id ? 'selected' : ''}>${esc(nm)}${dup ? `（第${counts[nm]}个）` : ''}</option>`;
    }).join('')}</select></label>` : '';
  const body = cur ? `<div class="item"><div class="item-head"><span>正在编辑：${esc(names[si])}（${si + 1}/${sorted.length}）</span>
        <button class="btn danger small" data-ed="photo-del" data-id="${esc(cur.id)}">删除</button></div>
        ${F('照片名字（自己起，只在编辑器下拉里方便找，手机里不显示）', `photos.${i}.edName`)}
        <div class="row"><img class="thumb" src="${esc(cur.src)}" alt=""></div>
        ${F('上传日期（图库按这个从新到旧排）', `photos.${i}.time`, 'date')}
        ${Img('换一张图', `photos.${i}.src`)}
      </div>` : '<p class="hint">还没有照片，先在上面上传。</p>';
  return `<div class="ed-sec"><h3>🌼 照片图库（上传 + 改时间）</h3>
    <p class="hint">一次可以选很多张。上传时间默认用文件自己的时间；给每张照片起个名字，在下拉里选一张，下面一次只改选中的那一张。手机图库按上传时间从新到旧排，点开大图会显示时间。现在图库里有 ${sorted.length} 张。</p>
    <input type="file" accept="image/*,.gif,.webp" multiple data-photos-upload>
    <h4>🕐 照片时间（改完自动重新排序）</h4>
    ${picker}${body}</div>`;
}

// v72 通话台词明显入口：放在「电话/信息」第 1 步默认展开，不再藏在折叠步骤里。
// 打电话不做真语音：对方/机主台词都在这里排好，接通后通话界面逐句显示；来电接听、拨号呼出都用这一串。

// v1.2 信息对话串编辑：直接在「电话/信息」里选一个信息会话，一句一行排对方/机主。
// 数据仍是 state.sms 的一条条短信（mine=机主绿气泡），和事件剧本短信对话共用同一会话身份；
// 手机里仍不能打字，对话只能在这里或事件剧本里预设。
function smsConversationGroups() {
  const groups = new Map();
  (state.smsConversations || []).forEach(meta => {
    const key = smsConversationKey(meta);
    if (key && !groups.has(key)) groups.set(key, { key, label:smsDisplay(meta).name || key, items:[], meta });
  });
  (state.sms || []).forEach((m, index) => {
    const key = smsConversationKey(m);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, { key, label:smsDisplay(m).name || key, items:[], meta:null });
    groups.get(key).items.push({ m, index });
  });
  for (const g of groups.values())
    g.items.sort((a, b) => compareSmsChronological(a.m, b.m) || (b.index - a.index));
  return [...groups.values()];
}
function smsDialogueEditor() {
  state.sms ??= [];
  const groups = smsConversationGroups();
  if (!groups.length) return `<div class="ed-sec"><h3>✉️ 信息对话（对方 / 机主一句一行）</h3>
    <p class="hint">还没有信息会话。先在下面「新增信息联系人」里加一个联系人，这里就能选这个会话排对话串；也可以去「📱 手机 → 🎬 事件剧本」选「✉️ 短信对话」让它自动演。</p></div>`;
  if (!groups.some(g => g.key === edSmsConversationKey)) edSmsConversationKey = groups[0].key;
  const group = groups.find(g => g.key === edSmsConversationKey);
  const rows = group.items.map(({ m, index }, pos) => `<div class="event-step dialogue-line ${m.mine ? 'mine' : 'theirs'}">
      <span class="event-step-num" aria-hidden="true">${pos + 1}</span>
      <select class="dialogue-who" data-sms-who="${index}" aria-label="第 ${pos + 1} 句谁发的">
        <option value="them" ${m.mine ? '' : 'selected'}>对方</option>
        <option value="owner" ${m.mine ? 'selected' : ''}>机主</option>
      </select>
      <textarea class="dialogue-text" rows="1" data-bind="sms.${index}.text" aria-label="第 ${pos + 1} 句短信" placeholder="写这一句…">${esc(m.text || '')}</textarea>
      <span class="dialogue-btns">
        <button class="btn ghost small" data-ed="sms-dialogue-move" data-i="${index}" data-d="-1" aria-label="第 ${pos + 1} 句上移" title="上移">↑</button>
        <button class="btn ghost small" data-ed="sms-dialogue-move" data-i="${index}" data-d="1" aria-label="第 ${pos + 1} 句下移" title="下移">↓</button>
        <button class="btn danger small" data-ed="sms-dialogue-del" data-i="${index}" aria-label="删除第 ${pos + 1} 句" title="删除这一句">×</button>
      </span>
    </div>`).join('');
  return `<div class="ed-sec"><h3>✉️ 信息对话（对方 / 机主一句一行）</h3>
    <p class="hint">选一个信息会话，下面按顺序排对话：左边选对方/机主，中间直接写。对方是左边灰气泡，机主是右边绿气泡；手机里不能打字。想让它到时候自动一句一句出现，去「📱 手机 → 🎬 事件剧本」选「✉️ 短信对话」，选同一个人排对话串。</p>
    <label class="f"><span>选择信息会话</span><select data-sms-conversation-select>
      ${groups.map(g => `<option value="${esc(g.key)}" ${g.key === group.key ? 'selected' : ''}>${esc(g.label)}（${g.items.length}句）</option>`).join('')}
    </select></label>
    ${rows || '<p class="hint">这个联系人还没有信息，点下面加第一句。</p>'}
    <div class="row event-step-add">
      <button class="btn" data-ed="sms-dialogue-add" data-key="${esc(group.key)}" data-who="them">＋ 对方发一句</button>
      <button class="btn" data-ed="sms-dialogue-add" data-key="${esc(group.key)}" data-who="owner">＋ 机主回一句</button>
    </div></div>`;
}

function smsConversationDetailEditor() {
  state.sms ??= []; state.contacts ??= { profile:{name:'',avatar:''}, people:[] };
  const groups = smsConversationGroups();
  const contactOpts = [['', '不关联（下面手动填）'], ...(state.contacts.people || []).map(c => [c.id, c.name || c.number || '联系人'])];
  const newForm = `<div class="item"><div class="item-head"><span>新增一个信息联系人</span></div>
      <p class="hint">具体发什么信息不在这里填：这里只加联系人，加好自动跳到上面「信息对话」，在那里一句一行填。</p>
      <label class="f"><span>关联已有联系人<small class="f-hint">和电话共用同一份，选了名字/头像跟随联系人；不选就下面手动填</small></span>
        <select data-sms-new="contactId">${contactOpts.map(([v, tx]) => `<option value="${esc(v)}" ${String(edSmsNewContact.contactId) === String(v) ? 'selected' : ''}>${esc(tx)}</option>`).join('')}</select></label>
      <label class="f"><span>名字<small class="f-hint">关联了联系人可留空</small></span>
        <input data-sms-new="name" value="${esc(edSmsNewContact.name)}" placeholder="如 江语晨"></label>
      <label class="f"><span>电话号码<small class="f-hint">可留空</small></span>
        <input data-sms-new="number" value="${esc(edSmsNewContact.number)}"></label>
      <div class="f"><span>头像<small class="f-hint">留空跟随联系人头像</small></span><div class="row">
        ${edSmsNewContact.avatar ? `<img class="thumb" src="${esc(edSmsNewContact.avatar)}" alt="">` : ''}
        <input type="file" accept="image/*,.gif,.webp" data-sms-new-avatar style="flex:1"></div></div>
      <button class="btn big-add" data-ed="sms-contact-add">＋ 添加这个信息联系人</button></div>`;
  if (!groups.length) return `<div class="ed-sec"><h3>✉️ 新增信息联系人</h3>${newForm}</div>`;
  if (!groups.some(g => g.key === edSmsDetailKey)) edSmsDetailKey = groups[0].key;
  const group = groups.find(g => g.key === edSmsDetailKey);
  const head = group.items.length ? group.items[group.items.length - 1].m : group.meta;
  const disp = smsDisplay(head);
  const unread = group.items.some(x => x.m.unread);
  return `<div class="ed-sec"><h3>✉️ 新增信息联系人</h3>${newForm}
    <h4>已有信息会话详情（一个信息串一条）</h4>
    <p class="hint">下面只改已有会话的详情：关联联系人、名字、号码、头像、未读、最新一条的时间。串里的每一句不在这里改，去上面「信息对话」排。</p>
    <label class="f"><span>选择要编辑的信息会话</span><select data-sms-detail-select>
      ${groups.map(g => `<option value="${esc(g.key)}" ${g.key === group.key ? 'selected' : ''}>${esc(g.label)}（${g.items.length}句）</option>`).join('')}
    </select></label>
    <div class="item"><div class="item-head"><span>正在编辑：${esc(disp.name || group.key)}（共 ${group.items.length} 句）</span>
      <span class="row"><button class="btn danger small" data-ed="sms-conversation-del" data-key="${esc(group.key)}">删整个会话</button></span></div>
      <label class="f"><span>关联联系人<small class="f-hint">选了，名字/头像跟随联系人，改联系人这里同步；和电话共用同一份联系人</small></span>
        <select data-sms-detail="contactId">${contactOpts.map(([v, tx]) => `<option value="${esc(v)}" ${String(head.contactId || '') === String(v) ? 'selected' : ''}>${esc(tx)}</option>`).join('')}</select></label>
      <label class="f"><span>名字<small class="f-hint">信息列表和对话页顶部显示；关联了联系人可留空</small></span>
        <input data-sms-detail="name" value="${esc(head.name || '')}"></label>
      <label class="f"><span>电话号码<small class="f-hint">可留空</small></span>
        <input data-sms-detail="number" value="${esc(head.number || '')}"></label>
      <div class="f"><span>头像<small class="f-hint">留空跟随联系人头像</small></span><div class="row">
        ${disp.avatar ? `<img class="thumb" src="${esc(disp.avatar)}" alt="">` : ''}
        <input type="file" accept="image/*,.gif,.webp" data-sms-detail-avatar style="flex:1">
        ${head.avatar ? '<button class="btn ghost small" data-ed="sms-conversation-avatar-clear">清除</button>' : ''}
      </div></div>
      <label class="f f-check"><input type="checkbox" data-sms-detail="unread" ${unread ? 'checked' : ''}> <b>未读</b><small class="f-hint">信息列表左边蓝点</small></label>
      <label class="f"><span>最新一条的时间<small class="f-hint">决定这个会话在列表里排多前</small></span>
        <input type="datetime-local" data-sms-detail="time" value="${esc(String(head.time || '').slice(0, 16))}"></label>
      <p class="hint">最新一条预览（只看不改，改内容去上面「信息对话」）：${esc(head.text || '（还没有信息）')}</p>
    </div></div>`;
}

function callLinesEditor() {
  state.contacts ??= { profile:{ name:'', avatar:'' }, people:[] };
  state.incoming ??= { contactId:'', name:'', number:'', photo:'', nameColor:'#0a84ff', lineIntervalSec:3, lines:[] };
  state.incoming.lines ??= []; state.incoming.lineIntervalSec ??= 3;
  const people = state.contacts.people || [];
  const linked = state.incoming.contactId ? people.find(c => c.id === state.incoming.contactId) : null;
  const themName = linked?.name || state.incoming.name || people[0]?.name || '对方';
  const ownerName = state.contacts.profile?.name || '机主';
  const rows = state.incoming.lines.map((ln, i) => dialogueLineRow({
    index: i, who: ln.who, whoPath: `incoming.lines.${i}.who`,
    textPath: `incoming.lines.${i}.text`, movePath: 'incoming.lines',
    extraClass: 'call-ed-line', rowAttr: `data-call-line-row="${i}"`,
  })).join('');
  return `<div class="ed-sec call-ed-sec"><h3>📞 通话台词（文字模拟语音聊天）</h3>
    <div class="call-ed-intro"><b>打电话时说的话，就在这里写。</b>
      <span>不用真语音：对方说一句、机主回一句，按顺序排好。接听来电或拨号呼出后，通话界面会一句一句显示，对方在左边、机主在右边。</span></div>
    <p class="hint">一句一行：对方是「${esc(themName)}」，机主是「${esc(ownerName)}」。谁打来在下一步改。</p>
    ${rows || '<p class="call-ed-empty">还没有通话台词。点下面「＋ 对方说一句」开始写第一句。</p>'}
    <div class="row event-step-add call-ed-add">
      <button class="btn" data-ed="call-line-add" data-who="them">＋ 对方说一句</button>
      <button class="btn" data-ed="call-line-add" data-who="owner">＋ 机主说一句</button>
    </div>
    ${F('每句间隔（秒，第一句接通约 1 秒后出现）', 'incoming.lineIntervalSec', 'number')}
    <button class="btn big-add" data-ed="incoming-call">📲 现在来电试一下（滑动接听看台词）</button>
    <p class="hint">删光台词就不显示文字，通话界面回到原来的样子。</p></div>`;
}

const contactsEditor = where => Col('contacts.people', `👤 联系人（名字 / 号码 / 头像都能改；和${where}是同一份，改这里那边同步）`, [
        {k:'name',label:'名字'},{k:'number',label:'电话号码'},{k:'letter',label:'分组字母（A-Z，如 C；留空按名字首字母/井号）'},
        {render:p=>Img('头像（留空显示蓝紫渐变字头像）',p+'.avatar')}], 'contact');

/* ---------- KakaoTalk 编辑（单独设置，不和微信/信息共通；手机里不能打字） ---------- */
let edKakaoChatSel = 0;
function kakaoEditor() {
  const k = state.kakao ??= { profile:{name:'江语晨',avatar:''}, friends:[], news:[], chats:[] };
  k.friends ??= []; k.news ??= []; k.chats ??= [];
  const chatIdx = Math.min(edKakaoChatSel, Math.max(0, k.chats.length - 1));
  const chat = k.chats[chatIdx];
  const msgRows = chat ? (chat.messages || []).map((m, i) => `<div class="event-step dialogue-line ${m.who === 'owner' ? 'mine' : 'theirs'}">
      <span class="event-step-num" aria-hidden="true">${i + 1}</span>
      <select class="dialogue-who" data-bind="kakao.chats.${chatIdx}.messages.${i}.who" aria-label="第 ${i + 1} 句谁发的">
        <option value="them" ${m.who === 'owner' ? '' : 'selected'}>对方</option>
        <option value="owner" ${m.who === 'owner' ? 'selected' : ''}>机主</option></select>
      <span class="grow">
        <input data-bind="kakao.chats.${chatIdx}.messages.${i}.senderName" value="${esc(m.senderName || '')}" placeholder="发送人名字（群聊用，留空用聊天名）" style="width:100%;margin-bottom:4px">
        <textarea class="dialogue-text" rows="1" data-bind="kakao.chats.${chatIdx}.messages.${i}.text" placeholder="写这一句…">${esc(m.text || '')}</textarea>
        <span class="row"><input type="file" accept="image/*,.gif,.webp" data-img="kakao.chats.${chatIdx}.messages.${i}.image" style="flex:1">
        <input data-bind="kakao.chats.${chatIdx}.messages.${i}.time" value="${esc(m.time || '')}" placeholder="时间如 오후 12:43" style="width:110px"></span>
      </span>
      <span class="dialogue-btns">
        <button class="btn ghost small" data-ed="kakao-msg-move" data-i="${i}" data-d="-1" aria-label="上移">↑</button>
        <button class="btn ghost small" data-ed="kakao-msg-move" data-i="${i}" data-d="1" aria-label="下移">↓</button>
        <button class="btn danger small" data-ed="kakao-msg-del" data-i="${i}" aria-label="删除这一句">×</button>
      </span></div>`).join('') : '';
  return `<div class="ed-sec"><h3>💬 KakaoTalk 资料（本 App 单独设置）</h3>
      ${F('名字（친구页顶部）', 'kakao.profile.name')}${Img('头像', 'kakao.profile.avatar')}
      ${F('横幅标题', 'kakao.bannerTitle')}${F('横幅小字', 'kakao.bannerSub')}
      <p class="hint">底栏 오픈채팅/쇼핑/더보기只做装饰，不能点；친구/소식/채팅可以点。手机里不能打字，对话都在这里排。</p></div>`
    + Col('kakao.friends', '👥 好友（친구页）', [
        {k:'name',label:'名字'},{render:p=>Img('头像',p+'.avatar')},{k:'status',label:'状态小字（可留空）'},
        {k:'updated',label:'在「업데이트한 친구」横排里',type:'checkbox'},
        {k:'birthday',label:'今天生日（생일인 친구）',type:'checkbox'}], 'kakaoFriend', '', '好友')
    + Col('kakao.chats', '💬 聊天（채팅列表，一条一个聊天室）', [
        {k:'name',label:'聊天名字'},{render:p=>Img('头像',p+'.avatar')},
        {k:'memberCount',label:'人数（群聊名字后数字，留空不显示）'},
        {k:'unread',label:'未读数（红点数字，0 不显示）',type:'number'},
        {k:'pinned',label:'置顶',type:'checkbox'},{k:'time',label:'列表时间',type:'datetime'}], 'kakaoChat', '', '聊天')
    + `<div class="ed-sec"><h3>💬 聊天室对话（对方 / 机主一句一行）</h3>
      ${k.chats.length ? `<label class="f"><span>选择聊天室</span><select data-kakao-chat-select>
        ${k.chats.map((c, i) => `<option value="${i}" ${i === chatIdx ? 'selected' : ''}>${esc(c.name || '没名字')}（${(c.messages || []).length}句）</option>`).join('')}
        </select></label>${msgRows || '<p class="hint">还没有消息，点下面加一句。</p>'}
        <div class="row event-step-add">
          <button class="btn" data-ed="kakao-msg-add" data-who="them">＋ 对方发一句</button>
          <button class="btn" data-ed="kakao-msg-add" data-who="owner">＋ 机主回一句</button></div>`
      : '<p class="hint">先在上面加一个聊天，这里就能排对话。</p>'}</div>`
    + Col('kakao.news', '📰 소식（好友动态）', [
        {k:'name',label:'名字'},{render:p=>Img('头像',p+'.avatar')},{k:'text',label:'内容',type:'textarea'},
        {render:p=>Img('图片',p+'.image')},{k:'likes',label:'点赞数（爱心旁，留空不显示）'},{k:'comments',label:'评论数（评论图标旁，留空不显示）'},
        {k:'time',label:'时间',type:'datetime'}], 'kakaoNews', '', '动态');
}

/* ---------- Weverse 编辑（单独设置；Shop/DM/More 只做装饰） ---------- */
function weverseEditor() {
  const w = state.weverse ??= { profile:{name:'江语晨',avatar:''}, communities:[], banner:{}, dmCards:[], live:[], artistPage:{artists:[],posts:[]} };
  w.communities ??= []; w.dmCards ??= []; w.live ??= []; w.banner ??= {};
  const ap = w.artistPage ??= { artists:[], posts:[] }; ap.artists ??= []; ap.posts ??= [];
  return `<div class="ed-sec"><h3>🌐 Weverse 资料（本 App 单独设置）</h3>
      ${F('名字', 'weverse.profile.name')}${Img('头像', 'weverse.profile.avatar')}
      <p class="hint">底栏 Shop/DM/More 只做装饰，不能点；Home 和社区可以点进艺人页。</p></div>`
    + Col('weverse.communities', '🏠 社区（Home 顶部横排，点进艺人页）', [
        {k:'name',label:'社区名'},{render:p=>Img('图标',p+'.icon')},
        {k:'color',label:'没图标时底色 / 艺人页顶色',type:'color'}], 'wvCommunity', '', '社区')
    + `<div class="ed-sec"><h3>🎨 Home 横幅</h3>
      ${F('小标签（如 Weverse）', 'weverse.banner.tag')}${F('大标题', 'weverse.banner.title')}
      ${F('副标题', 'weverse.banner.sub')}${Img('背景图（留空用下面颜色）', 'weverse.banner.image')}
      ${F('背景色（没图时）', 'weverse.banner.color', 'color')}
      ${F('DM 区标题', 'weverse.dmTitle')}${F('直播区标题', 'weverse.liveTitle')}</div>`
    + Col('weverse.dmCards', '➤ DM 卡片（Now on Weverse DM）', [
        {k:'title',label:'标题'},{k:'sub',label:'小字'},{render:p=>Img('图片',p+'.image')}], 'wvCard', '', '卡片')
    + Col('weverse.live', '🔴 直播卡片（On LIVE）', [
        {k:'title',label:'标题'},{k:'artist',label:'艺人'},{render:p=>Img('封面',p+'.image')}], 'wvLive', '', '直播')
    + `<div class="ed-sec"><h3>⭐ 艺人社区页</h3>
      ${F('社区名（留空用点进来的社区名）', 'weverse.artistPage.community')}
      ${F('顶部颜色', 'weverse.artistPage.color', 'color')}
      <p class="hint">Feed/Media/LIVE 只做装饰，Artist 是当前页；粉丝信那一行是样子。</p></div>`
    + Col('weverse.artistPage.artists', '⭐ 艺人卡（横排）', [
        {k:'name',label:'艺人名'},{render:p=>Img('头像（圆）',p+'.avatar')},{render:p=>Img('卡片图',p+'.cover')}], 'wvArtist', '', '艺人')
    + Col('weverse.artistPage.posts', '💜 艺人帖子（紫色气泡）', [
        {k:'name',label:'艺人名'},{render:p=>Img('头像',p+'.avatar')},{k:'text',label:'内容',type:'textarea'},
        {render:p=>Img('图片',p+'.image')},{k:'dateLabel',label:'左边日期（如 15 SEP）'},
        {k:'time',label:'气泡里时间（如 09.15. 15:53）'},{k:'likes',label:'点赞数（如 10K+）'},{k:'comments',label:'评论数（评论图标旁，留空不显示）'}], 'wvPost', '', '帖子');
}

function contentTab() {
  const opts = [['instagram','Instagram'],['threads','Threads'],['weibo','微博'],['xhs','小红书'],['douyin','抖音'],['bubble','Bubble'],
    ['qqmusic','QQ音乐'],['applemusic','Apple Music'],['meituan','美团外卖'],['alipay','支付宝'],
    ['weather','天气'],['map','地图'],['camera','相机'],['photos','照片'],['notes','备忘录'],['meitu','美图秀秀'],
    ['video','哔哩哔哩/YouTube'],['kakaotalk','KakaoTalk'],['weverse','Weverse'],['x','X'],['calls','电话（通话台词/联系人/通话记录）'],['sms','信息（短信对话/联系人）'],['settings','设置'],['safari','Safari']];
  let body = '';
  if (contentApp === 'kakaotalk') body = kakaoEditor();
  else if (contentApp === 'weverse') body = weverseEditor();
  else if (contentApp === 'x') { state.x ??= { profile:{name:'江语晨',handle:'',avatar:''}, posts:[] };
    state.x.posts ??= []; body =
    `<div class="ed-sec"><h3>𝕏 X 资料（本 App 单独设置）</h3>
      ${F('名字', 'x.profile.name')}${F('账号 @', 'x.profile.handle')}${Img('头像（左上角）', 'x.profile.avatar')}
      ${F('通知红点数字（留空不显示）', 'x.notifBadge')}
      <p class="hint">为你推荐/正在关注可以切换；底栏搜索、通知、私信和蓝色＋只做装饰，手机里不能发帖。</p></div>`
    + Col('x.posts', '𝕏 帖子', [
        {k:'name',label:'名字'},{k:'handle',label:'账号 @（不用打@）'},{render:p=>Img('头像',p+'.avatar')},
        {k:'verified',label:'蓝标认证',type:'checkbox'},
        {render:p=>Sel('出现在',p+'.feed',[['both','两个页都显示'],['foryou','只在为你推荐'],['following','只在正在关注']])},
        {k:'text',label:'内容',type:'textarea'},{k:'link',label:'蓝色链接文字（可留空）'},
        {render:p=>Img('图片/GIF',p+'.image')},{k:'isGif',label:'图片左下角显示 GIF 角标',type:'checkbox'},
        {k:'timeLabel',label:'时间文字（如 6小时）'},{k:'replies',label:'回复数'},{k:'reposts',label:'转发数（转发图标旁，留空不显示）'},
        {k:'likes',label:'点赞数（爱心旁，留空不显示）'},{k:'views',label:'浏览数（如 38万）'}], 'xPost', '', '帖子'); }
  else if (contentApp === 'bubble') body = bubbleEditor();
  else if (contentApp === 'instagram') body = instagramEditor();
  else if (contentApp === 'threads') body = socialEditor('threads',
    [{k:'name',label:'名字（我的页大粗体）'},{k:'username',label:'用户名（帖子头/发帖行）'},{k:'avatar',label:'头像（底栏「我」也用这个）',img:1},{k:'bio',label:'简介',type:'textarea'},{k:'verified',label:'蓝V认证（用户名后蓝色徽章）',type:'checkbox'},{k:'followers',label:'粉丝数（Threads 自己的，留空按其他人数量，不继承微博）'},{k:'views',label:'近期浏览（粉丝旁，留空不显示）'},{k:'hot',label:'时下热搜（一行一条，留空只显示黄标）',type:'textarea'}],
    [{k:'text',label:'内容',type:'textarea'},{k:'likes',label:'点赞数（爱心旁）'},{k:'replies',label:'回复数（气泡旁）'},{k:'shares',label:'转发数（双箭头旁）'},{k:'sends',label:'分享数（纸飞机旁）'},{k:'dashed',label:'虚线气泡（勾选才显示虚线框，不勾是普通串文）',type:'checkbox'},{k:'views',label:'浏览数（详情顶栏，留空不显示）'},{k:'quoteName',label:'引用卡名字（留空不显示引用卡）'},{k:'quoteText',label:'引用卡内容',type:'textarea'},{k:'quoteImage',label:'引用卡图片',img:1}]);
  else if (contentApp === 'weibo') body = socialEditor('weibo',
    [{k:'name',label:'名字'},{k:'avatar',label:'头像',img:1},{k:'cover',label:'主页封面',img:1},{k:'redV',label:'红V（头像右下红底黄边V）',type:'checkbox'},{k:'gender',label:'性别标（填 女 显示粉色♀，填 男 显示蓝色♂，留空不显示）'},{k:'svip',label:'SVIP金徽章（名字后）',type:'checkbox'},{k:'svipLevel',label:'SVIP等级（数字，如 5）'},{k:'verified',label:'认证说明（盾牌行，如 歌手、演员）'},{k:'vIndex',label:'橙胶囊一（如 V指数 文娱 71.29分，留空不显示）'},{k:'fieldTag',label:'橙胶囊二（如 音乐领域 互动数飙升，留空不显示）'},{k:'chaohuaSub',label:'超话卡小字（如 1.6万生姜茶）'},{k:'chaohuaImg',label:'超话卡图片',img:1},{k:'liveSub',label:'直播卡小字（留空显示查看精彩回放）'},{k:'bio',label:'简介',type:'textarea'},{k:'ip',label:'IP 属地（如 上海，留空不显示）'},{k:'email',label:'邮箱（主页灰字，留空不显示）'},{k:'friendsCount',label:'好友数（主页橙色数字，留空不显示）'},{k:'followDays',label:'关注天数（主页橙色数字）'},{k:'followers',label:'粉丝数'},{k:'following',label:'关注数'},{k:'postsCount',label:'微博数'},{k:'visitors',label:'访客数（我页）'},{k:'repostLike',label:'转评赞（主页）'},{k:'hotsearch',label:'热搜词条（一行一条，末尾加 热/新/娱）',type:'textarea'},{k:'videoBadge',label:'底栏视频红徽数字'},{k:'msgBadge',label:'底栏消息红徽数字'}],
    [{k:'text',label:'内容',type:'textarea'},{k:'reposts',label:'转发数（转发图标旁，留空不显示）'},{k:'comments',label:'评论数（评论图标旁，留空不显示）'},{k:'likes',label:'赞数'}]);
  else if (contentApp === 'xhs') body = socialEditor('xhs',
    [{k:'name',label:'名字（我页大粗体）'},{k:'avatar',label:'头像',img:1},{k:'cover',label:'主页封面（深色大图）',img:1},{k:'bio',label:'简介',type:'textarea'},{k:'xhsId',label:'小红书号'},{k:'ip',label:'IP属地'},{k:'certified',label:'认证说明（红勾旁）'},{k:'following',label:'关注数'},{k:'followers',label:'粉丝数'},{k:'likesCollect',label:'获赞与收藏'},{k:'nearby',label:'首页第三个页签地名（留空显示「附近」）'},{k:'followBadge',label:'关注红徽数字（留空不显示）'},{k:'msgBadge',label:'底栏消息红徽数字（留空不显示）'}],
    [{k:'title',label:'标题（卡片粗体/详情大标题）'},{k:'text',label:'正文（话题写 #话题 会变蓝）',type:'textarea'},{k:'likes',label:'点赞数（爱心旁）'},{k:'collects',label:'收藏数（详情星星旁）'},{k:'comments',label:'评论数（留空按评论条数）'},{k:'views',label:'浏览数（我页卡片眼睛旁）'},{k:'collection',label:'合集胶囊（详情，留空不显示）'},{k:'group',label:'群聊胶囊（详情，留空不显示）'},{k:'video',label:'视频笔记（封面右上播放角标）',type:'checkbox'},{k:'pinned',label:'置顶（我页卡片标记）',type:'checkbox'}]);
  else if (contentApp === 'douyin') body = socialEditor('douyin',
    [{k:'cover',label:'主页背景图（我页顶部大图）',img:1},{k:'avatar',label:'头像（圆头像）',img:1},{k:'name',label:'名字'},{k:'douyinId',label:'抖音号（名字下面）'},{k:'certified',label:'认证（黄V旁，如 歌手，留空不显示）'},{k:'bio',label:'简介',type:'textarea'},
     {k:'tags',label:'标签（逗号分隔，留空显示添加标签）'},{k:'likes',label:'获赞数'},{k:'mutual',label:'互关数'},{k:'following',label:'关注数'},{k:'followers',label:'粉丝数'},
     {k:'msgBadge',label:'底栏消息红徽数字（留空不显示）'}],
    [{render:pp=>Img('作品视频 / 图片（推荐流全屏显示，视频自动循环）',pp+'.media','image/*,.gif,.webp,video/*')},
     {k:'text',label:'文案（左下 @名字 下面，话题写 #话题）',type:'textarea'},{k:'views',label:'播放数（我页作品左下）'},
     {k:'likes',label:'点赞数（右栏爱心旁，他主页作品左下也显示）'},{k:'comments',label:'评论数（右栏气泡旁）'},{k:'saves',label:'收藏数（右栏星星旁）'},{k:'shares',label:'分享数（右栏箭头旁）'},{k:'pinned',label:'置顶（他主页作品左上黄标，排在前面）',type:'checkbox'}]);
  else if (contentApp === 'qqmusic') body =
    `<div class="ed-sec"><h3>QQ音乐资料（本 App 单独设置，不影响其他 App）</h3>${F('名字（会员卡上）','music.qq.name')}${Img('头像','music.qq.avatar')}${F('搜索框提示文字','music.qq.searchHint')}${F('收藏下面数字（留空自动数收藏歌曲）','music.qq.favCount')}${F('本地下面文字（如 历史 66，留空不显示）','music.qq.localCount')}${F('有声下面文字','music.qq.audioText')}${F('已购下面文字（留空不显示）','music.qq.boughtCount')}${F('自建歌单数量','music.qq.playlistCount')}${F('收藏歌单数量','music.qq.favPlaylistCount')}<p class="hint">收藏、已播歌曲、歌单「我喜欢」都能点进去看歌曲列表；本地/有声/已购只做装饰。添加的歌曲默认都在已播和我喜欢里，下面每首歌可以勾选改归属。新建/导入歌单在手机里只是样子，歌曲用下面搜歌添加，或手动添加。</p></div>`
    + songSearchBox('qq', 'QQ音乐')
    + Col('music.qq.songs', '🎧 歌曲（点歌曲/播放条打开播放页，本地音频可完整播放）', [
        {k:'title',label:'歌名（播放页大标题）'},{k:'artist',label:'歌手名字（播放页歌名下）'},
        {k:'duration',label:'⏱ 歌曲时长（分钟:秒，如 3:08，播放页进度条右边显示这个；搜歌自动填，也能自己改）',placeholder:'如 3:08'},
        {k:'likes',label:'红心数（播放页右上红心旁，如 3w+，每首歌单独对应；最近播放右边也显示这个，留空只显示红心不带数）'},
        {render:p=>Img('封面（播放页黑胶唱片中间）',p+'.cover')},
        {render:p=>Img('歌手头像（可选）',p+'.artistAvatar')},{k:'album',label:'专辑（最近播放专辑卡）'},
        {render:p=>Img('音频文件 MP3/M4A/FLAC（上传自动同步歌名/歌手/专辑/封面/时长；搜歌带的是30秒试听）',p+'.audio','audio/*')},
        {k:'played',label:'在已播歌曲里（最近播放）',type:'checkbox'},{k:'liked',label:'在歌单「我喜欢」里',type:'checkbox'},{k:'fav',label:'收藏（我的收藏）',type:'checkbox'},
        {k:'vip',label:'VIP标记（播放页歌手旁标签和播放条）',type:'checkbox'},{k:'artistVerified',label:'歌手绿勾',type:'checkbox'},
        {k:'plays',label:'耳机数（播放页歌手旁标签，留空不显示）'},
        {k:'listening',label:'在听人数（播放页歌手旁，如 13人在听，留空不显示）'},
        {k:'credits',label:'词曲（播放页歌手下面一行，如 词：xx / 曲：xx / 编曲：xx，留空不显示）'},
        {k:'comments',label:'评论数（播放页评论图标旁，留空不显示）'},
        ], 'song', edSongTagStatus.qq ? `<p class="hint">${esc(edSongTagStatus.qq)}</p>` : '');
  else if (contentApp === 'applemusic') body = (() => {
    const a = state.music.apple;
    a.discover ??= { section1:'热播金曲：国语流行', cardLabel:'专属精选', cardTitle:'', cardSub:'', cardCover:'', section2:'2026 热门歌曲', cards:[] };
    a.radio ??= { section1:'推荐电台', cardLabel:'专属精选', cardTitle:'', cardSub:'', cardCover:'', section2:'新近内容', items:[] };
    a.discover.cards ??= []; a.radio.items ??= [];
    const songOpts = [['', '不关联（下面手动填）'], ...(a.songs || []).map(sg => [sg.id, sg.title || '没歌名'])];
    const cardFields = [
      {render:p=>Sel('关联歌曲（选了，留空的标题/小字/封面跟随这首歌，点卡片打开播放；不选就纯手动）', p+'.songId', songOpts)},
      {k:'title',label:'标题（留空跟随关联歌曲歌名）'},{k:'sub',label:'小字（歌手等，留空跟随关联歌曲）'},
      {render:p=>Img('封面（留空跟随关联歌曲封面）', p+'.cover')},
    ];
    const pageSec = (key, name, d1, d2) => `<div class="ed-sec"><h3>🧭 ${name}页（手机里点底栏「${name}」看到的）</h3>
      <p class="hint">大卡留空就跟随上面的主页大卡，填了只改${name}页这一张，不影响主页和另一页。</p>
      ${F(`第一区标题（如 ${d1}）`, `music.apple.${key}.section1`)}
      ${F('大卡小标签（如 专属精选，留空不显示）', `music.apple.${key}.cardLabel`)}
      ${F('大卡标题（留空跟随主页大卡）', `music.apple.${key}.cardTitle`)}
      ${F('大卡副标题（留空跟随主页大卡）', `music.apple.${key}.cardSub`)}
      ${Img('大卡封面（留空跟随主页大卡封面）', `music.apple.${key}.cardCover`)}
      ${F(`第二区标题（如 ${d2}）`, `music.apple.${key}.section2`)}</div>`;
    return `<div class="ed-sec"><h3>Apple Music 资料（本 App 单独设置，不影响其他 App）</h3>${F('名字（右上字头像）','music.apple.name')}${Img('头像','music.apple.avatar')}${F('主页大卡标题（专属精选第一张）','music.apple.featuredTitle')}${F('主页大卡副标题','music.apple.featuredArtist')}${Img('主页大卡封面','music.apple.featuredCover')}<p class="hint">歌曲用下面搜歌添加，或手动添加：封面、歌名、歌手都能改；资料库点「歌曲」进歌曲列表。私人歌单不预填。</p></div>`
    + songSearchBox('apple', 'Apple Music')
    + Col('music.apple.songs', '🎶 歌曲（点歌曲/迷你播放器打开播放页）', [
        {k:'title',label:'歌名（播放页大标题）'},{k:'artist',label:'歌手名字（播放页歌名下）'},
        {k:'duration',label:'⏱ 歌曲时长（分钟:秒，如 2:57，播放页进度条右边显示这个；搜歌自动填，也能自己改）',placeholder:'如 2:57'},
        {render:p=>Img('封面（播放页大封面）',p+'.cover')},
        {render:p=>Img('歌手头像（可选）',p+'.artistAvatar')},{k:'album',label:'专辑'},
        {render:p=>Img('音频文件 MP3/M4A/FLAC（上传自动同步歌名/歌手/专辑/封面/时长；搜歌带的是30秒试听）',p+'.audio','audio/*')},
        {k:'starred',label:'星标（播放页歌名右边星星亮起）',type:'checkbox'},
        ], 'song', edSongTagStatus.apple ? `<p class="hint">${esc(edSongTagStatus.apple)}</p>` : '')
    + pageSec('discover', '新发现', '热播金曲：国语流行', '2026 热门歌曲')
    + Col('music.apple.discover.cards', '🧭 新发现小卡（第二区横排卡片，一张一张加；一张都不加就自动显示歌曲）', cardFields, 'amCard', '', '小卡')
    + pageSec('radio', '广播', '推荐电台', '新近内容')
    + Col('music.apple.radio.items', '📻 广播条目（第二区列表，一条一条加；一条都不加就自动显示歌曲）', cardFields, 'amCard', '', '条目');
  })();
  else if (contentApp === 'meituan') body =
    `<div class="ed-sec"><h3>🛵 美团外卖</h3>${F('左上方收货地址（留空显示「选择收货地址」）','meituan.address')}${F('搜索框提示文字','meituan.searchHint')}
     <p class="hint">六个分类（美食/甜点饮品/超市便利/蔬菜水果抽免单/看病买药/夜宵）和底栏（首页/神券/订单/我的）只做装饰，不能点。商家列表第一家显示为大图推荐卡，其余在「附近商家」里；勾「常点」会在店名旁显示橙色常点标。</p></div>`
    + Col('meituan.shops', '🍔 商家（可添加 / 编辑 / 删除）', [
        {k:'name',label:'店名'},{render:p=>Img('商家图',p+'.image')},
        {k:'rating',label:'评分（如 4.5，橙色显示）'},{k:'monthly',label:'月售（如 1000+）'},
        {k:'kitchen',label:'堂食/明厨说明（如 堂食店·无明厨亮灶）'},{k:'delivery',label:'配送标（如 美团快送/美团专送）'},
        {k:'minOrder',label:'起送价（如 15）'},{k:'fee',label:'配送费（如 免配送费 / 配送 约¥4）'},
        {k:'distance',label:'距离（如 3.5km）'},{k:'time',label:'配送时间（如 25-30分钟）'},
        {k:'tags',label:'标签（逗号分隔，如 126 位当地人常点，当地特色商家）'},
        {k:'coupon',label:'神券（如 满35减11.5 | 满45减14.5，留空不显示）'},
        {k:'couponExtra',label:'神券旁小券（如 领2元券 / 新客减2，留空不显示）'},
        {k:'badge',label:'图片角标（如 品质优选 / 人气好店，留空不显示）'},
        {k:'recommend',label:'推荐理由（只有第一家大图卡显示）'},
        {k:'hot',label:'常点标记（店名旁橙色「常点」）',type:'checkbox'}], 'shop');
  else if (contentApp === 'alipay') body =
    `<div class="ed-sec"><h3>💙 支付宝（本 App 单独设置，不影响其他 App）</h3>${F('名字','alipay.name')}${Img('头像','alipay.avatar')}${F('余额','alipay.balance')}</div>`
    + Col('alipay.bills', '🧾 账单（对方名字 / 头像都能改）', [{k:'title',label:'标题（对方名字）'},{render:p=>Img('对方头像（可选）',p+'.avatar')},{k:'amount',label:'金额'},{k:'time',label:'日期',type:'date'}], 'bill');
  else if (contentApp === 'weather') body = `<div class="ed-sec"><h3>☀️ 天气（手动填写）</h3>
    ${F('城市','weather.city')}${F('温度','weather.temp')}${F('天气','weather.cond')}${F('最高','weather.hi')}${F('最低','weather.lo')}${F('AQI（地图徽标）','weather.aqi')}${F('说明','weather.note','textarea')}${weatherRowsHTML('hourly')}${weatherRowsHTML('daily')}<p class=\"hint\">默认值为 2026-12-23 查到的上海天气，可改。这里改城市、温度、天气、最高/最低，锁屏天气组件会同步显示同一份。</p></div>`;
  else if (contentApp === 'map') body = `<div class="ed-sec"><h3>🗺️ 地图（Apple 地图 · 上海外滩）</h3><p class="hint">底图默认照截图的外滩地图；下面地点和最近搜索都能改，改完手机里马上变。搜索框只是样子，手机里不能打字；点底部拖动条可以展开/收起面板。</p>${Img('地图底图（默认上海外滩）','map.image')}${Img('搜索框旁头像','map.avatar')}<h4>地点（四个大圆图标）</h4>${F('第一个名字（如 家）','map.homeName')}${F('第一个下面小字（如 添加）','map.homeSub')}${F('第二个名字（如 工作）','map.workName')}${F('第二个下面小字（如 添加）','map.workSub')}${F('大楼图标名字','map.placeName')}${F('大楼图标下面距离（如 1公里）','map.placeDist')}${F('加号下面名字（如 添加）','map.addName')}<h4>最近搜索</h4>${F('最近搜索名字','map.recentName')}${F('最近搜索地址/城市','map.recentAddr')}</div>`;
  else if (contentApp === 'camera') body = `<div class="ed-sec"><h3>📸 相机取景</h3>${Img('取景图 / GIF / Live 小循环（相机取景）','camera.image','image/*,.gif,.webp,video/*')}${F('提示文字','camera.note')}</div>`;
  else if (contentApp === 'photos') body = photosEditor();
  else if (contentApp === 'notes') body = Col('notes', '📝 备忘录',
    [{k:'title',label:'标题'},{k:'text',label:'内容',type:'textarea'},{k:'time',label:'日期',type:'date'}], 'note');
  else if (contentApp === 'meitu') body = `<div class="ed-sec"><h3>💄 美图秀秀</h3>${Imgs('导入取景图池（可多选，打开时随机显示一张；视频/GIF也可）','meitu.images','image/*,.gif,.webp,video/*')}</div>`;
  else if (contentApp === 'video') { state.video.youtubeProfile ??= { name:'', handle:'', avatar:'', color:'#f2a7bb' };
    (state.video.youtube || []).forEach(v => { v.duration ??= ''; v.history ??= true; v.liked ??= false; }); body =
    `<div class="ed-sec"><h3>▶️ YouTube 机主资料</h3><p class="hint">只影响 YouTube「我」页和底栏头像，不影响其他 App。截图里的私人账号不预填。</p>
      ${F('名字（我页显示）','video.youtubeProfile.name')}${F('频道 handle（名字下面，可留空）','video.youtubeProfile.handle')}
      ${Img('头像（我页和底栏显示）','video.youtubeProfile.avatar')}${F('头像底色（没头像时）','video.youtubeProfile.color','color')}</div>`
    + Col('video.youtube', '▶️ YouTube 视频（首页 / 历史记录显示）', [
      {k:'title',label:'视频名'}, {k:'author',label:'频道名字'},
      {render:p=>Img('视频图片（封面）',p+'.cover')}, {k:'duration',label:'时长（如 2:20）'},
      {render:p=>Img('频道头像',p+'.avatar')}, {k:'views',label:'播放量（如 12万次观看）'},
      {k:'time',label:'日期',type:'date'},
      {k:'history',label:'放进历史记录（我页横排显示）',type:'checkbox'},
      {k:'liked',label:'赞过的视频（媒体库显示）',type:'checkbox'}], 'video')
    + Col('video.bilibili', '📺 哔哩哔哩视频（UP主名字 / 头像都能改）', [{k:'title',label:'标题'},{k:'author',label:'UP主名字'},{render:p=>Img('UP主头像',p+'.avatar')},{render:p=>Img('封面',p+'.cover')},{k:'views',label:'播放量'},{k:'time',label:'日期',type:'date'}], 'video'); }
  else if (contentApp === 'calls') { state.contacts ??= { profile:{name:'',avatar:''}, people:[] };
    state.incoming ??= { contactId:'', name:'', number:'', photo:'', nameColor:'#0a84ff', lineIntervalSec:3, lines:[] };
    state.incoming.lines ??= []; state.incoming.lineIntervalSec ??= 3; body =
    callLinesEditor()
    + `<div class="ed-sec"><h3>📲 来电（谁打来）</h3><p class="hint">选一个电话联系人：来电名字、号码和全屏照片跟着这个联系人走，改联系人就来电一起变。选「单独编辑」就用下面自己填的名字和照片，不影响联系人。点按钮手机立刻来电，滑动接听进通话中。</p>
     ${Sel('来电人（联动电话联系人）','incoming.contactId',[['','单独编辑（下面填名字照片）'], ...(state.contacts.people || []).map(c => [c.id, c.name || c.number || '联系人'])])}
     ${F('单独编辑名字（选了联系人时不用填）','incoming.name')}${F('单独编辑号码（可留空）','incoming.number')}
     ${Img('单独编辑全屏照片（来电背景，选了联系人时用联系人头像）','incoming.photo')}
     ${F('名字颜色（来电大名）','incoming.nameColor','color')}
     <button class="btn big-add" data-ed="incoming-call">📲 现在来电（手机上滑动接听）</button></div>`
    + `<div class="ed-sec"><h3>📇 我的名片（通讯录顶部）</h3><p class="hint">联系人和「信息」共用同一份：在这里加/改的人，信息那边同步出现；不进微信/其他 App。截图私人号码和联系人不预填，都在这里自己加。</p>
     ${F('我的名字','contacts.profile.name')}${Img('我的头像','contacts.profile.avatar')}</div>`
    + contactsEditor('信息')
    + Col('calls', '📞 通话记录（名字 / 号码 / 头像都能改）', [
        {k:'name',label:'名字（没名字就填号码，显示在第一行）'},{k:'number',label:'电话号码（可留空）'},
        {render:p=>Img('头像（留空显示蓝紫渐变人形）',p+'.avatar')},
        {render:p=>Sel('类型（未接显示红色）',p+'.kind',[['呼入','呼入'],['呼出','呼出'],['未接','未接']])},
        {k:'location',label:'归属地（灰字，如 上海；留空显示类型）'},{k:'time',label:'时间',type:'datetime'}], 'call'); }
  else if (contentApp === 'sms') { state.contacts ??= { profile:{name:'',avatar:''}, people:[] };
    body = contactsEditor('电话')
    + smsDialogueEditor()
    + smsConversationDetailEditor(); }
  else if (contentApp === 'settings') body =
    `<div class="ed-sec"><h3>⚙️ 设置（顶部机主卡）</h3><p class="hint">设置单独设置：这里的名字和头像只影响设置页，不影响其他 App；Wi-Fi 名字留空就不显示。</p>
     ${F('设置里的名字（只影响设置页）','settings.name')}${Img('设置里的头像（只影响设置页）','settings.avatar')}
     ${F('无线局域网名称（设置里显示）','phone.wifiName')}${F('运营商（锁屏左上角）','phone.carrier')}</div>`;
  else if (contentApp === 'safari') { state.safari ??= { bookmarks:[], readingList:[] };
    state.safari.bookmarks ??= []; state.safari.readingList ??= []; body =
    `<div class="ed-sec"><h3>🧭 Safari 起始页</h3>
      ${Img('背景图（留空用粉紫渐变）', 'safari.bgImage')}
      <p class="hint">个人收藏和阅读列表在下面加；手机里点收藏不会真的跳出去，底部搜索栏只是样子，不能打字。</p></div>`
    + Col('safari.bookmarks', '👤 个人收藏（起始页四列图标）', [
        {k:'title',label:'名字'},{render:p=>Img('图标（可选）',p+'.icon')},
        {k:'letter',label:'没图标时显示的字母（留空用名字第一个字）'},
        {k:'color',label:'没图标时底色',type:'color'},{k:'url',label:'网址（只记录，不跳转）'}], 'bookmark', '', '收藏')
    + Col('safari.readingList', '📖 阅读列表（大卡片）', [
        {k:'title',label:'标题'},{k:'sub',label:'小字摘要'},{k:'site',label:'网站（如 zhihu.com）'},
        {render:p=>Img('图标（可选）',p+'.icon')},
        {k:'letter',label:'没图标时显示的字母'},{k:'color',label:'没图标时底色',type:'color'}], 'reading', '', '阅读条目'); }
  const appName = (opts.find(([v]) => v === contentApp) || [])[1] || '';
  return `<div class="ed-sec"><h3>先选要编辑哪个应用</h3><p class="hint">选好 App，下面按 1 机主资料 → 2 其他人 → 3 帖子/内容 一步步来，一次只展开一步。每个 App 单独设置，图片都在这里上传。</p>
    <label class="f"><span>App</span><select id="contentAppSel">
    ${opts.map(([v,t]) => `<option value="${v}" ${v === contentApp ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <p class="hint">现在在改：<b>${esc(appName)}</b>，改完去手机打开 ${esc(appName)} 看。</p></div>` + wrapSteps(body, 'content-' + contentApp);
}

let storageInfoAt = 0;
function fillStorageInfo() {
  const el = document.getElementById('storageInfo');
  if (!el || typeof storageEstimate !== 'function') return;
  if (Date.now() - storageInfoAt < 3000 && el.dataset.done) return;
  storageInfoAt = Date.now();
  storageEstimate().then(info => {
    const el2 = document.getElementById('storageInfo');
    if (!el2) return;
    el2.dataset.done = '1';
    const fmt = n => n == null ? '未知' : n >= 1073741824 ? (n / 1073741824).toFixed(1) + ' GB' : (n / 1048576).toFixed(1) + ' MB';
    el2.textContent = info.mode === 'indexeddb'
      ? `存储方式：大容量（IndexedDB）· 浏览器估算已用 ${fmt(info.usage)} / 可用约 ${fmt(info.quota)}`
      : info.mode === 'localstorage'
        ? '存储方式：浏览器不支持大容量存储，已退回旧方式（约 10MB），本地音乐/大图容易存不下，请勤导出备份。'
        : '存储方式：正在确认…';
  }).catch(() => {});
}
function backupTab() {
  setTimeout(fillStorageInfo, 0);
  return `<div class="ed-sec"><h3>三步上手</h3><p class="hint">📱 手机改机主和锁屏 · 💬 微信改聊天朋友圈 · 🧩 应用管理已安装应用 · 📝 内容选 App 改帖子。所有修改自动保存，下次打开还是这台手机。</p></div><div class="ed-sec"><h3>备份</h3>
    <p class="hint">数据存在这个浏览器的大容量存储（IndexedDB）里，照片、本地音乐、GIF 都放得下。换电脑/浏览器前先导出，到了新环境再导入。<br>
    和 Muse 里的编辑器空间不自动同步：空间里填的内容要先在那边导出备份，再导入这里（格式不同的话把文件发给我转换）。</p>
    <p class="hint" id="storageInfo">正在看存储空间…</p>
    <div class="row"><button class="btn" data-ed="export">⬇ 导出备份文件</button>
    <label class="btn ghost" style="display:inline-block">⬆ 导入备份恢复<input type="file" accept=".json,application/json" data-import hidden></label></div>
    <h4>重新开始</h4>
    <button class="btn danger" data-ed="reset">清空，回到模板手机</button></div>
  <div class="ed-sec"><h3>🎮 导出只玩版（给别人玩）</h3>
    <p class="hint">导出一个单独的 HTML 文件：只有模拟手机、没有编辑器，你现在填的内容（聊天/帖子/歌曲/照片等）都内嵌在文件里，别人打开就能玩，改不了你的内容。图标、字体、壁纸也都打包进去了，不用带其他文件；搜歌封面/试听这类联网内容打开时需要联网。</p>
    <div class="row"><button class="btn" data-ed="export-play-immersive">⬇ 沉浸式导出（铺满屏幕、无黑边）</button>
    <button class="btn ghost" data-ed="export-play-framed">⬇ 黑边框导出（整机等比、带手机框）</button></div>
    <p class="hint">沉浸式：手机浏览器打开铺满整个屏幕，像真手机一样，推荐发给别人玩。黑边框：整个模拟手机等比缩小居中，周围深色留白，界面比例和电脑上看的一模一样。</p>
    <p class="hint">放上 GitHub Pages：① 在 GitHub 新建一个仓库（Public）；② 把导出的 <b>phone-play.html</b> 上传到仓库，并改名为 <b>index.html</b>；③ 仓库 Settings → Pages → Source 选 Deploy from a branch，分支选 main / (root)，保存；④ 等一两分钟，打开 https://你的用户名.github.io/仓库名/ 就能玩，把这个链接发给别人。之后内容更新了，重新导出、覆盖上传 index.html 即可。</p></div>`;
}



/* ---------- 桌面分页：几页、每页放哪些 App，都在这里分 ---------- */
function ensureDesktopPages() {
  const dockIds = state.phone.dock ?? APPS.filter(a => a.dock).map(a => a.id);
  const gridIds = state.phone.apps.filter(id => appById(id) && !dockIds.includes(id));
  if (!Array.isArray(state.phone.pages) || !state.phone.pages.length) {
    state.phone.pages = [];
    for (let i = 0; i < gridIds.length; i += 20) state.phone.pages.push(gridIds.slice(i, i + 20));
    if (!state.phone.pages.length) state.phone.pages.push([]);
  }
  const seen = new Set();
  state.phone.pages = state.phone.pages.map(pg => (pg || []).filter(id => gridIds.includes(id) && !seen.has(id) && seen.add(id)));
  const missing = gridIds.filter(id => !seen.has(id));
  if (missing.length) state.phone.pages[state.phone.pages.length - 1].push(...missing);
  return state.phone.pages;
}
function syncAppsOrderFromPages() {
  const dockIds = (state.phone.dock ?? APPS.filter(a => a.dock).map(a => a.id)).filter(id => state.phone.apps.includes(id));
  state.phone.apps = [...state.phone.pages.flat(), ...dockIds];
}
function desktopPagesEditor() {
  const pages = ensureDesktopPages();
  const all = [...APPS, ...(state.phone.customApps || [])];
  const dockIds = state.phone.dock ?? APPS.filter(a => a.dock).map(a => a.id);
  return `<div class="ed-sec"><h3>📄 桌面分页（共 ${pages.length} 页）</h3>
    <p class="hint">桌面可以分几页，左右滑翻页，Dock 不算页。每页下面选一个应用点「添加」就放进这一页（在别的页会挪过来，没装的会装上）；每个应用旁边的 ← → 是挪到上一页/下一页，↑↓ 是页内顺序。删页时这页的应用会挪到上一页，不会丢。</p>
    ${pages.map((pg, pi) => `<div class="page-edit">
      <div class="page-edit-head"><b>第 ${pi + 1} 页（${pg.length} 个）</b><span class="sp"></span>
        ${pages.length > 1 ? `<button class="btn danger small" data-ed="page-del" data-i="${pi}">删除这一页</button>` : ''}</div>
      ${pg.map((id, ai) => { const a = appById(id); return a ? `<div class="page-app-row">
        <span>${a.img ? `<img src="${a.img}" style="width:24px;height:24px;border-radius:6px;vertical-align:-6px" alt="">` : esc(a.icon || '📱')} ${esc(appDisplayName(a))}</span>
        <span class="sp"></span>
        <button class="btn ghost small" data-ed="page-app-order" data-p="${pi}" data-i="${ai}" data-d="-1" aria-label="页内上移">↑</button>
        <button class="btn ghost small" data-ed="page-app-order" data-p="${pi}" data-i="${ai}" data-d="1" aria-label="页内下移">↓</button>
        ${pi > 0 ? `<button class="btn ghost small" data-ed="page-app-move" data-p="${pi}" data-i="${ai}" data-d="-1">← 上一页</button>` : ''}
        ${pi < pages.length - 1 ? `<button class="btn ghost small" data-ed="page-app-move" data-p="${pi}" data-i="${ai}" data-d="1">下一页 →</button>` : ''}
      </div>` : ''; }).join('') || '<p class="hint">这一页是空的，在下面添加应用。</p>'}
      <div class="row"><select data-page-add-select="${pi}" style="flex:1">
        ${all.filter(a => !dockIds.includes(a.id) && !pg.includes(a.id))
          .map(a => `<option value="${esc(a.id)}">${esc(appDisplayName(a))}${state.phone.apps.includes(a.id) ? '' : '（没装，添加即装上）'}</option>`).join('')}
        </select>
        <button class="btn" data-ed="page-app-add" data-p="${pi}">＋ 添加到这一页</button></div>
    </div>`).join('')}
    <button class="btn big-add" data-ed="page-add">＋ 新增一页</button></div>`;
}

function appsTab() {
  state.phone.appNames ??= {}; state.phone.appBadges ??= {}; state.phone.customApps ??= [];
  const order = state.phone.apps;
  const dockIds = state.phone.dock ?? APPS.filter(a => a.dock).map(a => a.id);
  const all = [...APPS, ...state.phone.customApps];
  const row = a => {
    const i = order.indexOf(a.id), custom = state.phone.customApps.findIndex(c => c.id === a.id);
    return `<div class="item"><div class="app-order-row">
      <input type="checkbox" data-ed-app="${a.id}" ${i >= 0 ? 'checked' : ''} title="装在手机上">
      <span>${a.img ? `<img src="${a.img}" style="width:26px;height:26px;border-radius:6px;vertical-align:-7px" alt="">` : esc(a.icon || '📱')} <b>${esc(appDisplayName(a))}</b></span>
      <span class="sp"></span>
      ${i >= 0 ? `<button class="btn ghost small" data-ed="app-move" data-i="${i}" data-d="-1">↑</button>
      <button class="btn ghost small" data-ed="app-move" data-i="${i}" data-d="1">↓</button>` : '<small class="hint">没装</small>'}
      ${custom >= 0 ? `<button class="btn danger small" data-ed="del" data-path="phone.customApps" data-i="${custom}">删除</button>` : ''}
      </div>
      ${custom >= 0
        ? F('名字', `phone.customApps.${custom}.name`) + F('图标（一个 emoji）', `phone.customApps.${custom}.icon`) + F('图标底色', `phone.customApps.${custom}.color`, 'color')
        : F('改名（留空用原名）', `phone.appNames.${a.id}`)}
      <label class="f f-check"><input type="checkbox" data-ed-dock="${a.id}" ${dockIds.includes(a.id) ? 'checked' : ''}> <b>放 Dock</b><small class="f-hint">底部固定栏</small></label>
      ${F('红徽数字（微信、信息、电话自动数未读不用填；其他 app 留空不显示）', `phone.appBadges.${a.id}`, 'number')}
    </div>`;
  };
  // v83 已安装应用也下拉选一个改，不再二十多个应用一长列展开
  const appSel = edSelectedIndex('phone.installedApps', all);
  return `<div class="ed-sec"><h3>🧩 已安装应用（${order.length}）</h3>
    <p class="hint">在下拉里选一个应用，下面一次只改选中的那一个：勾上就装到手机桌面，取消勾选就卸掉；↑↓ 调桌面顺序；可以改名、放 Dock、加红徽数字。Bubble 的内容在「📝 内容 → Bubble」里改。</p>
    ${edItemPicker('phone.installedApps', all, '应用', a => appDisplayName(a) + (order.includes(a.id) ? '' : '（没装）'))}
    ${all[appSel] ? row(all[appSel]) : ''}
    <button class="btn big-add" data-ed="add-custom-app">＋ 新建一个应用</button></div>`
  + desktopPagesEditor();
}

const TAB_GUIDE = {
  phone:'手机外观：机主名字、壁纸、锁屏、手机时间、桌面分页都在这里。改完看右边手机对不对。',
  wechat:'微信单独设置：微信名、头像、好友只影响微信，不影响其他 App。群聊是真群：勾好友或单独添加，每条选发送人，群不进朋友圈。',
  apps:'已安装应用管理：勾选装/卸、调顺序、改名、放 Dock、红徽数字。Bubble 内容在「📝 内容」选 Bubble 改。',
  content:'先选要编辑哪个应用，再改它的机主资料、其他人和帖子。每个 App 单独设置、互不共通，改一处不影响其他 App。图片都在这里上传。',
  backup:'带走和恢复：导出备份存好，换电脑/浏览器导入恢复；只玩版导出给别人玩。别清浏览器站点数据，会删存档。',
};
// v79 长台词只长高这一行（上限 96px），短句保持一行高
function sizeDialogueTextarea(t) {
  if (!t || !t.style) return;
  t.style.height = 'auto';
  if (t.scrollHeight) t.style.height = Math.min(t.scrollHeight, 96) + 'px';
}
const edDetailsOpen = {}; // 折叠区展开状态（不进存档）：重绘编辑器时恢复，点开的「更多设置」不会自己折回去
function edDetailsKey(d, i) {
  return d.dataset.detailsKey || ('details:' + i + ':' + (d.querySelector('summary')?.textContent || ''));
}
function renderEditor(el) {
  // 重绘前记下每个折叠区是开是关，重绘后按 key 恢复（添加歌曲的更多设置、机主资料、帖子更多设置都一样）
  el.querySelectorAll?.('details').forEach((d, i) => { edDetailsOpen[edDetailsKey(d, i)] = !!d.open; });
  const tabs = [['phone','📱 手机'],['wechat','💬 微信'],['apps','🧩 应用'],['content','📝 内容'],['backup','📦 导入']];
  el.innerHTML = `<h1>✏️ 手机编辑器</h1>
    <p class="ed-sub">这里改机主的手机：左边填、右边手机马上变，改完自动保存不用点保存。带括号的说明是填了显示在哪、留空会怎样；能下拉选的就不用自己打。手机里没有编辑入口，这是机主的手机。</p>
    <div class="ed-tabs">${tabs.map(([id,t]) => `<button data-ed-tab="${id}" class="${tab === id ? 'on' : ''}">${t}</button>`).join('')}</div>
    <p class="ed-guide">${TAB_GUIDE[tab]}</p>
    ${tab === 'phone' ? wrapSteps(phoneTab(), 'phone') : tab === 'wechat' ? wrapSteps(wechatTab(), 'wechat')
      : tab === 'apps' ? wrapSteps(appsTab(), 'apps')
      : tab === 'content' ? contentTab() : wrapSteps(backupTab(), 'backup')}
    <p class="hint">✓ 所有修改自动保存到这个浏览器。手机里没有编辑入口，这是机主的手机。</p>`;
  el.querySelectorAll?.('details').forEach((d, i) => { if (edDetailsOpen[edDetailsKey(d, i)]) d.open = true; });
  el.querySelectorAll?.('.dialogue-text').forEach(sizeDialogueTextarea);
}

/* ---------- 导出只玩版：单文件 HTML（只有手机、无编辑器、数据内嵌） ----------
   内嵌包 js/play-bundle.js 平时不加载，点导出时才动态加载（file:// 双击也能加载本地 script）。
   改了 css/js/assets 后要重新生成内嵌包：python3 tools/build-play-bundle.py */
function buildPlayHTML(bundle, stateObj, mode) {
  const swap = text => {
    let out = String(text);
    for (const [path, url] of Object.entries(bundle.assets)) {
      out = out.split('../' + path).join(url).split(path).join(url);
    }
    if (bundle.assets['assets/map-bund.svg']) out = out.split('assets/map-bund.jpg').join(bundle.assets['assets/map-bund.svg']);
    return out;
  };
  const iconAssets = Object.fromEntries(Object.entries(bundle.assets).filter(([k]) => k.startsWith('assets/icons/')));
  // 只玩版沉浸适配在 style.css 的 body.play 一节：大屏居中手机框，
  // 手机/横屏小高度铺满全屏，状态栏/底栏按安全区（刘海/home 条）内缩。
  const css = swap(bundle.css);
  // v82 只玩版清掉剧本已演记录：编辑器里演过不等于访客看过，访客打开要能看到剧本演一次
  const playState = JSON.parse(JSON.stringify(stateObj));
  for (const ev of playState.events || []) ev.firedOnce = false;
  const stateJson = swap(JSON.stringify(playState)).replace(/<\/script/gi, '<\\/script');
  const scripts = bundle.js.map(t => '<script>\n' + swap(t).replace(/<\/script/gi, '<\\/script') + '\n<\/script>').join('\n');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#2b2b2e">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>机主的手机</title>
<style>\n${css}\n</style>
</head>
<body class="play ${mode === 'framed' ? 'framed' : 'immersive'}">
<div id="layout"><main id="stage"><div id="phone"></div></main></div>
<script>window.__PLAY_STATE__=${stateJson};window.__PLAY_ASSETS__=${JSON.stringify(iconAssets)};<\/script>
${scripts}
<script>
const phoneEl = document.getElementById('phone');
// 整机等比缩放塞进浏览器可用高度：UI 原样缩小，不拉长不变形，也不用滑动
function fitPlayPhone() {
  const s = Math.min(1, window.innerWidth / 393, window.innerHeight / 852);
  phoneEl.style.setProperty('--phone-scale', String(s > 0 ? s : 1));
}
fitPlayPhone();
window.addEventListener('resize', fitPlayPhone);
window.addEventListener('orientationchange', () => setTimeout(fitPlayPhone, 60));
applyTheme();
phoneEl.addEventListener('click', e => handlePhoneClick(e, () => renderPhone(phoneEl)));
setInterval(() => renderPhone(phoneEl), 30000);
renderPhone(phoneEl);
scheduleEvents();
<\/script>
</body>
</html>`;
}
function exportPlayOnly(mode) {
  const done = () => {
    const html = buildPlayHTML(window.__PLAY_BUNDLE__, state, mode);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'phone-play.html';
    a.click(); URL.revokeObjectURL(a.href);
    alert('只玩版导出好啦：phone-play.html（约 ' + (html.length / 1048576).toFixed(1) + ' MB）。\n自己双击就能打开玩；放 GitHub Pages 时改名为 index.html 上传。');
  };
  if (window.__PLAY_BUNDLE__) return done();
  const sc = document.createElement('script');
  sc.src = 'js/play-bundle.js';
  sc.onload = done;
  sc.onerror = () => alert('没找到 js/play-bundle.js，导出不了。确认工程文件夹完整（不要只拷 index.html），或重新跑 python3 tools/build-play-bundle.py 生成。');
  document.head.appendChild(sc);
}

/* ---------- 新建项模板 ---------- */
const MAKERS = {
  notif: () => ({ id:uid(), edName:'', app:'微信', title:'', text:'', time:nowLocal() }),
  person: () => ({ id:uid(), name:'新朋友', username:'', avatar:'', color:rand(FAN_COLORS), bio:'', location:'', verified:false, profileEnabled:false }),
  chat: () => ({ id:uid(), edName:'', type:'friend', personId:peopleOf('wechat')[0]?.id || '', name:'新群聊', avatar:'', members:[], groupOnly:[], pinned:false, unread:0, dnd:false, messages:[] }),
  moment: () => ({ id:uid(), edName:'', authorId:'owner', text:'', images:[], time:nowLocal(), location:'', likes:[], comments:[], ownerLiked:false }),
  like: () => ({ edName:'', personId:'', name:'', avatar:'' }),
  discoverUser: () => ({ id:uid(), edName:'', personId:'', name:'新推荐用户', avatar:'', color:rand(FAN_COLORS), verified:false }),
  comment: () => ({ edName:'', personId:'', name:'', avatar:'', text:'', replyTo:'', image:'', likes:'', replies:'', shares:'', sends:'', ownerLiked:false, time:nowLocal() }),
  fan: () => ({ id:uid(), name:rand(FAN_NAMES), avatar:'', color:rand(FAN_COLORS) }),
  bubbleMsg: () => ({ id:uid(), edName:'', from:'owner', text:'', image:'', time:nowLocal() }),
  bubbleImgMsg: () => ({ id:uid(), edName:'机主图片', from:'owner', text:'', image:'', time:nowLocal() }),
  post: () => ({ id:uid(), edName:'', authorId:'owner', title:'', text:'', location:'', media:'', images:[], time:nowLocal(), likes:'', comments:'', replies:'', reposts:'', shares:'', sends:'', saves:'', collects:'', views:'', video:false, collection:'', group:'', likers:[], commentList:[], pinned:false, ownerLiked:false }),
  kakaoFriend: () => ({ id:uid(), edName:'', name:'新好友', avatar:'', status:'', updated:false, birthday:false }),
  kakaoChat: () => ({ id:uid(), edName:'', name:'新聊天', avatar:'', memberCount:'', unread:0, pinned:false, time:'', messages:[] }),
  kakaoNews: () => ({ id:uid(), edName:'', name:'', avatar:'', text:'', image:'', likes:'', comments:'', time:'' }),
  wvCommunity: () => ({ id:uid(), edName:'', name:'新社区', icon:'', color:'#111111' }),
  wvCard: () => ({ id:uid(), edName:'', title:'新卡片', sub:'', image:'' }),
  wvLive: () => ({ id:uid(), edName:'', title:'新直播', artist:'', image:'' }),
  wvArtist: () => ({ id:uid(), edName:'', name:'艺人', avatar:'', cover:'' }),
  wvPost: () => ({ id:uid(), edName:'', name:'', avatar:'', text:'', image:'', dateLabel:'', time:'', likes:'', comments:'' }),
  xPost: () => ({ id:uid(), edName:'', name:'', handle:'', avatar:'', verified:false, feed:'both', text:'', link:'', image:'', isGif:false, timeLabel:'', replies:'', reposts:'', likes:'', views:'' }),
  amCard: () => ({ id:uid(), edName:'', songId:'', title:'', sub:'', cover:'' }),
  song: () => ({ id:uid(), edName:'', title:'新歌', artist:'', artistAvatar:'', album:'', cover:'', audio:'', fav:false, played:true, liked:true, vip:false, artistVerified:false, plays:'', likes:'', listening:'', credits:'', comments:'', duration:'', starred:false }),
  shop: () => ({ id:uid(), edName:'', name:'新商家', image:'', rating:'4.5', monthly:'', kitchen:'', delivery:'美团快送', minOrder:'', fee:'免配送费', distance:'', time:'', tags:'', coupon:'', couponExtra:'', badge:'', recommend:'', hot:false }),
  bill: () => ({ id:uid(), edName:'', title:'账单', amount:'', avatar:'', time:nowLocal() }),
  note: () => ({ id:uid(), edName:'', title:'新备忘录', text:'', time:nowLocal() }),
  video: () => ({ id:uid(), edName:'', title:'新视频', author:'', avatar:'', cover:'', views:'', duration:'', history:true, liked:false, time:todayLocal() }),
  contact: () => ({ id:uid(), edName:'', name:'新联系人', number:'', avatar:'', letter:'' }),
  call: () => ({ id:uid(), edName:'', name:'', number:'', avatar:'', kind:'呼入', location:'', time:nowLocal() }),
  callLine: () => ({ id:uid(), who:'them', text:'' }),
  sms: () => ({ id:uid(), edName:'', name:'', number:'', avatar:'', text:'', mine:false, unread:true, time:nowLocal(), seq:Date.now() }),
  event: () => ({ id:uid(), name:'新剧本', enabled:true, trigger:'delay', delaySec:10, triggerApp:'', triggerChatId:'', triggerTime:'', randomMinSec:5, randomMaxSec:30, repeat:false, firedOnce:false, type:'wechat', targetId:'', fromId:'', callContactId:'', stepIntervalSec:3, ownerIntervalSec:3, text:'', app:'微信', title:'',
    steps:[{ id:uid(), who:'them', text:'' }, { id:uid(), who:'owner', text:'' }] }),
  bookmark: () => ({ id:uid(), edName:'', title:'新收藏', url:'', icon:'', letter:'', color:'#c7c7cc' }),
  reading: () => ({ id:uid(), edName:'', title:'新条目', sub:'', site:'', icon:'', letter:'', color:'#c7c7cc' }),
};

/* ---------- 事件绑定 ---------- */
function initEditor(el, rerender) {
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.classList?.contains('dialogue-text')) sizeDialogueTextarea(t);
    if (t.id === 'contentAppSel') { contentApp = t.value; rerender(); return; }
    if (t.dataset.personSelect) { edPersonSel[t.dataset.personSelect] = Number(t.value) || 0; rerender(); return; }
    if (t.dataset.itemSelect) { edItemSel[t.dataset.itemSelect] = Number(t.value) || 0; rerender(); return; }
    if (t.hasAttribute('data-photo-select')) { edPhotoSelId = t.value; rerender(); return; }
    if (t.hasAttribute('data-event-select')) { edEventSel = Number(t.value) || 0; rerender(); return; }
    if (t.hasAttribute('data-sms-conversation-select')) { edSmsConversationKey = t.value; rerender(); return; }
    if (t.hasAttribute('data-sms-detail-select')) { edSmsDetailKey = t.value; rerender(); return; }
    if (t.hasAttribute('data-kakao-chat-select')) { edKakaoChatSel = Number(t.value) || 0; rerender(); return; }
    if (t.dataset.smsNew) { edSmsNewContact[t.dataset.smsNew] = t.value; return; }
    if (t.dataset.smsDetail) {
      const group = smsConversationGroups().find(g => g.key === edSmsDetailKey);
      if (!group) return;
      const field = t.dataset.smsDetail;
      if (field === 'unread') { group.items.forEach(x => { x.m.unread = t.checked && !x.m.mine; }); if (group.meta) group.meta.unread = t.checked; }
      else if (field === 'time') { const head = group.items.length ? group.items[group.items.length - 1].m : group.meta; if (head) head.time = t.value; }
      else if (field === 'contactId') {
        const c = (state.contacts.people || []).find(x => x.id === t.value);
        group.items.forEach(x => { x.m.contactId = t.value;
          if (c) { x.m.name = c.name || x.m.name; x.m.number = c.number || x.m.number; } });
        if (group.meta) { group.meta.contactId = t.value;
          if (c) { group.meta.name = c.name || group.meta.name; group.meta.number = c.number || group.meta.number; } }
        edSmsDetailKey = smsConversationKey(group.items[0].m);
        edSmsConversationKey = edSmsDetailKey;
        save(); rerender(); return;
      } else { group.items.forEach(x => { x.m[field] = t.value; }); if (group.meta) group.meta[field] = t.value; }
      if (field === 'name' || field === 'number') {
        edSmsDetailKey = smsConversationKey(group.items[0].m);
        edSmsConversationKey = edSmsDetailKey;
      }
      save(); rerender(false); return;
    }
    if (t.dataset.smsWho !== undefined) { const m = state.sms[Number(t.dataset.smsWho)];
      if (m) { m.mine = t.value === 'owner'; if (m.mine) m.unread = false; save(); rerender(); } return; }
    if (t.dataset.weather) { const kind=t.dataset.weather, rows=String(state.weather[kind]||'').split('\n').filter(Boolean).map(l=>l.trim().split(/\s+/));
      const row=rows[Number(t.dataset.i)]||[]; row[Number(t.dataset.k)]=t.value.replace(/\s+/g,''); rows[Number(t.dataset.i)]=row;
      state.weather[kind]=rows.map(r=>r.join(' ')).join('\n'); save(); rerender(false); return; }
    if (t.dataset.songQ) { songSearch[t.dataset.songQ].q = t.value; return; } // 只记草稿，不重绘免得失焦
    if (t.dataset.wxDraft !== undefined) {
      const c = state.wechat.chats[Number(t.dataset.wxDraft)];
      if (c) { const d = wxDraft(c); d[t.dataset.k] = t.value;
        const btn = el.querySelector(`[data-ed="wx-add-msg"][data-i="${t.dataset.wxDraft}"]`);
        if (btn) btn.disabled = !wxDraftReady(d); }
      return;
    }
    if (t.dataset.bind) {
      set(t.dataset.bind, t.type === 'checkbox' ? t.checked : t.type === 'number' ? Number(t.value) : t.value);
      if (t.dataset.bind === 'phone.fakeTime') state.phone.fakeSetAt = Date.now();
      // v67 改「发生什么」后，选人列表换成对应 app 的人；原来选了别的 app 的人就清掉
      const evType = t.dataset.bind.match(/^events\.(\d+)\.type$/);
      if (evType) { const ev = state.events[Number(evType[1])];
        if (ev && !eventFromValid(ev.type, ev.fromId)) ev.fromId = ''; }
      // 对话串第一句同步到旧字段 text，旧版/通知类读 text 的地方不丢内容
      const stepText = t.dataset.bind.match(/^events\.(\d+)\.steps\.\d+\.text$/);
      if (stepText) { const ev = state.events[Number(stepText[1])];
        const first = (ev?.steps || []).find(st => String(st.text || '').trim());
        if (ev) ev.text = first?.text || ''; }
      save();
      // 改作者后整页重绘：帖子卡标题跟着作者变（选新朋友就写「新朋友 的帖子」，不留旧作者名）
      if (/^events\.\d+\./.test(t.dataset.bind)) scheduleEvents(); // 改了剧本就按新设置重新排（已演过的不会重演）
      if (t.dataset.bind.endsWith('.authorId') || t.dataset.bind.endsWith('.profileEnabled') || /^events\.\d+\.(trigger|type)$/.test(t.dataset.bind)) rerender();
      else rerender(false); // 只刷新手机，不重绘编辑器免得输入框失焦
    }
  });
  el.addEventListener('change', async e => {
    const t = e.target;
    try {
      if (t.dataset.wxAttach !== undefined && t.files[0]) {
        const c = state.wechat.chats[Number(t.dataset.wxAttach)];
        wxDraft(c).image = await fileToDataURL(t.files[0]); rerender();
      } else if (t.dataset.wxVoice !== undefined && t.files[0]) {
        const c = state.wechat.chats[Number(t.dataset.wxVoice)];
        wxDraft(c).audio = await fileToDataURL(t.files[0]); rerender();
      } else if (t.hasAttribute('data-photos-upload') && t.files.length) {
        state.photos = normalizePhotos(state.photos);
        const firstNew = state.photos.length;
        for (const f of t.files) {
          const d = f.lastModified ? new Date(f.lastModified) : new Date();
          d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
          state.photos.push({ id:uid(), edName:'', src:await fileToDataURL(f), time:d.toISOString().slice(0, 10) });
        }
        if (state.photos[firstNew]) edPhotoSelId = state.photos[firstNew].id; // 照片下拉选中刚上传的第一张
        save(); rerender();
      } else if (t.hasAttribute('data-sms-new-avatar') && t.files[0]) {
        edSmsNewContact.avatar = await fileToDataURL(t.files[0]); rerender();
      } else if (t.hasAttribute('data-sms-detail-avatar') && t.files[0]) {
        const group = smsConversationGroups().find(g => g.key === edSmsDetailKey);
        const url = await fileToDataURL(t.files[0]);
        group?.items.forEach(x => { x.m.avatar = url; });
        if (group?.meta) group.meta.avatar = url;
        save(); rerender();
      } else if (t.dataset.bind && t.dataset.bind.startsWith('photos.')) { rerender(); } // 改完时间/换图链接，编辑器列表也按新顺序排
      else if (t.dataset.bind && /(people|fans)\.\d+\.name$/.test(t.dataset.bind)) { rerender(); } // 改了其他人名字，帖子卡标题同步（失焦才触发，不打断打字）
      else if (t.dataset.bind && (/^events\.\d+\.(name|steps\.\d+\.who)$/.test(t.dataset.bind) || /^incoming\.lines\.\d+\.who$/.test(t.dataset.bind))) { rerender(); } // 改了剧本名，下拉和标题同步；改谁说的，行颜色同步
      else if (t.dataset.bind && /\.edName$/.test(t.dataset.bind)) { rerender(); } // 改了帖子/内容管理名字，下拉和标题同步（失焦才触发）
      else if (t.dataset.bind && /\.(title|name)$/.test(t.dataset.bind) && !/(people|fans)\.\d+\.name$/.test(t.dataset.bind)) { rerender(); } // 没起管理名字时下拉显示标题/名字，改完同步
      else if (t.dataset.img && t.files[0]) {
        const file = t.files[0];
        set(t.dataset.img, await fileToDataURL(file));
        // 上传歌曲音频：读文件自带标签，自动同步歌名/歌手/专辑/封面/时长
        // （标签里有的才更新，没有的保留手填的；没歌名时用文件名兜底，但不盖掉自己改过的歌名）
        const songMatch = t.dataset.img.match(/^music\.(qq|apple)\.songs\.(\d+)\.audio$/);
        if (songMatch && typeof readAudioTags === 'function') {
          const song = state.music[songMatch[1]].songs[Number(songMatch[2])];
          const tags = await readAudioTags(file);
          if (song) {
            if (tags.title) song.title = tags.title;
            else if (!song.title || song.title === '新歌') song.title = file.name.replace(/\.[^.]+$/, '');
            if (tags.artist) song.artist = tags.artist;
            if (tags.album) song.album = tags.album;
            if (tags.cover) song.cover = tags.cover;
            if (tags.duration) song.duration = tags.duration;
            edSongTagStatus[songMatch[1]] = (tags.title || tags.artist || tags.cover)
              ? `已从文件同步：${[song.title, song.artist, song.album].filter(Boolean).join(' · ')}${tags.cover ? ' · 带封面' : ''}${tags.duration ? ' · 时长 ' + tags.duration : ''}`
              : '这个文件里没读到歌名/歌手/封面标签，已用文件名当歌名，其余请手动填（加密缓存文件读不到标签）。';
          }
        }
        save(); rerender();
      }
      else if (t.dataset.imgs && t.files.length) {
        const list = get(t.dataset.imgs) || [];
        for (const f of [...t.files].slice(0, 9 - list.length)) list.push(await fileToDataURL(f));
        set(t.dataset.imgs, list); save(); rerender();
      } else if (t.hasAttribute('data-stickers') && t.files.length) {
        for (const f of t.files) state.wechat.stickers.push(await fileToDataURL(f));
        save(); rerender();
      } else if (t.hasAttribute('data-import') && t.files[0]) {
        await importBackup(t.files[0]); scheduleEvents(); rerender(); alert('导入成功啦');
      } else if (t.dataset.edDock) {
        const dock = state.phone.dock ?? APPS.filter(a => a.dock).map(a => a.id);
        state.phone.dock = t.checked ? [...new Set([...dock, t.dataset.edDock])] : dock.filter(x => x !== t.dataset.edDock);
        save(); rerender();
      } else if (t.dataset.edApp) {
        const id = t.dataset.edApp, order = state.phone.apps;
        if (t.checked && !order.includes(id)) order.push(id);
        if (!t.checked) state.phone.apps = order.filter(x => x !== id);
        save(); rerender();
      } else if (t.dataset.edMember !== undefined && t.dataset.edMember !== '') {
        const c = state.wechat.chats[Number(t.dataset.edMember)];
        c.members = c.members || [];
        if (t.checked && !c.members.includes(t.value)) c.members.push(t.value);
        if (!t.checked) c.members = c.members.filter(x => x !== t.value);
        save(); rerender(); // 编辑器也刷新：群成员计数/发送人药丸立刻同步
      }
    } catch (err) { alert('出错了：' + err.message); }
  });
  el.addEventListener('keydown', e => {
    const t = e.target;
    if (t.dataset && t.dataset.songQ && e.key === 'Enter') {
      e.preventDefault();
      songSearch[t.dataset.songQ].q = t.value;
      runSongSearch(t.dataset.songQ, rerender);
    }
  });
  el.addEventListener('click', e => {
    const tabBtn = e.target.closest('[data-ed-tab]');
    if (tabBtn) { tab = tabBtn.dataset.edTab; rerender(); return; }
    const t = e.target.closest('[data-ed]');
    if (!t) return;
    const act = t.dataset.ed, path = t.dataset.path, i = Number(t.dataset.i);
    if (act === 'weather-add' || act === 'weather-del') { const kind=t.dataset.kind;
      const rows=String(state.weather[kind]||'').split('\n').filter(Boolean);
      if (act === 'weather-add') rows.push(kind==='daily'?'周一 ☀️ 0 10':'16时 ☀️ 10'); else rows.splice(i,1);
      state.weather[kind]=rows.join('\n'); }
    else if (act === 'step') { const k = t.dataset.key; edOpen[k] = (edOpen[k] ?? 0) === i ? -1 : i; rerender(); return; }
    if (act === 'song-search') {
      const app = t.dataset.app;
      const input = el.querySelector(`[data-song-q="${app}"]`);
      if (input) songSearch[app].q = input.value;
      runSongSearch(app, rerender); return;
    }
    if (act === 'song-pick') { if (!pickSongResult(t.dataset.app, i)) return; }
    if (act === 'photo-del') { state.photos = normalizePhotos(state.photos).filter(p => p.id !== t.dataset.id);
      if (edPhotoSelId === t.dataset.id) edPhotoSelId = null; }
    else if (act === 'add') { const item = MAKERS[t.dataset.make](); get(path).push(item);
      if (path in edItemSel) edItemSel[path] = get(path).length - 1; // 下拉选中刚添加的这一条
      if (path === 'wechat.chats') wxOpenChat = item.id; }
    else if (act === 'del') { get(path).splice(i, 1);
      if (path in edItemSel) edItemSel[path] = Math.max(0, Math.min(i - 1, get(path).length - 1)); }
    else if (act === 'move') {
      const list = get(path), j = i + Number(t.dataset.d);
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      if (path in edItemSel && edItemSel[path] === i) edItemSel[path] = j; // 下拉选中跟着这一条走
    }
    else if (act === 'app-move') {
      const order = state.phone.apps, j = i + Number(t.dataset.d);
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
    }
    else if (act === 'wallpaper') { state.phone.wallpaper = t.dataset.src; }
    else if (act === 'theme') { state.phone.theme = t.dataset.id; }
    else if (act === 'lock-text-color') { if (LOCK_TEXT_COLORS.some(c => c.color === t.dataset.color)) state.phone.lockTextColor = t.dataset.color; }
    else if (act === 'clear-img') set(path, '');
    else if (act === 'del-img') get(path).splice(i, 1);
    else if (act === 'wx-open') { const c = state.wechat.chats[i]; wxOpenChat = wxOpenChat === c.id ? null : c.id; }
    else if (act === 'wx-pin') { const c = state.wechat.chats[i]; c.pinned = !c.pinned; }
    else if (act === 'wx-sender') { wxDraft(state.wechat.chats[i]).from = t.dataset.from; }
    else if (act === 'wx-type') { wxDraft(state.wechat.chats[i]).type = t.dataset.type; }
    else if (act === 'wx-clear-time') { wxDraft(state.wechat.chats[i]).time = ''; }
    else if (act === 'wx-clear-attach') { wxDraft(state.wechat.chats[i]).image = ''; }
    else if (act === 'wx-add-msg') {
      const c = state.wechat.chats[i], d = wxDraft(c);
      if (!wxDraftReady(d)) return;
      const msg = { id:uid(), edName:'', from:d.from, text:d.text.trim(), time:d.time || nowLocal() };
      if (d.type === 'image' && d.image) msg.image = d.image;
      if (d.type === 'voice') { msg.kind = 'voice'; msg.audio = d.audio || ''; msg.seconds = Number(d.seconds) || 3; }
      if (d.quote !== '' && c.messages[Number(d.quote)]) {
        const q = c.messages[Number(d.quote)];
        msg.quote = { name: q.from === 'owner' ? ownerOf('wechat').name : personById(q.from, 'wechat').name,
          text: q.text || (q.kind === 'voice' ? '[语音]' : '[图片]') };
      }
      c.messages.push(msg);
      edItemSel[`wechat.chats.${i}.messages`] = c.messages.length - 1; // 消息下拉选中刚加的这条
      d.text = ''; d.time = ''; d.image = ''; d.audio = ''; d.seconds = ''; d.quote = ''; // 保留发送人，方便连发
    }
    else if (act === 'wx-send-sticker') {
      const c = state.wechat.chats[i], d = wxDraft(c);
      c.messages.push({ id:uid(), edName:'', from:d.from, text:'', kind:'sticker', image:state.wechat.stickers[Number(t.dataset.s)], time:d.time || nowLocal() });
      edItemSel[`wechat.chats.${i}.messages`] = c.messages.length - 1;
    }
    else if (act === 'wx-toggle-from') {
      const c = state.wechat.chats[i], m = c.messages[Number(t.dataset.mi)];
      m.from = m.from === 'owner' ? c.personId : 'owner';
    }
    else if (act === 'wx-bulk') {
      const c = state.wechat.chats[i], d = wxDraft(c);
      if (!d.bulk.trim()) return;
      const r = wxBulkImport(c, d.bulk);
      edItemSel[`wechat.chats.${i}.messages`] = c.messages.length - 1; // 消息下拉选中导入的最后一条
      d.bulk = '';
      wxEdStatus[c.id] = `已导入 ${r.n} 条 ✓` + (r.unknown ? `（${r.unknown} 条没认出名字，整行保留了，发送人可在下面消息下拉里选一条改）` : '');
    }
    else if (act === 'add-group-only') {
      const input = el.querySelector('#groupOnly-' + i), name = input.value.trim();
      if (!name) return;
      const c = state.wechat.chats[i]; c.groupOnly = c.groupOnly || [];
      c.groupOnly.push({ id:uid(), edName:'', name, avatar:'', color:rand(FAN_COLORS) });
      edItemSel[`wechat.chats.${i}.groupOnly`] = c.groupOnly.length - 1;
    }
    else if (act === 'person-add') { get(path).push(MAKERS[t.dataset.make]()); edPersonSel[path] = get(path).length - 1; }
    else if (act === 'person-del') { get(path).splice(i, 1); edPersonSel[path] = Math.max(0, i - 1); }
    else if (act === 'page-add') { ensureDesktopPages().push([]); }
    else if (act === 'page-del') {
      const pages = ensureDesktopPages();
      if (pages.length > 1) { const [gone] = pages.splice(i, 1); pages[Math.max(0, i - 1)].push(...gone); syncAppsOrderFromPages(); }
    }
    else if (act === 'page-app-add') {
      const pi = Number(t.dataset.p);
      const sel = t.closest('.page-edit')?.querySelector('[data-page-add-select]');
      const id = sel?.value;
      if (id) {
        const pages = ensureDesktopPages();
        pages.forEach(pg => { const j = pg.indexOf(id); if (j >= 0) pg.splice(j, 1); });
        if (!state.phone.apps.includes(id)) state.phone.apps.push(id);
        pages[pi].push(id); syncAppsOrderFromPages();
      }
    }
    else if (act === 'page-app-move') {
      const pages = ensureDesktopPages(), pi = Number(t.dataset.p), d = Number(t.dataset.d);
      const [id] = pages[pi].splice(i, 1);
      if (id && pages[pi + d]) pages[pi + d].push(id);
      syncAppsOrderFromPages();
    }
    else if (act === 'page-app-order') {
      const pages = ensureDesktopPages(), pi = Number(t.dataset.p), j = i + Number(t.dataset.d);
      if (pages[pi]?.[j]) [pages[pi][i], pages[pi][j]] = [pages[pi][j], pages[pi][i]];
      syncAppsOrderFromPages();
    }
    else if (act === 'add-custom-app') {
      state.phone.customApps ??= [];
      const app = { id:'custom-' + uid(), name:'新应用', icon:'📱', color:'#8e8e93' };
      state.phone.customApps.push(app); state.phone.apps.push(app.id);
      edItemSel['phone.installedApps'] = APPS.length + state.phone.customApps.length - 1; // 应用下拉选中刚新建的
    }
    else if (act === 'rand-fans') {
      state.bubble.fans ??= []; state.bubble.messages ??= [];
      for (let n = 0; n < Number(t.dataset.n); n++) {
        const used = new Set(state.bubble.fans.map(f => f.name));
        const pool = FAN_NAMES.filter(x => !used.has(x));
        const fan = { id:uid(), name:rand(pool.length ? pool : FAN_NAMES), avatar:'', color:rand(FAN_COLORS) };
        state.bubble.fans.push(fan);
        state.bubble.messages.push({ id:uid(), edName:'', from:fan.id, text:rand(FAN_LINES), time:nowLocal() });
      }
      edOpen['content-bubble'] = 1; edPersonSel['bubble.fans'] = state.bubble.fans.length - 1; // 留在粉丝这一步，能看到刚生成的
    }
    else if (act === 'rand-fan-lines') {
      state.bubble.fans ??= []; state.bubble.messages ??= [];
      if (!state.bubble.fans.length) state.bubble.fans.push(MAKERS.fan());
      for (let n = 0; n < Number(t.dataset.n); n++)
        state.bubble.messages.push({ id:uid(), edName:'', from:rand(state.bubble.fans).id, text:rand(FAN_LINES), time:nowLocal() });
      edItemSel['bubble.messages'] = state.bubble.messages.length - 1;
      edOpen['content-bubble'] = 1;
    }
    else if (act === 'event-add') { state.events ??= []; state.events.push(MAKERS.event()); edEventSel = state.events.length - 1; scheduleEvents(); }
    else if (act === 'event-del') { state.events.splice(i, 1); edEventSel = Math.max(0, i - 1); scheduleEvents(); } // 删掉的剧本排队中的触发一并取消，不会幽灵演
    else if (act === 'event-step-add') { const ev = normalizeEvent(state.events[i], i);
      ev.steps.push({ id:uid(), who:t.dataset.who === 'owner' ? 'owner' : 'them', text:'' }); }
    else if (act === 'event-fire') { const ev = state.events[i];
      cancelQueuedEvent(ev); markEventFired(ev); // 试一下就算演过了，自动触发不再重复演一遍；再点试一下仍可预览
      fireEvent(ev); return; }
    else if (act === 'event-replay') { scheduleEvents(true); return; }
    else if (act === 'call-line-add') { state.incoming ??= { lines:[] }; state.incoming.lines ??= [];
      state.incoming.lines.push({ id:uid(), who:t.dataset.who === 'owner' ? 'owner' : 'them', text:'' });
      edOpen['content-calls'] = 0; }
    else if (act === 'sms-dialogue-add') {
      state.sms ??= [];
      const group = smsConversationGroups().find(g => g.key === t.dataset.key);
      const template = group?.items.find(x => !x.m.mine)?.m || group?.items[0]?.m || group?.meta;
      if (!template) return;
      const latest = Math.max(Date.now(), ...group.items.map(x => new Date(x.m.time || 0).getTime() || 0));
      const d = new Date(latest + 60000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      const mine = t.dataset.who === 'owner';
      state.sms.push({ id:uid(), edName:'', contactId:template.contactId || '', name:template.name || '', number:template.number || '', avatar:template.avatar || '',
        text:'', mine, unread:!mine, time:d.toISOString().slice(0, 16), seq:nextSmsSeq(state.sms) });
      edSmsConversationKey = group.key; edItemSel.sms = state.sms.length - 1; edOpen['content-sms'] = 1;
    }
    else if (act === 'sms-dialogue-del') {
      const m = state.sms[i]; if (!m) return;
      edSmsConversationKey = smsConversationKey(m); state.sms.splice(i, 1);
      edItemSel.sms = Math.max(0, Math.min(i - 1, state.sms.length - 1)); edOpen['content-sms'] = 1;
    }
    else if (act === 'sms-dialogue-move') {
      const m = state.sms[i]; if (!m) return;
      const group = smsConversationGroups().find(g => g.key === smsConversationKey(m));
      const pos = group?.items.findIndex(x => x.index === i) ?? -1;
      const other = group?.items[pos + Number(t.dataset.d)];
      if (!other) return;
      const j = other.index;
      [state.sms[i], state.sms[j]] = [state.sms[j], state.sms[i]];
      [state.sms[i].time, state.sms[j].time] = [state.sms[j].time, state.sms[i].time];
      [state.sms[i].seq, state.sms[j].seq] = [state.sms[j].seq, state.sms[i].seq];
      edSmsConversationKey = group.key; edItemSel.sms = j; edOpen['content-sms'] = 1;
    }
    else if (act === 'sms-contact-add') {
      state.smsConversations ??= [];
      const c = (state.contacts.people || []).find(x => x.id === edSmsNewContact.contactId);
      const name = edSmsNewContact.name.trim() || c?.name || '';
      const number = edSmsNewContact.number.trim() || c?.number || '';
      if (!name && !number) { alert('先选一个联系人，或者填名字/号码，再添加哦'); return; }
      const key = name || number;
      if (!smsConversationGroups().some(g => g.key === key)) {
        const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        state.smsConversations.push({ id:uid(), contactId:edSmsNewContact.contactId || '', name, number,
          avatar:edSmsNewContact.avatar || '', unread:false, time:d.toISOString().slice(0, 16) });
      }
      edSmsNewContact.contactId = ''; edSmsNewContact.name = ''; edSmsNewContact.number = ''; edSmsNewContact.avatar = '';
      edSmsDetailKey = key; edSmsConversationKey = key; edOpen['content-sms'] = 1; // 跳到信息对话填具体句子
    }
    else if (act === 'sms-conversation-del') {
      if (!confirm('删掉整个信息会话？这个串里的每一句都会删掉。')) return;
      state.sms = (state.sms || []).filter(m => smsConversationKey(m) !== t.dataset.key);
      state.smsConversations = (state.smsConversations || []).filter(m => smsConversationKey(m) !== t.dataset.key);
      edSmsDetailKey = null; edSmsConversationKey = null; edOpen['content-sms'] = 2;
    }
    else if (act === 'sms-conversation-avatar-clear') {
      const group = smsConversationGroups().find(g => g.key === edSmsDetailKey);
      group?.items.forEach(x => { x.m.avatar = ''; });
      edOpen['content-sms'] = 2;
    }
    else if (act === 'kakao-msg-add') {
      const chat = (state.kakao.chats || [])[Math.min(edKakaoChatSel, state.kakao.chats.length - 1)];
      if (!chat) return;
      chat.messages ??= [];
      chat.messages.push({ id:uid(), who:t.dataset.who === 'owner' ? 'owner' : 'them', senderName:'', avatar:'', text:'', image:'', time:'' });
      edOpen['content-kakaotalk'] = 3;
    }
    else if (act === 'kakao-msg-del') {
      const chat = (state.kakao.chats || [])[Math.min(edKakaoChatSel, state.kakao.chats.length - 1)];
      chat?.messages?.splice(i, 1); edOpen['content-kakaotalk'] = 3;
    }
    else if (act === 'kakao-msg-move') {
      const chat = (state.kakao.chats || [])[Math.min(edKakaoChatSel, state.kakao.chats.length - 1)];
      const j = i + Number(t.dataset.d);
      if (chat?.messages?.[j]) [chat.messages[i], chat.messages[j]] = [chat.messages[j], chat.messages[i]];
      edOpen['content-kakaotalk'] = 3;
    }
    else if (act === 'incoming-call') { startIncoming(); }
    else if (act === 'export') { exportBackup(); return; }
    else if (act === 'export-play-immersive') { exportPlayOnly('immersive'); return; }
    else if (act === 'export-play-framed') { exportPlayOnly('framed'); return; }
    else if (act === 'reset') { if (!confirm('确定重置？当前填写的内容会没了，先导出备份哦')) return; resetState(); scheduleEvents(); }
    else return;
    save(); rerender();
  });
}
