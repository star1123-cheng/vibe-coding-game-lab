/**
 * 全課程統一設定檔（老師僅需修改此檔，6 堂課與入口首頁會自動同步生效）
 * 注意：此檔會公開於瀏覽器端，嚴禁放入任何私密金鑰、帳號密碼或學生真實姓名！
 */
window.VC_CONFIG = {
  // 1. Google Apps Script Web App 部署後的網址（完成部署後貼在引號內）
  //    例如：'https://script.google.com/macros/s/AKfycbxxxx.../exec'
  //    留空時網頁會自動以「本機自動暫存 + 下載 .json 備份」模式運作
  GAS_URL: 'https://script.google.com/macros/s/AKfycby3MHtgLT_wPGcDAADpV5mrQJrZb834-k2xPdWASqGCMrZsDhOKEW6f1zSj3njHw4U/exec',

  // 2. 選配：班級通關密語（防校外陌生人亂寫試算表；若 GAS 端有設定 CLASS_PASSCODE，此處需一致，留空代表不啟用）
  CLASS_PASSCODE: '',

  // 3. 班級與座號合理範圍（防呆檢核用）
  GRADE_MIN: 3,
  GRADE_MAX: 6,
  CLASS_MIN: 1,
  CLASS_MAX: 20,
  SEAT_MIN: 1,
  SEAT_MAX: 40,

  // 3b. Cloudinary 免登入圖庫設定（僅放公開 Cloud Name 與 Unsigned Upload Preset，嚴禁放入 API Secret！）
  CLOUDINARY: {
    cloudName: 'uz2znyty',
    uploadPreset: 'vibe_coding_class',
    maxSizeMB: 5
  },

  // 4. 課堂使用到的外部工具與 AI 助教（Gem）連結，老師可隨時替換為自己建立的公開 Gem
  LINKS: {
    googleClassroom: 'https://classroom.google.com/',
    classroomJoin: 'https://classroom.google.com/c/OTAzMzkwNzU2NTk2?cjc=dm5tdv3p',
    classroomCode: 'dm5tdv3p',
    sampleGame: 'https://foreign-yellow-sqoneapo.edgeone.app/',
    plannerGem: 'https://gemini.google.com/share/9eb4cf830621',
    designerGem: 'https://gemini.google.com/',
    artGem: 'https://gemini.google.com/',
    canva: 'https://www.canva.com/',
    imageHost: 'https://postimages.org/',
    googleSites: 'https://sites.google.com/'
  },

  // 5. 六堂課課程清單（每課 40~80 分鐘）
  LESSONS: [
    {
      id: 'L01',
      num: '第 1 課',
      time: '40–80 分鐘',
      title: '遊戲藍圖小規劃師',
      sub: '把腦中的想像說清楚，做出給 AI 看的完整設計圖',
      file: 'lessons/L01-blueprint.html',
      icon: '🗺️',
      stars: 4
    },
    {
      id: 'L02',
      num: '第 2 課',
      time: '40–80 分鐘',
      title: 'AI 寫程式 ＋ 實戰除錯',
      sub: '讓 AI 產出第一版遊戲，練習找出問題並指揮 AI 修改',
      file: 'lessons/L02-coding-debug.html',
      icon: '🛠️',
      stars: 4
    },
    {
      id: 'L03',
      num: '第 3 課',
      time: '40–80 分鐘',
      title: '美術圖咒語 ＋ Canva 去背',
      sub: '用精準文字畫出專屬主角與道具，學會去背和裁切',
      file: 'lessons/L03-art-studio.html',
      icon: '🎨',
      stars: 4
    },
    {
      id: 'L04',
      num: '第 4 課',
      time: '40–80 分鐘',
      title: '素材整理與雲端整合',
      sub: '幫檔案取好英文名字、上傳雲端拿網址，把圖放進遊戲裡',
      file: 'lessons/L04-assets-cloud.html',
      icon: '☁️',
      stars: 4
    },
    {
      id: 'L05',
      num: '第 5 課',
      time: '40–80 分鐘',
      title: '上架個人作品網站',
      sub: '用 Google Sites 建立作品頁，寫好介紹與玩法讓同學試玩',
      file: 'lessons/L05-publish-site.html',
      icon: '🌐',
      stars: 4
    },
    {
      id: 'L06',
      num: '第 6 課',
      time: '40–80 分鐘',
      title: '遊戲試玩會與上台發表',
      sub: '互相試玩給建議、用大字小抄發表，印出專屬創作證書',
      file: 'lessons/L06-share-reflect.html',
      icon: '🎤',
      stars: 4
    }
  ]
};
