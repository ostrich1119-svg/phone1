// ===== App 注册表与默认数据 =====
// 新增一个 app：在 APPS 里加一项，再去 js/apps.js 的 RENDERERS 里写渲染函数，
// 编辑器「📱 手机」里勾选显示即可。dock:true 的会出现在底部 Dock。
const APPS = [
  { id:'wechat',   name:'微信',       icon:'💬', color:'#07c160', img:'assets/icons/wechat.png' },
  { id:'bubble',   name:'Bubble',    icon:'🫧', color:'linear-gradient(135deg,#ff8fab,#a8e6e0)', img:'assets/icons/bubble.png' },
  { id:'instagram',name:'Instagram', icon:'📷', color:'linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7)', img:'assets/icons/instagram.png' },
  { id:'threads',  name:'Threads',   icon:'@',  color:'#000', img:'assets/icons/threads.png' },
  { id:'weibo',    name:'微博',       icon:'👁️', color:'#e6162d', img:'assets/icons/weibo.png' },
  { id:'xhs',      name:'小红书',     icon:'📕', color:'#ff2442', img:'assets/icons/xhs.png' },
  { id:'douyin',   name:'抖音',       icon:'🎵', color:'#161823', img:'assets/icons/douyin.png' },
  { id:'qqmusic',  name:'QQ音乐',     icon:'🎧', color:'#31c27c', img:'assets/icons/qqmusic.png' },
  { id:'applemusic',name:'音乐',      icon:'🎶', color:'#fa2d48', img:'assets/icons/applemusic.png' },
  { id:'meituan',  name:'美团外卖',   icon:'🛵', color:'#ffd100', img:'assets/icons/meituan.png' },
  { id:'alipay',   name:'支付宝',     icon:'💙', color:'#1677ff', img:'assets/icons/alipay.png' },
  { id:'weather',  name:'天气',       icon:'☀️', color:'#3a6ea8', img:'assets/icons/weather.png' },
  { id:'map',      name:'地图',       icon:'🗺️', color:'#7ec850', img:'assets/icons/map.png' },
  { id:'camera',   name:'相机',       icon:'📸', color:'#555', img:'assets/icons/camera.png' },
  { id:'photos',   name:'照片',   dock:true,       icon:'🌼', color:'#fff', img:'assets/icons/photos.png' },
  { id:'notes',    name:'备忘录',     icon:'📝', color:'#f7d154', img:'assets/icons/notes.png' },
  { id:'meitu',    name:'美图秀秀',   icon:'💄', color:'#ff6b9d', img:'assets/icons/meitu.png' },
  { id:'bilibili', name:'哔哩哔哩',   icon:'📺', color:'#fb7299', img:'assets/icons/bilibili.png' },
  { id:'youtube',  name:'YouTube',   icon:'▶️', color:'#ff0000', img:'assets/icons/youtube.png' },
  { id:'settings', name:'设置',       icon:'⚙️', color:'#8e8e93', dock:true, img:'assets/icons/settings.png' },
  { id:'phone',    name:'电话',       icon:'📞', color:'#34c759', dock:true, img:'assets/icons/phone.png' },
  { id:'sms',      name:'信息',       icon:'✉️', color:'#34c759', dock:true, img:'assets/icons/sms.png' },
  { id:'kakaotalk',name:'KakaoTalk', icon:'💬', color:'#fee500', img:'assets/icons/kakaotalk.jpg' },
  { id:'weverse',  name:'Weverse',   icon:'W',  color:'#05001f', img:'assets/icons/weverse.jpg' },
  { id:'x',        name:'X',         icon:'𝕏',  color:'#000', img:'assets/icons/x.jpg' },
  { id:'safari',   name:'Safari',    icon:'🧭', color:'#fff', img:'assets/icons/safari.jpg' },
];
const appById = id => APPS.find(a => a.id === id)
  || (typeof state !== 'undefined' ? (state.phone?.customApps || []).find(a => a.id === id) : null);
const appDisplayName = a => (typeof state !== 'undefined' && state.phone?.appNames?.[a.id]) || a.name;

