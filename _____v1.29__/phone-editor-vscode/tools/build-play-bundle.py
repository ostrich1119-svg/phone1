#!/usr/bin/env python3
# 生成 js/play-bundle.js：只玩版导出用的内嵌包（CSS + 手机 JS + 图标/字体/壁纸等素材 dataURL）。
# 改了 css/js/assets 后重新跑一次：python3 tools/build-play-bundle.py（Windows: py tools/build-play-bundle.py）
# 编辑器平时不加载这个文件，点「导出只玩版」时才动态加载，所以不拖慢编辑。
import base64, io, json, pathlib, re
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent

def subset_noto(path: pathlib.Path):
    # 只玩版中文字体子集化（GB2312 常用字 + 工程里出现的字），没装 fonttools 就用原字体
    try:
        from fontTools.ttLib import TTFont
        from fontTools import subset as ft_subset
    except Exception:
        return None
    chars = set(chr(c) for c in range(0x20, 0x7f))
    for b1 in range(0xA1, 0xF8):
        for b2 in range(0xA1, 0xFF):
            try: chars.add(bytes([b1, b2]).decode('gb2312'))
            except Exception: pass
    for f in list((ROOT/'js').glob('*.js')) + [ROOT/'css/style.css']:
        if f.name != 'play-bundle.js':
            chars |= set(f.read_text(errors='ignore'))
    font = TTFont(str(path))
    ss = ft_subset.Subsetter(ft_subset.Options(flavor='woff2'))
    ss.populate(text=''.join(chars)); ss.subset(font)
    buf = io.BytesIO(); font.save(buf)
    return 'data:font/woff2;base64,' + base64.b64encode(buf.getvalue()).decode()

def data_url(path: pathlib.Path) -> str:
    if path.name.startswith('NotoSansSC-'):
        sub = subset_noto(path)
        if sub: return sub
    ext = path.suffix.lower()
    raw = path.read_bytes()
    if ext in ('.png', '.jpg', '.jpeg'):
        try:
            im = Image.open(io.BytesIO(raw))
            max_side = 192 if 'icons' in path.parts else 900
            if max(im.size) > max_side:
                im.thumbnail((max_side, max_side))
                buf = io.BytesIO()
                if ext == '.png':
                    im.save(buf, 'PNG', optimize=True)
                    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
                im.convert('RGB').save(buf, 'JPEG', quality=82)
                return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
        except Exception:
            pass
    if ext == '.gif':
        try:
            im = Image.open(io.BytesIO(raw))
            if im.width > 200:
                frames, durations = [], []
                for i in range(getattr(im, 'n_frames', 1)):
                    im.seek(i)
                    fr = im.convert('RGBA')
                    fr.thumbnail((200, 200))
                    frames.append(fr); durations.append(im.info.get('duration', 100))
                buf = io.BytesIO()
                frames[0].save(buf, 'GIF', save_all=True, append_images=frames[1:],
                               duration=durations, loop=0, optimize=True)
                if len(buf.getvalue()) < len(raw):
                    return 'data:image/gif;base64,' + base64.b64encode(buf.getvalue()).decode()
        except Exception:
            pass
    mime = {'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif',
            '.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'}.get(ext,'application/octet-stream')
    return f'data:{mime};base64,' + base64.b64encode(raw).decode()

css = (ROOT/'css/style.css').read_text()
css = css.replace('NotoSansSC-500.woff2', 'NotoSansSC-400.woff2')  # 只玩版省一个中文字重，500 用 400 代替
js_files = ['utils','data','state','apps','phone']  # 不含 editor.js：只玩版没有编辑器
js = []
for name in js_files:
    t = (ROOT/f'js/{name}.js').read_text()
    # 只玩版里去掉「去编辑器添加」类提示（访客没有编辑器）
    t = re.sub(r'去编辑器「[^」]*」', '', t)
    t = t.replace('去编辑器添加', '').replace('去编辑器', '')
    js.append(t)

refs = set()
for t in [css] + js:
    refs |= set(re.findall(r'assets/[A-Za-z0-9_./-]+\.(?:png|jpg|jpeg|gif|svg|webp|woff2)', t))
# 运行时素材全部打包，不只收字面引用：很多图标是动态拼路径的
# （assetURL('assets/icons/' + ic + '.png')，微信联系人/我、微博底栏八宫格、美团分类、设置行等），
# 字面扫描收不到，只玩版里就会裂图；用户数据里引用的壁纸/头像/商家图/表情也要能换成 dataURL。
# assets/templates 是截图模板（运行时不用），不打包。
for d in ['assets', 'assets/icons', 'assets/fonts', 'assets/meituan', 'assets/stickers', 'assets/wallpapers']:
    for f in (ROOT/d).iterdir():
        if f.is_file() and f.suffix.lower() in ('.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.woff2'):
            refs.add(f.relative_to(ROOT).as_posix())
refs.discard('assets/map-bund.jpg')  # 旧存档迁移字符串，导出时换成 map-bund.svg 内嵌图，不是缺文件
assets, missing = {}, []
for r in sorted(refs):
    f = ROOT / r
    if r == 'assets/fonts/NotoSansSC-500.woff2':
        continue
    if f.exists() and f.is_file():
        assets[r] = data_url(f)
    else:
        missing.append(r)
# 默认 GIF 表情是动态拼路径，内嵌包里直接换成 dataURL 数组
js[1] = js[1].replace("[1,2,3,4,5,6,7,8].map(i => 'assets/stickers/' + i + '.gif')", "[]")  # 表情在内嵌数据里带一份即可
bundle = {'css': css, 'js': js, 'assets': assets}
out = ROOT/'js/play-bundle.js'
out.write_text('window.__PLAY_BUNDLE__=' + json.dumps(bundle, ensure_ascii=False) + ';\n')
print(f'{out} {out.stat().st_size/1048576:.1f} MB, assets={len(assets)}, missing={missing}')
