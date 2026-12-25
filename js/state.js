// ===== 状态层：IndexedDB 大容量持久化 + JSON 导入导出 =====
// v1.3 起数据存在浏览器 IndexedDB 里（容量通常几百 MB 起），不再受
// localStorage 约 10MB 上限卡住，本地音乐/GIF/大图都放得下。
// 旧版 localStorage 存档首次打开会自动搬进 IndexedDB，不丢内容。
// 数据只存在你自己的浏览器里，不上传任何服务器。
// 换电脑/换浏览器前，先在编辑器「备份」里导出 JSON，再到新环境导入。

const KEY = 'phone-editor-vscode-v1'; // 旧版 localStorage 存档键（只做迁移来源）
const DB_NAME = 'phone-editor-vscode-db';
const DB_STORE = 'kv';
const DB_KEY = 'state-v1';
let legacyRaw = null;      // 旧 localStorage 里有存档时记下，迁移成功后清掉
let storageMode = 'pending'; // indexeddb / localstorage（兜底）/ play
let storageReady = null;   // initState() 的 Promise，save() 等它完成再写
let saveChain = Promise.resolve();
let saveAlertShown = false;
let state = load();
const listeners = new Set();
const onChange = fn => listeners.add(fn);

function load() {
  // 只玩版：数据内嵌在页面里（window.__PLAY_STATE__），不读访客浏览器的存档
  if (typeof window !== 'undefined' && window.__PLAY_STATE__) {
    const embedded = JSON.parse(JSON.stringify(window.__PLAY_STATE__));
    return migrate(merge(defaultState(), embedded), embedded);
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { legacyRaw = raw; const saved = JSON.parse(raw); return migrate(merge(defaultState(), saved), saved); }
  } catch (e) { console.warn('读取旧存档失败，用默认数据', e); }
  return defaultState();
}

/* ---------- IndexedDB 读写（大容量） ---------- */
function idbOpen() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('浏览器不支持 IndexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(DB_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打开 IndexedDB 失败'));
    req.onblocked = () => reject(new Error('IndexedDB 被其他页面占用'));
  });
}
function idbTx(mode, run) {
  return idbOpen().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const req = run(tx.objectStore(DB_STORE));
    tx.oncomplete = () => { db.close(); resolve(req && req.result); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('IndexedDB 读写失败')); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB 读写中断')); };
  }));
}
const idbGet = () => idbTx('readonly', store => store.get(DB_KEY));
const idbPut = value => idbTx('readwrite', store => store.put(value, DB_KEY));

/* 打开页面时调用一次：优先读 IndexedDB；没有就把旧 localStorage 存档
   （或默认数据）搬进去。IndexedDB 不可用时退回 localStorage 老办法。
   返回存储方式，main.js 等它完成才渲染/演剧本，避免新旧数据互相覆盖。 */
function initState() {
  if (storageReady) return storageReady;
  storageReady = (async () => {
    if (typeof window !== 'undefined' && window.__PLAY_STATE__) { storageMode = 'play'; return storageMode; }
    try {
      const saved = await idbGet();
      if (saved && typeof saved === 'object' && (saved.settings || saved.wechat)) {
        state = migrate(merge(defaultState(), saved), saved);
      } else {
        await idbPut(state); // 首次：旧存档/默认数据搬进大容量库
      }
      storageMode = 'indexeddb';
      if (legacyRaw) { try { localStorage.removeItem(KEY); } catch (e) { /* 清不掉也不影响 */ } legacyRaw = null; }
      // 请求浏览器别自动清理这份数据（不保证批准，批准了更稳）
      try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) { /* 忽略 */ }
    } catch (e) {
      console.warn('IndexedDB 不可用，退回 localStorage 保存', e);
      storageMode = 'localstorage';
    }
    return storageMode;
  })();
  return storageReady;
}