// 默认壁纸（编辑器「📱 手机 → 外观」点选即换，也可上传自己的）
const WALLPAPERS = [
  { id:'fuji', name:'富士山', src:'assets/wallpapers/fuji.jpg' },
  { id:'seaside', name:'海边晨光', src:'assets/wallpapers/seaside.jpg' },
  { id:'pink-purple', name:'粉紫渐变', src:'assets/wallpapers/pink-purple.jpg' },
  { id:'night', name:'深蓝夜空', src:'assets/wallpapers/night.jpg' },
  { id:'mint', name:'薄荷绿', src:'assets/wallpapers/mint.jpg' },
  { id:'sunset', name:'晚霞橙', src:'assets/wallpapers/sunset.jpg' },
];
// 锁屏文字颜色：日期+大时钟+天气小字一起变，保存在 phone.lockTextColor，默认白色保证看清
const LOCK_TEXT_COLORS = [
  { id:'white', name:'白色', color:'#ffffff' },
  { id:'blue', name:'蓝色', color:'#007aff' },
  { id:'pink', name:'粉色', color:'#ff2d78' },
  { id:'purple', name:'紫色', color:'#7c5cff' },
  { id:'orange', name:'橙色', color:'#ff8200' },
  { id:'green', name:'绿色', color:'#07c160' },
  { id:'black', name:'黑色', color:'#111111' },
];
// 主题颜色：编辑器与手机强调色一起变，保存在 phone.theme
const THEMES = [
  { id:'green', name:'微信绿', color:'#07c160' },
  { id:'pink', name:'樱花粉', color:'#ff5a7a' },
  { id:'blue', name:'天空蓝', color:'#0a84ff' },
  { id:'purple', name:'葡萄紫', color:'#7c5cff' },
  { id:'orange', name:'活力橙', color:'#ff8200' },
];

