// ===== 入口：把编辑器和手机拼起来 =====

const editorEl = document.getElementById('editor');
const phoneEl = document.getElementById('phone');
const stageEl = document.getElementById('stage');
const editorToggleEl = document.getElementById('editorToggle');
const editorBackdropEl = document.getElementById('editorBackdrop');

/* 电脑版：手机本体按 393×852 设计尺寸整机等比缩放塞进舞台，
   图标/字体/状态栏一起缩，完整显示不裁切。
   手机版（v80）：模拟手机直接占满整个屏幕（真机上无框铺满、避安全区），
   编辑器收进右侧抽屉，不再固定占下面一半；CSS 负责尺寸，这里不缩放。
   只玩版不走这里（body.play 在 CSS 里关掉缩放，全屏沉浸）。 */
function fitPhone() {
  if (!stageEl || !phoneEl) return;
  if (document.body.classList.contains('play')) {
    // 只玩版整机等比缩放：393×852 设计原样塞进浏览器可用高度，UI 不拉长不变形
    const s = Math.min(1, window.innerWidth / 393, window.innerHeight / 852);
    phoneEl.style.setProperty('--phone-scale', String(s > 0 ? s : 1));
    return;
  }
  if (document.body.dataset.layout === 'mobile') {
    phoneEl.style.setProperty('--phone-scale', '1');
    return;
  }
  const r = stageEl.getBoundingClientRect();
  const availW = Math.max(0, r.width - 16);
  const availH = Math.max(0, r.height - 16);
  const s = Math.min(1, availW / 393, availH / 852);
  phoneEl.style.setProperty('--phone-scale', String(s > 0 ? s : 1));
}

/* ---------- 编辑器开/关 ----------
   电脑版：显示/隐藏右侧编辑栏。
   手机版：右侧抽屉——默认收起，手机占满屏；点右边缘「✏️ 编辑」把手打开，
   点遮罩、点「✕ 关闭」或按 Esc 收起。 */
function syncEditorToggle() {
  const open = !editorEl.classList.contains('hidden');
  document.body.classList.toggle('editor-hidden', !open);
  if (editorToggleEl) {
    editorToggleEl.textContent =
      document.body.dataset.layout === 'mobile' && open ? '✕ 关闭' : '✏️ 编辑';
    editorToggleEl.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
}
function setEditorOpen(open) {
  editorEl.classList.toggle('hidden', !open);
  syncEditorToggle();
  requestAnimationFrame(fitPhone);
}

/* ---------- 界面布局：自动 / 电脑版 / 手机版，供自己选 ----------
   自动 = 按屏幕宽度（<=900px 手机版全屏+侧边抽屉，>900px 电脑版左右排）；
   手动选了就按选的来，旋转/缩放窗口不乱跳。选择存在本浏览器，下次打开还是这个。
   切到手机版时抽屉先收起（先看满屏手机），切回电脑版时编辑栏恢复显示。 */
const LAYOUT_KEY = 'phone-editor-layout-v1';
let layoutChoice = 'auto';
let resolvedLayout = '';
try {
  const saved = localStorage.getItem(LAYOUT_KEY);
  if (['auto', 'desktop', 'mobile'].includes(saved)) layoutChoice = saved;
} catch (e) { /* localStorage 不可用就用自动 */ }
function applyLayout() {
  const resolved = layoutChoice === 'auto'
    ? (window.innerWidth <= 900 ? 'mobile' : 'desktop')
    : layoutChoice;
  const changed = resolved !== resolvedLayout;
  resolvedLayout = resolved;
  document.body.dataset.layout = resolved;
  document.body.dataset.layoutChoice = layoutChoice;
  if (changed) setEditorOpen(resolved !== 'mobile');
  else syncEditorToggle();
  requestAnimationFrame(fitPhone);
  document.querySelectorAll('[data-layout-choice]').forEach(b => {
    const on = b.dataset.layoutChoice === layoutChoice;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
document.getElementById('layoutSwitch').addEventListener('click', e => {
  const btn = e.target.closest('[data-layout-choice]');
  if (!btn) return;
  layoutChoice = btn.dataset.layoutChoice;
  try { localStorage.setItem(LAYOUT_KEY, layoutChoice); } catch (err) { /* 存不了也不影响本次切换 */ }
  applyLayout();
});
window.addEventListener('resize', () => { if (layoutChoice === 'auto') applyLayout(); fitPhone(); });
window.addEventListener('orientationchange', () => { if (layoutChoice === 'auto') applyLayout(); setTimeout(fitPhone, 60); });
window.addEventListener('load', fitPhone);

// rerender(true) 两个都刷新；rerender(false) 只刷新手机（编辑器输入时不失焦）
function rerender(both = true) {
  applyTheme();
  if (both) {
    const scroll = editorEl.scrollTop;
    renderEditor(editorEl);
    editorEl.scrollTop = scroll;
  }
  renderPhone(phoneEl);
}
initEditor(editorEl, rerender);
phoneEl.addEventListener('click', e => handlePhoneClick(e, () => renderPhone(phoneEl)));
editorToggleEl.addEventListener('click', () => {
  setEditorOpen(editorEl.classList.contains('hidden'));
});
if (editorBackdropEl) {
  editorBackdropEl.addEventListener('click', () => {
    if (document.body.dataset.layout === 'mobile') setEditorOpen(false);
  });
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.dataset.layout === 'mobile'
      && !editorEl.classList.contains('hidden')) setEditorOpen(false);
});
// 锁屏/状态栏时钟每 30 秒刷新一次
setInterval(() => renderPhone(phoneEl), 30000);
applyLayout();
/* v1.3 大容量存储：先把 IndexedDB 里的存档读出来（旧 localStorage 存档
   会自动搬过去），读好再渲染和演剧本。加载遮罩挡住这短短一会儿，
   免得还没读完就编辑、把新存档盖掉。 */
const storageLoadingEl = document.getElementById('storageLoading');
initState().then(() => {
  if (storageLoadingEl) storageLoadingEl.remove();
  rerender();
  scheduleEvents(); // 事件剧本：按每条选的触发方式自动演（几秒后/解锁/打开应用/随机等）
}).catch(() => {
  if (storageLoadingEl) storageLoadingEl.remove();
  rerender();
  scheduleEvents();
});