/* 给编辑器「备份」页显示：当前存储方式 + 浏览器估算的已用/总容量 */
async function storageEstimate() {
  const info = { mode: storageMode, usage: null, quota: null };
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      info.usage = est.usage ?? null;
      info.quota = est.quota ?? null;
    }
  } catch (e) { /* 估算不到就不显示数字 */ }
  return info;
}
// v20 迁移：旧版共通人物库复制到每个 app 各一份（之后各自独立、互不影响，不丢人）；
// 旧版共通机主资料复制到各 app 机主资料（之后单独设置）。只在旧存档上跑一次。
function migrate(next, saved) {
  try{ if(next.wechat&&Array.isArray(next.wechat.stickers)) next.wechat.stickers=next.wechat.stickers.filter(x=>!String(x).startsWith('assets/stickers/')); }catch(e){}
  if (!saved || typeof saved !== 'object') return next;
  const clone = v => JSON.parse(JSON.stringify(v));
  const socialApps = ['instagram', 'threads', 'weibo', 'xhs', 'douyin'];
  if (Array.isArray(saved.people)) {
    if (!saved.wechat?.people) next.wechat.people = clone(saved.people);
    for (const a of socialApps) if (!saved.social?.[a]?.people) next.social[a].people = clone(saved.people);
  }
  if ((saved.version || 1) < 2) {
    const o = saved.owner || {};
    if (!saved.wechat?.profile) next.wechat.profile = {
      name: o.wechatName || o.name || next.wechat.profile.name, id: '',
      avatar: o.avatar || next.wechat.profile.avatar, color: o.color || '#f2a7bb',
      momentsCover: o.momentsCover || o.cover || '', signature: o.signature || '' };
    if (!saved.settings) next.settings = { name: o.name || next.settings.name, avatar: o.avatar || next.settings.avatar, color: o.color || '#f2a7bb' };
    const fill = pr => { if (pr) { if (!pr.name) pr.name = o.name || ''; if (!pr.avatar) pr.avatar = o.avatar || ''; } };
    for (const a of socialApps) fill(next.social[a].profile);
    fill(next.bubble); fill(next.music.qq); fill(next.music.apple); fill(next.alipay);
  }
  // v25 美团：旧版 foods 里自己填的食物转成商家追加到默认列表后面，不丢；默认示例不带过来
  if (Array.isArray(saved.meituan?.foods) && !saved.meituan?.shops) {
    const mine = saved.meituan.foods.filter(f => f && (f.image || f.shop || (f.name && !['炸鸡','奶茶'].includes(f.name))));
    for (const f of mine) next.meituan.shops.push({ id:f.id || ('mt-old-' + Math.random().toString(36).slice(2,8)),
      name:f.shop || f.name || '商家', image:f.image || '', rating:'', monthly:'', kitchen:'', delivery:'美团快送',
      minOrder:'', fee:'', distance:'', time:'', tags:f.price || '', coupon:'', couponExtra:'', badge:'', recommend:'', hot:!!f.hot });
  }
  if (next.meituan) delete next.meituan.foods;
  if (next.map?.image === 'assets/map-bund.jpg') next.map.image = 'assets/map-bund.svg'; // 去掉旧 OSM 拼图
  // v77 地图地点/最近搜索：旧存档补家/工作/地点/添加/最近搜索字段，自己填过的不覆盖
  if (next.map) { next.map.homeName ??= '家'; next.map.homeSub ??= '添加'; next.map.workName ??= '工作';
    next.map.workSub ??= '添加'; next.map.placeName ??= '东方明珠'; next.map.placeDist ??= '1公里';
    next.map.addName ??= '添加'; next.map.recentName ??= '外滩'; next.map.recentAddr ??= '上海市';
    next.map.avatar ??= 'assets/avatar-jiang.jpg'; }
  // v32 QQ音乐：旧歌默认都在已播与我喜欢里（编辑器可取消勾选归属）
  for (const sg of next.music?.qq?.songs || []) { if (sg.played === undefined) sg.played = true; if (sg.liked === undefined) sg.liked = true;
    sg.likes ??= ''; sg.listening ??= ''; sg.credits ??= ''; sg.comments ??= ''; sg.duration ??= ''; }
  // v51 Apple Music 播放页：星标/时长字段补默认值，旧歌不丢
  for (const sg of next.music?.apple?.songs || []) { sg.starred ??= false; sg.duration ??= ''; }
  // v70 抖音人物主页：旧其他人补主页字段、旧作品补置顶，旧存档不丢；截图账号数字不预填
  for (const pp of next.social?.douyin?.people || []) { pp.cover ??= ''; pp.douyinId ??= ''; pp.certified ??= '';
    pp.tags ??= ''; pp.ip ??= ''; pp.likes ??= ''; pp.following ??= ''; pp.followers ??= '';
    pp.groupCount ??= ''; pp.worksCount ??= ''; pp.musicCount ??= ''; pp.recommendCount ??= ''; pp.profileEnabled ??= false; }
  for (const p of next.social?.douyin?.posts || []) p.pinned ??= false;
  // v54 YouTube：旧视频补时长/历史记录/赞过字段，旧存档不丢；机主资料由深合并补齐
  for (const v of next.video?.youtube || []) { v.duration ??= ''; v.history ??= true; v.liked ??= false; }
  // v65 通话台词：旧存档没有台词列表时深合并会补默认示例；这里只兜底类型，删空的台词不复活
  if (next.incoming) { if (!Array.isArray(next.incoming.lines)) next.incoming.lines = [];
    next.incoming.lineIntervalSec ??= 3;
    for (const ln of next.incoming.lines) { ln.who = ln.who === 'owner' ? 'owner' : 'them'; ln.text ??= ''; } }
  // v63 事件剧本触发方式：旧剧本默认还是「打开手机几秒后」，新字段补默认值不丢剧本
  // v68 剧本命名 + 对话串：旧剧本没名字就按顺序叫「剧本 N」，旧的单句内容转成对话串第一句（对方说的）
  const seenEventIds = new Set();
  (next.events || []).forEach((ev, i) => { ev.trigger ??= 'delay'; ev.triggerApp ??= ''; ev.triggerChatId ??= '';
    ev.triggerTime ??= ''; ev.randomMinSec ??= 5; ev.randomMaxSec ??= 30; ev.repeat ??= false; ev.delaySec ??= 10;
    ev.firedOnce ??= false; // v82 只演一次的记录进存档，刷新不重演
    if (!ev.id || seenEventIds.has(ev.id)) ev.id = uid(); // 重复/缺失 id 会让两条剧本互相挡住，补唯一 id
    seenEventIds.add(ev.id);
    ev.name = String(ev.name || '').trim() || `剧本 ${i + 1}`;
    ev.callContactId ??= ''; ev.stepIntervalSec ??= 3; ev.ownerIntervalSec ??= ev.stepIntervalSec; // v82 机主回复间隔，旧剧本先跟每句间隔一样
    if (!Array.isArray(ev.steps) || !ev.steps.length)
      ev.steps = [{ id:(ev.id || 'ev') + '-s1', who:'them', text:ev.text || '' }];
    for (const st of ev.steps) { st.id ??= uid(); st.who = st.who === 'owner' ? 'owner' : 'them'; st.text ??= ''; }
  });
  // v82 旧存档补救：升级前剧本可能已经演过（甚至重复演了好几遍），但没留下已演记录。
  // 若目标聊天末尾正好是这条对话串的完整一遍，就记为已演，升级后不再多演一遍；
  // 只玩版不做这个判断（访客要看到剧本演，导出时 firedOnce 已清掉）。
  if (!(typeof window !== 'undefined' && window.__PLAY_STATE__)) {
    for (const ev of next.events || []) {
      if (ev.repeat || ev.firedOnce || ev.enabled === false) continue;
      const steps = (ev.steps || []).filter(st => String(st.text || '').trim());
      if (!steps.length) continue;
      let msgs = null;
      if (ev.type === 'wechat') {
        const chat = (ev.fromId && (next.wechat?.chats || []).find(c => c.type !== 'group' && c.personId === ev.fromId))
          || (next.wechat?.chats || []).find(c => c.id === ev.targetId) || (next.wechat?.chats || [])[0];
        msgs = chat?.messages;
      } else if (ev.type === 'bubble') msgs = next.bubble?.messages;
      else if (ev.type === 'sms') {
        // 信息按会话取消息并按时间旧→新排；只有号码的会话也认，避免旧短信剧本升级后重演
        const sender = (ev.fromId && (next.sms || []).find(m => smsMatchesIdentity(m, ev.fromId)))
          || (!ev.fromId && ((next.sms || []).find(m => !m.mine && smsConversationKey(m)) || (next.sms || []).find(m => smsConversationKey(m))));
        const key = sender ? smsConversationKey(sender) : String(ev.fromId || ev.title || '信息');
        msgs = (next.sms || []).map((m, idx) => ({ m, idx })).filter(x => smsConversationKey(x.m) === key)
          .sort((a, b) => compareSmsChronological(a.m, b.m) || (b.idx - a.idx)).map(x => x.m);
      }
      if (!msgs || msgs.length < steps.length) continue;
      const tail = msgs.slice(-steps.length);
      if (tail.every((m, k) => String(m.text || '') === String(steps[k].text)
          && (steps[k].who === 'owner') === (ev.type === 'sms' ? !!m.mine : m.from === 'owner'))) ev.firedOnce = true;
    }
  }
  // v75 帖子/内容下拉取名：旧帖子、朋友圈、消息、歌曲等补管理名字 edName（只在编辑器下拉显示，手机不显示），旧存档不丢
  const edNameLists = [next.phone?.lockNotifs, next.wechat?.chats, next.wechat?.moments, next.bubble?.messages,
    next.music?.qq?.songs, next.music?.apple?.songs, next.meituan?.shops, next.alipay?.bills, next.notes,
    next.video?.youtube, next.video?.bilibili, next.contacts?.people, next.calls, next.sms, next.safari?.bookmarks,
    next.social?.instagram?.discoverUsers,
    ...socialApps.map(a => next.social?.[a]?.posts)];
  for (const list of edNameLists) for (const it of list || []) if (it && typeof it === 'object') it.edName ??= '';
  next.photos = normalizePhotos(next.photos); // v31 照片带上传时间：旧字符串数组转 {id,edName,src,time}，不丢图
  // v33 锁屏文字：旧默认浅蓝在浅色壁纸上看不清，迁成白色；自己选过的其他颜色保留
  if (!next.phone.lockTextColor || String(next.phone.lockTextColor).toLowerCase() === '#159cd8') next.phone.lockTextColor = '#ffffff';
  if (!next.phone.addedKakaoWeverse) {
    next.phone.apps = [...(next.phone.apps || [])];
    for (const id of ['kakaotalk', 'weverse']) if (!next.phone.apps.includes(id)) next.phone.apps.push(id);
    next.phone.addedKakaoWeverse = true;
  }
  if (!next.phone.addedX) {
    next.phone.apps = [...(next.phone.apps || [])];
    if (!next.phone.apps.includes('x')) next.phone.apps.push('x');
    next.phone.addedX = true;
  }
  delete next.people; delete next.owner;
  next.version = 2;
  return next;
}
// 深合并：旧存档缺的新字段用默认值补上，升级代码不会丢数据
function merge(base, saved) {
  if (Array.isArray(base) || Array.isArray(saved)) return saved ?? base;
  if (base && saved && typeof base === 'object' && typeof saved === 'object') {
    const out = { ...base };
    for (const k of Object.keys(saved)) out[k] = merge(base[k], saved[k]);
    return out;
  }
  return saved ?? base;
}