// 默认数据：机主江语晨；私人截图内容一律不预填，示例内容都是可删的占位演示。
function defaultState() {
  const t = Date.now();
  const iso = h => new Date(t - h * 3600e3).toISOString().slice(0, 16);
  // 每个 app 一份独立的其他用户列表（示例人各 app 一份副本，改一处不影响其他 app）
  const demoPeople = () => [
    { id:'p1', name:'朋友A', username:'', avatar:'', color:'#a5c8f6', bio:'', location:'', verified:false },
    { id:'p2', name:'朋友B', username:'', avatar:'', color:'#a8e0b0', bio:'', location:'', verified:false },
  ];
  return {
    version: 2, // v20：每个 app 的其他用户与机主资料单独设置，互不共通
    // 「设置」机主卡单独一份；微信/IG/Threads/小红书/微博/Bubble/QQ 等各 app 机主资料各自独立，互不覆盖
    settings: { name:'JessieChiang', avatar:'assets/avatar-jiang.jpg', color:'#f2a7bb' },
    phone: {
      wallpaper:'assets/wallpapers/fuji.jpg', theme:'green', password:'', carrier:'中国联通', wifiName:'',
      lockTextColor:'#ffffff', // 锁屏天气组件直接读 weather（与天气 App 同一份）
      apps: ['wechat','alipay','meituan','bubble','qqmusic','xhs','weibo','instagram','threads','notes','douyin','youtube','camera','meitu','applemusic','map','weather','phone','sms','photos','settings','kakaotalk','weverse','x'], // 与空间一致的桌面顺序
      appNames:{}, appBadges:{}, dock:null, customApps:[], // 应用管理：改名/红徽/Dock/自建应用（🧩 应用栏）
      lockNotifs: [
        { id:'n1', app:'Bubble', title:'江语晨 Jessie', text:'睡醒摟不管時差了先騷擾你', time: iso(3) },
        { id:'n2', app:'微信', title:'微信', text:'你有一条新消息', time: iso(5) },
      ],
    },
    wechat: {
      // 微信单独设置：机主微信资料 + 微信好友（只在微信里出现，不进其他 app）
      profile: { name:'JessieChiang', id:'', avatar:'assets/avatar-jiang.jpg', color:'#f2a7bb', momentsCover:'', signature:'' },
      people: demoPeople(),
      chats: [
        { id:'c1', type:'friend', personId:'p1', name:'', avatar:'', pinned:true, unread:2, dnd:false, messages:[
          { id:'m1', from:'p1', text:'在吗在吗', time: iso(2) },
          { id:'m2', from:'owner', text:'在的 剛練完歌', time: iso(2) },
          { id:'m3', from:'p1', text:'那等下一起吃飯', time: iso(1) },
        ]},
        { id:'c2', type:'group', name:'工作群', avatar:'', members:['p1','p2'], groupOnly:[], pinned:false, unread:0, dnd:false, messages:[
          { id:'m4', from:'p1', text:'明天的行程表發一下', time: iso(6) },
          { id:'m5', from:'p2', text:'好 我整理好就發', time: iso(6) },
          { id:'m6', from:'owner', text:'謝謝你們🤍', time: iso(5) },
        ]},
      ],
      moments: [
        { id:'mo1', authorId:'owner', text:'今天的晚霞好浪漫🤍', images:[], time: iso(4), location:'', likes:[{personId:'p1'},{personId:'p2'}], comments:[{personId:'p1', name:'', avatar:'', text:'好好看', replyTo:'', image:''}] },
        { id:'mo2', authorId:'p1', text:'週末去看海啦', images:[], time: iso(26), location:'', likes:[{personId:'p2'}], ownerLiked:false, comments:[{personId:'p2', name:'', avatar:'', text:'我們是哪一種', replyTo:'', image:''},{personId:'p1', name:'', avatar:'', text:'來了也不叫的那一種', replyTo:'朋友B', image:''}] },
      ],
      stickers: [1,2,3,4,5,6,7,8].map(i => 'assets/stickers/' + i + '.gif'), // GIF 表情：编辑器里从相册/文件导入，存 dataURL
    },
    bubble: {
      name:'江语晨 Jessie', avatar:'assets/avatar-jiang.jpg', bio:'喜歡唱歌 喜歡吃吃喝喝🥰', background:'assets/bubble-bg.jpg', days:131,
      fans: [ { id:'f1', avatar:'', name:'怡晨99', color:'#ff8fab' }, { id:'f2', name:'江语晨的狗', color:'#f27059' }, { id:'f3', name:'江语晨唯爱孙怡', color:'#ffd60a' }, { id:'f4', name:'孙怡唯爱江语晨', color:'#4aa8e0' }, { id:'f5', name:'一根亲亲毛', color:'#7c5cff' } ],
      messages: [
        { id:'b1', from:'f1', text:'寶寶想看你直播了寶寶', time: iso(2) },
        { id:'b2', from:'owner', text:'睡醒摟不管時差了先騷擾你', time: iso(1) },
        { id:'b3', from:'f2', text:'根本沒騷擾到我', time: iso(1) },
        { id:'b4', from:'owner', text:'今天已經在練跨年的歌', time: iso(0.5) },
      ],
    },
    // 社交 app 结构：profile（本 app 机主主页）+ people（本 app 其他人，单独设置）+ posts（帖子）
    social: {
      instagram: { people: demoPeople(), discoverUsers: null, profile:{ name:'江語晨Jessie Chiang', username:'jessiechiang77', avatar:'assets/avatar-jiang.jpg', bio:'江語晨 Jessie Chiang', verified:true, locked:false, note:'', followers:'2萬', following:'55', postsCount:'111' },
        posts:[ { id:'ig1', authorId:'owner', text:'陪我唱歌 陪我吃蛋糕🤍', location:'', images:[], time: iso(20), likes:'', comments:'', shares:'', sends:'', likers:[], commentList:[], ownerLiked:false } ] },
      threads: { people: demoPeople(), profile:{ name:'江語晨Jessie Chiang', username:'jessiechiang77', avatar:'assets/avatar-jiang.jpg', bio:'🤍building a life I love 🫶peaceful, present, happy 💋everything is aligning', verified:true, followers:'1.3万', views:'', hot:'' },
        posts:[ { id:'th1', authorId:'owner', text:'1、2、3 蹦😍', images:[], time: iso(30), likes:'', replies:'', shares:'', sends:'', likers:[], commentList:[] },
                { id:'th2', authorId:'p1', text:'每天睡前：好想江语晨', images:[], time: iso(28), likes:'', replies:'', shares:'', sends:'', likers:[], commentList:[], ownerLiked:false } ] },
      weibo: { people: demoPeople(), profile:{ name:'江语晨JessieChiang', avatar:'assets/avatar-jiang.jpg', cover:'', bio:'', verified:'歌手、演员', redV:true, gender:'女', svip:true, svipLevel:'5', vIndex:'', fieldTag:'', chaohuaSub:'', chaohuaImg:'', liveSub:'', ip:'', email:'', friendsCount:'', followDays:'', followers:'', following:'', postsCount:'', visitors:'', repostLike:'', hotsearch:'' },
        posts:[ { id:'wb1', authorId:'owner', text:'新歌聽了嗎🤍', images:[], time: iso(40), reposts:'', comments:'', likes:'', commentList:[], ownerLiked:false } ] },
      xhs: { people: demoPeople(), profile:{ name:'江语晨jessie', avatar:'assets/avatar-jiang.jpg', cover:'', bio:'歌手 作品《最后一页》《浪漫爱》《我的主题曲》等 演员作品《胜女的代价2》《小别离》《第三种爱情》等', xhsId:'', ip:'上海', certified:'演员', following:'34', followers:'18.9万', likesCollect:'121.8万', nearby:'', followBadge:'', msgBadge:'', privateCount:'' },
        posts:[ { id:'x1', authorId:'owner', title:'日常碎片', text:'', images:[], time: iso(50), likes:'', collects:'', comments:'', views:'', video:false, collection:'', group:'', pinned:true, commentList:[], ownerLiked:false } ] },
      douyin: { people: demoPeople(), profile:{ name:'江语晨', avatar:'assets/avatar-jiang.jpg', cover:'', douyinId:'', certified:'歌手', bio:'', tags:'', likes:'', mutual:'', following:'', followers:'', privateCount:'', msgBadge:'' },
        posts:[ { id:'d1', authorId:'owner', text:'手很忙這樣😳', media:'', images:[], time: iso(60), views:'', likes:'', comments:'', shares:'', saves:'', ownerLiked:false } ] },
    },
    music: {
      qq: { name:'江语晨', avatar:'assets/avatar-jiang.jpg', searchHint:'', cash:'', favCount:'', localCount:'', audioText:'精彩待收听', boughtCount:'', playlistCount:'0', favPlaylistCount:'0', songs:[ { id:'s1', title:'我的宝贝', artist:'江语晨', cover:'', audio:'', fav:true, played:true, liked:true, vip:true, artistVerified:true, plays:'', likes:'', listening:'', credits:'', comments:'', duration:'' } ] },
      apple: { name:'江语晨', avatar:'assets/avatar-jiang.jpg', featuredTitle:'你是我的一场雨', featuredArtist:'江语晨 · 最新发行', featuredCover:'',
        discover:{ section1:'热播金曲：国语流行', cardLabel:'专属精选', cardTitle:'', cardSub:'', cardCover:'', section2:'2026 热门歌曲', cards:[] },
        radio:{ section1:'推荐电台', cardLabel:'专属精选', cardTitle:'', cardSub:'', cardCover:'', section2:'新近内容', items:[] },
        songs:[ { id:'s2', title:'你是我的一场雨', artist:'江语晨', album:'', cover:'', audio:'', starred:false, duration:'' } ] },
    },
    // 美团外卖：默认商家照 Daniel 2026-12-23 截图裁图+数据（地址不预填酒店，编辑器填）；第一家是大图推荐卡
    meituan: { address:'', searchHint:'芝士蛋糕', shops:[
      { id:'mt1', name:'鸡柳大人（御桥开新里店）', image:'assets/meituan/jiliu.jpg', rating:'4.5', monthly:'1000+', kitchen:'堂食店', delivery:'美团快送', minOrder:'15', fee:'配送 约¥4', distance:'4.9km', time:'28-30分钟', tags:'点评高分 | 大众点评高分店铺，139 位当地人常点', coupon:'', couponExtra:'', badge:'', hot:true, recommend:'慢火炸制，外酥香里锁汁不干柴' },
      { id:'mt2', name:'彭浦一炸(孙桥店)', image:'assets/meituan/pengpu.jpg', rating:'4.5', monthly:'1000+', kitchen:'无明厨亮灶', delivery:'美团快送', minOrder:'40', fee:'免配送费', distance:'3.5km', time:'25-30分钟', tags:'126 位当地人常点，当地特色商家', coupon:'满35减11.5 | 满45减14.5', couponExtra:'', badge:'', hot:false, recommend:'' },
      { id:'mt3', name:'淮南牛肉汤(特色锅贴·张江店)', image:'assets/meituan/huainan.jpg', rating:'4.4', monthly:'2000+', kitchen:'堂食店·无明厨亮灶', delivery:'美团快送', minOrder:'35', fee:'免配送费', distance:'4.3km', time:'28-30分钟', tags:'当地老字号，315 位当地人常点', coupon:'满27减8 | 满35减11', couponExtra:'领2元券', badge:'', hot:false, recommend:'' },
      { id:'mt4', name:'唐小研蒸鸡·手撕鸡·滋补鸡汤', image:'assets/meituan/tangxiaoyan.jpg', rating:'4.4', monthly:'1000+', kitchen:'无明厨亮灶', delivery:'美团快送', minOrder:'15', fee:'配送 约¥2.4', distance:'1.5km', time:'30分钟', tags:'100人觉得分量足，肉非常嫩', coupon:'满27减10 | 满35减13', couponExtra:'新客减2', badge:'', hot:false, recommend:'' },
      { id:'mt5', name:'海底捞·下饭火锅菜(冒菜)', image:'assets/meituan/haidilao.jpg', rating:'4.7', monthly:'3000+', kitchen:'无堂食·无明厨亮灶', delivery:'美团专送', minOrder:'15', fee:'配送 约¥4.5', distance:'5.0km', time:'29-30分钟', tags:'“商家人很好”，热情掌柜', coupon:'满27减8 | 满35减11', couponExtra:'', badge:'', hot:false, recommend:'' },
      { id:'mt6', name:'粤茗客茶点·港式茶餐厅(张江店)', image:'assets/meituan/yuemingke.jpg', rating:'4.4', monthly:'4000+', kitchen:'明厨亮灶', delivery:'美团快送', minOrder:'20', fee:'配送 约¥0.3', distance:'2.0km', time:'30分钟', tags:'肉也很多，油条也不错，包装精美', coupon:'满35减12 | 满45减14', couponExtra:'返2元券', badge:'品质优选', hot:false, recommend:'' },
      { id:'mt7', name:'沪阿大生煎(康桥店)', image:'assets/meituan/huada.jpg', rating:'4.6', monthly:'5000+', kitchen:'堂食店·无明厨亮灶', delivery:'美团快送', minOrder:'40', fee:'配送 约¥5.5', distance:'7.3km', time:'37分钟', tags:'康桥/周浦饺子锅贴排行榜第1名', coupon:'满27减7 | 满35减10', couponExtra:'收藏领1元券', badge:'', hot:false, recommend:'' },
      { id:'mt8', name:'老弄堂炸鸡(张江店)', image:'assets/meituan/laonongtang.jpg', rating:'4.7', monthly:'2000+', kitchen:'无明厨亮灶', delivery:'美团快送', minOrder:'15', fee:'配送 约¥4.7', distance:'5.1km', time:'30分钟', tags:'纯享翅根味，量非常扎实，加入回购清单', coupon:'满27减7 | 满35减10', couponExtra:'收藏领1元券', badge:'人气好店', hot:true, recommend:'' },
      { id:'mt9', name:'杨国福麻辣烫·麻辣拌(张江科)', image:'assets/meituan/yangguofu.jpg', rating:'4.7', monthly:'2000+', kitchen:'堂食店·无明厨亮灶', delivery:'美团快送', minOrder:'20', fee:'配送 约¥2', distance:'3.0km', time:'30分钟', tags:'37人觉得价格实惠，折扣力度前10%商家', coupon:'满27减13 | 满35减16', couponExtra:'领2元券', badge:'', hot:false, recommend:'' },
      { id:'mt10', name:'桥头排骨(高斯路店)', image:'assets/meituan/qiaotou.jpg', rating:'4.6', monthly:'2000+', kitchen:'无明厨亮灶', delivery:'美团快送', minOrder:'0', fee:'配送 约¥0.8', distance:'4.3km', time:'31分钟', tags:'170 位当地人常点，“排骨很好吃”', coupon:'满27减8 | 满35减11', couponExtra:'新客减1', badge:'品质优选', hot:false, recommend:'' },
      { id:'mt11', name:'陆湘臭豆腐(环桥路店)', image:'assets/meituan/luxiang.jpg', rating:'4.8', monthly:'1000+', kitchen:'无明厨亮灶', delivery:'美团快送', minOrder:'25', fee:'配送 约¥3.7', distance:'5.3km', time:'30分钟', tags:'140 位当地人常点，热情掌柜', coupon:'满27减8.5 | 满35减11.5', couponExtra:'', badge:'', hot:false, recommend:'' },
      { id:'mt12', name:'胡万串饼(张江店)', image:'assets/meituan/huwan.jpg', rating:'4.9', monthly:'4000+', kitchen:'明厨亮灶', delivery:'美团专送', minOrder:'15', fee:'配送 约¥7.3', distance:'4.6km', time:'30分钟', tags:'特别喜欢吃这个饼，肉汁饱满', coupon:'满27减7 | 满35减10', couponExtra:'', badge:'', hot:false, recommend:'' },
      { id:'mt13', name:'樟荣沙县小吃(上海浦东耀泓广场店)', image:'assets/meituan/zhangrong.jpg', rating:'4.7', monthly:'1000+', kitchen:'堂食店·无明厨亮灶', delivery:'美团快送', minOrder:'28', fee:'配送 约¥1.6', distance:'3.5km', time:'30分钟', tags:'近30天392人复购，22人觉得价格实惠', coupon:'满27减10 | 满35减13', couponExtra:'', badge:'', hot:false, recommend:'' },
      { id:'mt14', name:'沪上绍鼎鸡.白斩鸡.鸡粥血汤面', image:'assets/meituan/hushao.jpg', rating:'4.6', monthly:'1000+', kitchen:'堂食店·无明厨亮灶', delivery:'美团快送', minOrder:'15', fee:'免配送费', distance:'5.0km', time:'30分钟', tags:'弹嫩鸡胗更美味，加入回购清单', coupon:'满35减14 | 满45减16', couponExtra:'收藏领1元券', badge:'品质优选', hot:false, recommend:'' },
      { id:'mt15', name:'老香港炸鸡·朴东杰古法炸制', image:'assets/meituan/laoxianggang.jpg', rating:'4.5', monthly:'3000+', kitchen:'无堂食·无明厨亮灶', delivery:'美团快送', minOrder:'0', fee:'配送 约¥3.4', distance:'5.9km', time:'32分钟', tags:'干净卫生，自由搭配，非常好吃的炸鸡', coupon:'满27减16 | 满35减19', couponExtra:'返2元券', badge:'', hot:false, recommend:'' },
    ]},
    alipay: { name:'江语晨', avatar:'assets/avatar-jiang.jpg', balance:'', bills:[ { id:'bl1', title:'示例账单（可删）', amount:'-0.00', avatar:'', time: iso(24) } ] },
    weather: { city:'上海', temp:'10', cond:'小雨', hi:'11', lo:'6', aqi:'158', note:'小雨，阵风风速最高 29 公里/时。', hourly:'现在 🌧️ 10\n15时 🌧️ 10\n16时 🌦️ 9\n17时 🌦️ 9\n18时 🌧️ 9\n19时 ☁️ 8', daily:'今天 🌧️ 6 11\n周四 🌦️ 5 10\n周五 ⛅ -2 8\n周六 ☀️ -5 3' }, // 上海天气默认值查于 2026-12-23（weather.com），编辑器可改
    map: { place:'上海 · 外滩', note:'东方明珠 / 外白渡桥都在附近', image:'assets/map-bund.svg', avatar:'assets/avatar-jiang.jpg', homeName:'家', homeSub:'添加', workName:'工作', workSub:'添加', placeName:'东方明珠', placeDist:'1公里', addName:'添加', recentName:'外滩', recentAddr:'上海市' }, // v77 底图照 Apple 地图外滩截图自绘；地点/最近搜索编辑器可改，截图私人地点不预填
    camera: { image:'', note:'在编辑器上传一张图当取景画面（GIF/Live 小循环也可以）' },
    photos: [],
    notes: [ { id:'nt1', title:'备忘录示例', text:'在编辑器里改我，或者删掉我。', time: iso(10) } ],
    meitu: { images:[] },
    video: { bilibili:[ { id:'v1', title:'巡吃 vlog（示例）', author:'', avatar:'', cover:'', views:'', time: iso(72) } ],
             youtubeProfile:{ name:'江语晨', handle:'', avatar:'assets/avatar-jiang.jpg', color:'#f2a7bb' },
             youtube:[ { id:'v2', title:'舞台直拍（示例）', author:'', avatar:'', cover:'', views:'', duration:'', history:true, liked:false, time: iso(96) } ] },
    // 电话单独设置：我的名片 + 联系人只在电话里，不进微信/其他 App
    contacts: { profile:{ name:'JessieChiang', avatar:'assets/avatar-jiang.jpg' }, people:[
      { id:'ct1', name:'朋友A', number:'', avatar:'', letter:'P' },
      { id:'ct2', name:'朋友B', number:'', avatar:'', letter:'P' },
    ]},
    calls: [ { id:'ca1', name:'朋友A', number:'', avatar:'', kind:'呼入', location:'', time: iso(8) } ],
    // v53 来电：contactId 选了电话联系人就联动（名字/照片跟着联系人变）；留空则单独编辑下面名字/号码/全屏照片
    // v65 通话台词：不做语音，文字模拟电话；接通后按 lines 顺序逐句显示（them=对方 / owner=机主），间隔 lineIntervalSec 秒
    incoming: { contactId:'', name:'', number:'', photo:'', nameColor:'#0a84ff', lineIntervalSec:3, lines:[
      { id:'cl1', who:'them', text:'喂，听得到吗？' },
      { id:'cl2', who:'owner', text:'听得到，你说。' },
      { id:'cl3', who:'them', text:'我刚到家，今天好累哦。' },
      { id:'cl4', who:'owner', text:'那先休息一下，晚点再聊。' },
    ] },
    // v53 事件剧本 / v63 触发方式 / v68 命名下拉 + 对话串：
    // name 自己起剧本名，编辑器下拉选一条只改这一条；微信/短信/Bubble/来电用 steps 对话串
    // （them=对方、owner=机主，逐句间隔 stepIntervalSec 秒）；trigger 决定什么时候开始演。
    events: [ { id:'ev1', name:'下飞机报平安', enabled:false, trigger:'delay', delaySec:10, triggerApp:'', triggerChatId:'', triggerTime:'', randomMinSec:5, randomMaxSec:30, repeat:false, firedOnce:false, type:'wechat', targetId:'', fromId:'', callContactId:'', stepIntervalSec:3, ownerIntervalSec:3, text:'在吗，我刚下飞机', app:'微信', title:'',
      steps:[ { id:'ev1s1', who:'them', text:'在吗，我刚下飞机' },
              { id:'ev1s2', who:'owner', text:'在的，累不累？' },
              { id:'ev1s3', who:'them', text:'有点累，先回家休息啦' } ] } ],
    sms: [ { id:'sm1', name:'运营商', number:'', avatar:'', text:'示例短信（可删）', unread:true, time: iso(30) } ],
    smsConversations: [],
    // KakaoTalk 单独设置（不和微信/信息共通）：好友/聊天/소식 都在编辑器里加，手机里不能打字
    kakao: {
      profile:{ name:'江语晨', avatar:'assets/avatar-jiang.jpg' },
      bannerTitle:'오늘의 카카오가 궁금하다면?', bannerSub:'카카오소식 보러가기',
      friends:[], news:[],
      chats:[ { id:'kk1', edName:'', name:'示例聊天（可删）', avatar:'', memberCount:'', unread:0, pinned:false, time: iso(5),
        messages:[ { id:'kkm1', who:'them', senderName:'', avatar:'', text:'안녕!', image:'', time:'' },
                   { id:'kkm2', who:'owner', senderName:'', avatar:'', text:'안녕~', image:'', time:'' } ] } ],
    },
    // Weverse 单独设置：社区/横幅/DM卡/直播/艺人页都在编辑器里加
    weverse: {
      profile:{ name:'江语晨', avatar:'assets/avatar-jiang.jpg' },
      communities:[],
      banner:{ tag:'Weverse', title:'Now we DM each other!', sub:"You'll be able to DM with artists soon!", image:'', color:'#12c2b2' },
      dmTitle:'Now on Weverse DM', dmCards:[],
      liveTitle:'On LIVE', live:[],
      artistPage:{ community:'', color:'#7b3ff2', fanLetter:'To ', artists:[], posts:[] },
    },
    // X 单独设置：资料/帖子在编辑器里加，手机里不能发帖
    x: { profile:{ name:'江语晨', handle:'', avatar:'assets/avatar-jiang.jpg' }, notifBadge:'', posts:[] },
    safari: { bgImage:'', bookmarks:[ { id:'bk1', title:'示例书签（可删）', url:'', icon:'', letter:'', color:'#c7c7cc' } ], readingList:[] },
  };
}
