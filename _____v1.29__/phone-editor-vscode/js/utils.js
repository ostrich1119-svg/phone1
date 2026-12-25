// ===== 工具函数：转义、时间、头像、文件读取 =====
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 全 app 统一「…」图标：三个小圆点紧凑横排（照 Daniel 图，不要散开大点）
const dotsIcon = `<svg class="dots-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.1"/><circle cx="12" cy="12" r="2.1"/><circle cx="19" cy="12" r="2.1"/></svg>`;
// 素材路径解析：普通版原样返回；只玩版内嵌了素材表时返回 dataURL（动态拼的图标路径用这个）
const assetURL = path => (typeof window !== 'undefined' && window.__PLAY_ASSETS__ && window.__PLAY_ASSETS__[path]) || path;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function fakeNow(){ try{ const ph=(typeof state!=='undefined'&&state.phone)||{}; if(ph.fakeTime){ const base=new Date(ph.fakeTime); if(!isNaN(base)) return new Date(base.getTime()+(Date.now()-(ph.fakeSetAt||Date.now()))); } }catch(e){} return new Date(); }
const nowLocal = () => { const d = fakeNow(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
// 内容时间只到年月日（Daniel 2026-12-23）：帖子/朋友圈/评论/照片等编辑器只选日期，显示只年月日/相对天数。
// 状态栏/锁屏时钟、微信/Bubble 聊天、锁屏通知、通话/短信列表仍保留时分（fmtClock / fmtTime）。
const todayLocal = () => nowLocal().slice(0, 10);
// 解析时间：纯日期 YYYY-MM-DD 按本地日期解析，避免 UTC 午夜在西半球退一天；旧存档带时分秒的值照常解析。
function parseTime(t) {
  if (!t) return null;
  const m = String(t).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(t);
  return isNaN(d) ? null : d;
}
const dayDiff = d => { const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()); return Math.round((day(new Date()) - day(d)) / 864e5); };
// 内容日期显示：今天 / 昨天 / N天前（7天内）/ 2026年12月20日，永不带时分秒
function fmtDate(t) {
  if (!t) return '';
  const d = parseTime(t);
  if (!d) return String(t).slice(0, 10);
  const diff = dayDiff(d);
  if (diff === 0) return '今天';
  if (diff === 1) return '昨天';
  if (diff > 1 && diff < 7) return diff + '天前';
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

// 时间显示：刚刚 / x分钟前 / 下午3:20 / 昨天 / 12月20日（各 app 通用近似）
function fmtTime(t) {
  if (!t) return '';
  const d = new Date(t), now = new Date(), diff = now - d;
  if (isNaN(d)) return String(t);
  if (diff < 60e3) return '刚刚';
  if (diff < 3600e3) return Math.floor(diff / 60e3) + '分钟前';
  const hm = d.toLocaleTimeString('zh-CN', { hour: 'numeric', minute: '2-digit', hour12: true });
  if (d.toDateString() === now.toDateString()) return hm;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '昨天 ' + hm;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}
// 状态栏右上角固定三图标：信号 / Wi-Fi / 电池（Daniel 2026-12-23 图，去棋盘格透明底）
// light=true 为深色底反白，默认浅色底黑色
const statusIcons = light => `<span class="status-icons${light ? ' light' : ''}"><img class="si-signal" src="assets/icons/status-signal.png" alt=""><img class="si-wifi" src="assets/icons/status-wifi.png" alt=""><img class="si-battery" src="assets/icons/status-battery.png" alt=""></span>`;
const fmtClock = (d = fakeNow()) => d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); // 手写时分：避免某些浏览器午夜返回 24:xx 把锁屏时钟撑爆裁切

// 照片图库：每张照片是 { id, edName, src, time }，edName 是编辑器下拉里的管理名字（手机不显示），time 是上传时间（编辑器可改），图库按时间新→旧排。
// 旧存档里照片是纯字符串数组，normalizePhotos 统一转成对象（时间留空，排在有时间的后面，不丢图）。
const photoSrc = p => typeof p === 'string' ? p : (p?.src || p?.image || p?.url || '');
function normalizePhotos(list) {
  if (!Array.isArray(list)) return [];
  return list.map((p, i) => typeof p === 'string'
    ? { id:'ph-old-' + i, edName:'', src:p, time:'' }
    : { id:p?.id || 'ph-' + i, edName:p?.edName || '', src:photoSrc(p), time:p?.time || '' }
  ).filter(p => p.src);
}
function sortedPhotos(list) {
  const ts = p => { const d = parseTime(p.time); return d ? d.getTime() : null; };
  return normalizePhotos(list).map((p, i) => [p, i]).sort((a, b) => {
    const ta = ts(a[0]), tb = ts(b[0]);
    if (ta === null && tb === null) return a[1] - b[1]; // 都没时间：保持原来的先后
    if (ta === null) return 1;
    if (tb === null) return -1;
    return tb - ta || a[1] - b[1]; // 新的在前
  }).map(x => x[0]);
}
// 大图查看/编辑器显示的日期：2026年12月23日 星期三（只年月日，不带时分）
function fmtPhotoTime(t) {
  if (!t) return '未设置日期';
  const d = parseTime(t);
  if (!d) return String(t).slice(0, 10);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}`;
}

// 头像：有图片用图片，没有就用纯色 + 首字（随机粉丝就是纯色头像）
function avatarHTML(p, cls = '') {
  if (!p) return `<span class="avatar ${cls}" style="background:#bbb">?</span>`;
  if (p.avatar) return `<span class="avatar ${cls}"><img src="${esc(p.avatar)}" alt=""></span>`;
  const name = p.name || '?';
  return `<span class="avatar ${cls}" style="background:${esc(p.color || '#f2a7bb')}">${esc(name.slice(0, 1))}</span>`;
}

// 图片文件 -> dataURL（存进大容量存储/备份 JSON；大图会先压缩，GIF 保持原样以便动起来）
function fileToDataURL(file, maxSize = 900) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('没有选文件'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.onload = () => {
      const url = reader.result;
      if (file.type === 'image/gif' || file.type.startsWith('audio/') || file.type.startsWith('video/')) return resolve(url);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        if (scale === 1 && file.size < 600 * 1024) return resolve(url);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(url);
      img.src = url;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- 音乐文件标签：上传时自动同步歌名/歌手/专辑/封面/时长 ----------
   在浏览器本地解析文件自带标签，不联网、不上传服务器。
   支持 MP3（ID3v2/ID3v1）、M4A/AAC（MP4 ilst）、FLAC（Vorbis 注释+封面块）。
   加密缓存文件（.qmc/.ncm 等）不是正常音频，读不到标签，返回空。 */
function _tagText(bytes, encoding) {
  try {
    const enc = encoding === 3 ? 'utf-8' : encoding === 1 ? 'utf-16' : encoding === 2 ? 'utf-16be' : 'iso-8859-1';
    return new TextDecoder(enc).decode(bytes).replace(/\0.*$/s, '').trim();
  } catch (e) { return ''; }
}
function _bytesToDataURL(bytes, mime) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return 'data:' + (mime || 'image/jpeg') + ';base64,' + btoa(bin);
}
function _parseID3(buf) {
  const u8 = new Uint8Array(buf), out = {};
  if (u8.length > 128 && String.fromCharCode(u8[u8.length - 128], u8[u8.length - 127], u8[u8.length - 126]) === 'TAG') {
    const t = u8.subarray(u8.length - 128);
    out.title = _tagText(t.subarray(3, 33), 0); out.artist = _tagText(t.subarray(33, 63), 0); out.album = _tagText(t.subarray(63, 93), 0);
  }
  if (!(u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33)) return out; // 不是 ID3v2
  const ver = u8[3];
  const size = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
  let p = 10; const end = Math.min(u8.length, 10 + size);
  while (p + 10 <= end) {
    const id = String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const fsize = ver >= 4
      ? ((u8[p + 4] & 0x7f) << 21) | ((u8[p + 5] & 0x7f) << 14) | ((u8[p + 6] & 0x7f) << 7) | (u8[p + 7] & 0x7f)
      : (u8[p + 4] << 24) | (u8[p + 5] << 16) | (u8[p + 6] << 8) | u8[p + 7];
    const body = u8.subarray(p + 10, Math.min(end, p + 10 + fsize));
    if (body.length) {
      if (id === 'TIT2') out.title = _tagText(body.subarray(1), body[0]);
      else if (id === 'TPE1') out.artist = _tagText(body.subarray(1), body[0]);
      else if (id === 'TALB') out.album = _tagText(body.subarray(1), body[0]);
      else if (id === 'APIC' && !out.cover) {
        let q = 1; const enc = body[0];
        while (q < body.length && body[q] !== 0) q++;
        const mime = _tagText(body.subarray(1, q), 0) || 'image/jpeg';
        q += 2; // 跳过 mime 结尾 0 和图片类型 1 字节
        if (enc === 1 || enc === 2) { while (q + 1 < body.length && !(body[q] === 0 && body[q + 1] === 0)) q += 2; q += 2; }
        else { while (q < body.length && body[q] !== 0) q++; q++; }
        if (q < body.length) out.cover = _bytesToDataURL(body.subarray(q), mime);
      }
    }
    p += 10 + fsize;
  }
  return out;
}
function _parseMP4(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = {};
  const typeAt = p => String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]);
  function walk(start, end, depth) {
    let p = start;
    while (p + 8 <= end && depth < 8) {
      let size = dv.getUint32(p); const type = typeAt(p + 4);
      let head = 8;
      if (size === 1) { size = Number(dv.getBigUint64(p + 8)); head = 16; }
      else if (size === 0) size = end - p;
      if (size < head || p + size > end + 8) break;
      const bodyStart = p + head, bodyEnd = Math.min(end, p + size);
      if (['moov', 'udta', 'ilst'].includes(type)) walk(bodyStart, bodyEnd, depth + 1);
      else if (type === 'meta') walk(bodyStart + 4, bodyEnd, depth + 1);
      else if (['\xa9nam', '\xa9ART', 'aART', '\xa9alb', 'covr'].includes(type)) {
        // ilst 条目里找 data 子盒：前 4 字节类型标志（1=UTF-8 文本，13=JPEG，14=PNG）
        let q = bodyStart;
        while (q + 8 <= bodyEnd) {
          const s2 = dv.getUint32(q), t2 = typeAt(q + 4);
          if (s2 < 8 || q + s2 > bodyEnd + 8) break;
          if (t2 === 'data' && q + 16 <= bodyEnd) {
            const flag = dv.getUint32(q + 8), payload = u8.subarray(q + 16, q + s2);
            if (type === 'covr') { if (!out.cover) out.cover = _bytesToDataURL(payload, flag === 14 ? 'image/png' : 'image/jpeg'); }
            else {
              const text = _tagText(payload, 3);
              if (type === '\xa9nam') out.title = text;
              else if (type === '\xa9alb') out.album = text;
              else if (!out.artist) out.artist = text;
            }
          }
          q += s2;
        }
      }
      p += size;
    }
  }
  walk(0, u8.length, 0);
  return out;
}
function _parseFLAC(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = {};
  if (!(u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43)) return out;
  let p = 4;
  while (p + 4 <= u8.length) {
    const last = (u8[p] & 0x80) !== 0, type = u8[p] & 0x7f;
    const len = (u8[p + 1] << 16) | (u8[p + 2] << 8) | u8[p + 3];
    const body = u8.subarray(p + 4, Math.min(u8.length, p + 4 + len));
    if (type === 4) { // Vorbis 注释：小端长度
      const bd = new DataView(body.buffer, body.byteOffset, body.byteLength);
      let q = 0;
      const readStr = () => { const n = bd.getUint32(q, true); q += 4; const s = _tagText(body.subarray(q, q + n), 3); q += n; return s; };
      try {
        readStr(); // vendor
        const count = bd.getUint32(q, true); q += 4;
        for (let i = 0; i < count; i++) {
          const entry = readStr(), eq = entry.indexOf('=');
          if (eq < 0) continue;
          const k = entry.slice(0, eq).toUpperCase(), v = entry.slice(eq + 1).trim();
          if (k === 'TITLE') out.title = v; else if (k === 'ARTIST') out.artist = v; else if (k === 'ALBUM') out.album = v;
        }
      } catch (e) { /* 注释块损坏就跳过 */ }
    } else if (type === 6 && !out.cover) { // 封面块：大端长度
      try {
        const bd = new DataView(body.buffer, body.byteOffset, body.byteLength);
        let q = 4;
        const mimeLen = bd.getUint32(q); q += 4;
        const mime = _tagText(body.subarray(q, q + mimeLen), 0) || 'image/jpeg'; q += mimeLen;
        const descLen = bd.getUint32(q); q += 4 + descLen + 16;
        const dataLen = bd.getUint32(q); q += 4;
        out.cover = _bytesToDataURL(body.subarray(q, q + dataLen), mime);
      } catch (e) { /* 封面块损坏就跳过 */ }
    }
    p += 4 + len;
    if (last) break;
  }
  return out;
}
function _audioDuration(file) {
  return new Promise(resolve => {
    try {
      const url = URL.createObjectURL(file), audio = new Audio();
      const done = v => { URL.revokeObjectURL(url); resolve(v); };
      audio.onloadedmetadata = () => {
        const s = Math.round(audio.duration || 0);
        done(s > 0 && isFinite(s) ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : '');
      };
      audio.onerror = () => done('');
      audio.src = url;
    } catch (e) { resolve(''); }
  });
}
function _compressCoverDataURL(dataURL) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      if (scale === 1 && dataURL.length < 800 * 1024) return resolve(dataURL);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(dataURL);
    img.src = dataURL;
  });
}
async function readAudioTags(file) {
  const out = { title: '', artist: '', album: '', cover: '', duration: '' };
  try {
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 12));
    const isMP4 = head.length >= 8 && String.fromCharCode(head[4], head[5], head[6], head[7]) === 'ftyp';
    const tags = isMP4 ? _parseMP4(buf) : (head[0] === 0x66 && head[1] === 0x4c) ? _parseFLAC(buf) : _parseID3(buf);
    Object.assign(out, tags);
  } catch (e) { console.warn('读取音乐标签失败', e); }
  if (out.cover) out.cover = await _compressCoverDataURL(out.cover);
  out.duration = await _audioDuration(file);
  return out;
}

const FAN_COLORS = ['#f6a5b8','#a5c8f6','#a8e0b0','#f9d976','#c3aef0','#f5b98a','#8fd8d2','#f28b82','#a7c7a0','#90caf9'];
const FAN_NAMES = ['晨晨的宝贝','小姜丝','语晨今天营业了吗','听歌的人','晴天娃娃','浪漫收藏家','小耳朵','追光者','晚安电台','蛋糕分你一半','星星邮差','云朵观察员'];
const FAN_LINES = ['宝宝今天也要好好吃饭哦','想你了想你了','新歌循环一整天啦','早点休息不要熬夜','今天的你也闪闪发光','什么时候直播呀等你','听你的歌睡着的','杭州的雪好浪漫','记得喝水记得吃饭','我们下次见面见','你的声音是我的晴天','跨年舞台加油呀'];
const rand = arr => arr[Math.floor(Math.random() * arr.length)];

// 信息会话身份：同名/同号码合成一个会话。剧本和编辑器都用同一套判断，
// 只有号码、没有名字时也必须落回原会话，不能另开一个叫「信息」的会话。
const smsConversationKey = m => String(m?.name || m?.number || '');
// 电话和信息的联系人是同一份（state.contacts.people）：短信按 contactId/号码/名字认到联系人后，
// 显示的名字/头像跟随联系人（改联系人两边一起变）；短信自己填的头像优先，手动名字保留在数据里。
const smsContactOf = m => (typeof state !== 'undefined' ? (state.contacts?.people || []) : [])
  .find(c => (m?.contactId && c.id === m.contactId) || (m?.number && c.number && c.number === m.number) || (m?.name && c.name && c.name === m.name));
const smsDisplay = m => { const c = smsContactOf(m);
  return { name:(c?.name || m?.name || m?.number || ''), number:(m?.number || c?.number || ''), avatar:(m?.avatar || c?.avatar || '') }; };
const smsMatchesIdentity = (m, identity) => {
  const id = String(identity || '');
  return !!id && (String(m?.name || '') === id || String(m?.number || '') === id);
};
// 短信时间只存到分钟，剧本几秒内连发会落在同一分钟；seq 是单调顺序号，保证对话不倒序。
const nextSmsSeq = list => Math.max(Date.now(), ...((list || []).map(m => Number(m?.seq) || 0))) + 1;
const compareSmsChronological = (a, b) =>
  (new Date(a?.time || 0) - new Date(b?.time || 0)) || ((Number(a?.seq) || 0) - (Number(b?.seq) || 0));

// 所有应用动态/信息按发送时间排序：动态列表新→旧，聊天消息旧→新；没填时间的保持原顺序排最后
function byTime(list, dir = 'desc') {
  const ts = x => { const d = parseTime(x?.time); return d ? d.getTime() : null; };
  return [...(list || [])].map((x, i) => [x, i]).sort((a, b) => {
    const ta = ts(a[0]), tb = ts(b[0]);
    if (ta === null && tb === null) return a[1] - b[1];
    if (ta === null) return 1;
    if (tb === null) return -1;
    return (dir === 'asc' ? ta - tb : tb - ta) || a[1] - b[1];
  }).map(x => x[0]);
}