let saveTimer;
function save() {
  if (typeof window !== 'undefined' && window.__PLAY_STATE__) return; // 只玩版不写存档，刷新回到内嵌数据
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    // 串行写：等初始化和上一次保存都完成再写新的一份，旧的不会盖掉新的
    saveChain = saveChain.then(async () => {
      await initState();
      if (storageMode === 'indexeddb') {
        await idbPut(state);
      } else {
        localStorage.setItem(KEY, JSON.stringify(state)); // 兜底老办法（约 10MB）
      }
      saveAlertShown = false;
    }).catch(e => {
      console.warn('保存失败', e);
      if (!saveAlertShown) {
        saveAlertShown = true;
        alert('保存失败：浏览器存储空间可能满了。请先去编辑器「📦 导入」导出备份保住内容，再删一些大图/本地音乐后重试。先别刷新页面。');
      }
    });
  }, 150);
  listeners.forEach(fn => fn());
}
function replaceState(next) { state = migrate(merge(defaultState(), next), next); save(); }
function resetState() { state = defaultState(); save(); }

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'phone-editor-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click(); URL.revokeObjectURL(a.href);
}
async function importBackup(file) {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || !(data.owner || data.settings || data.wechat)) throw new Error('这不是本工程的备份文件');
  replaceState(data);
}

// 每个 app 单独设置、互不共通：其他用户列表和机主资料都按 app 取，绝不跨 app 串。
// app 取值：wechat / bubble / instagram / threads / weibo / xhs / douyin / qqmusic / applemusic / alipay / settings
function peopleOf(app) {
  if (app === 'wechat') return state.wechat.people || [];
  if (app === 'bubble') return state.bubble.fans || [];
  return state.social?.[app]?.people || [];
}
function ownerOf(app) {
  const pr = app === 'wechat' ? state.wechat.profile
    : app === 'bubble' ? state.bubble
    : app === 'qqmusic' ? state.music.qq
    : app === 'applemusic' ? state.music.apple
    : app === 'alipay' ? state.alipay
    : app === 'settings' ? state.settings
    : state.social?.[app]?.profile;
  return { id:'owner', name: pr?.name || '', username: pr?.username || '', avatar: pr?.avatar || '', color: pr?.color || '#f2a7bb' };
}
// 人物查找只在本 app 的列表里找（微信另含群聊单独成员）；找不到显示「未知」，不去其他 app 借人
function personById(id, app = 'wechat') {
  if (id === 'owner') return ownerOf(app);
  return peopleOf(app).find(p => p.id === id)
      || (app === 'wechat' ? state.wechat.chats.flatMap(c => c.groupOnly || []).find(p => p.id === id) : null)
      || { id, name:'未知', avatar:'', color:'#bbb' };
}

// 当前壁纸：没设过（旧存档空字符串）用默认富士山
const wallpaperURL = () => state.phone.wallpaper || 'assets/wallpapers/seaside.jpg';
// 主题颜色：把强调色写进 CSS 变量，编辑器和手机一起变
function applyTheme() {
  const t = THEMES.find(x => x.id === state.phone.theme) || THEMES[0];
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--accent', t.color);
  return t;
}
