/** @OnlyCurrentDoc */
/**
 * 小學生也能 Vibe Coding｜六堂課 Google 試算表後端（Google Apps Script）
 *
 * 安全設計原則：
 * 1. 容器繫結指令碼＋@OnlyCurrentDoc＋spreadsheets.currentonly，僅可存取本份試算表，絕不存取其他試算表或 DriveApp。
 * 2. 僅記錄「年級-班級-座號」，絕不蒐集真實姓名與身分證字號。
 * 3. 學生 4 碼暗號以 SHA-256 雜湊保存於試算表（不存明文）；若學生忘記暗號，
 *    老師只要將「總進度總覽」該生列的 PIN_Hash 儲存格清空，學生即可重設新暗號。
 * 4. 後端強制二次驗證所有欄位型態、數值範圍與 payload 長度上限，並用 LockService 防止併發寫入覆蓋。
 */

const VALID_LESSONS = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06'];
const OVERVIEW_SHEET = '總進度總覽';
const MAX_PAYLOAD_LEN = 25000;
const MAX_SUMMARY_LEN = 2000;
const OVERVIEW_FORMATS = ['@', '0', '0', '0', '@', '@', '@', '@', '@', '@', '@', '@', '@', '@'];
const LESSON_FORMATS = ['@', '0', '0', '0', '@', '@', '@', '@', '@'];

/**
 * 試算表開啟時自動建立教師管理選單
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🎮 Vibe Coding 課堂管理')
    .addItem('1. 初始化 7 張課程工作表', 'setupSheets')
    .addItem('2. 設定／修改班級通關密語（選配）', 'promptSetPasscode')
    .addItem('3. 修復既有「學生代號」日期格式問題', 'repairStudentKeyFormats')
    .addItem('4. 清除系統測試列（9-30-* 與 6-20-40）', 'cleanupTestRows')
    .addToUi();
}

/**
 * 初始化「總進度總覽」與 L01~L06 工作表
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let overview = ss.getSheetByName(OVERVIEW_SHEET);
  if (!overview) {
    overview = ss.insertSheet(OVERVIEW_SHEET);
  }
  if (overview.getLastRow() === 0) {
    overview.appendRow([
      '學生代號', '年級', '班級', '座號', 'PIN_Hash',
      'L01', 'L02', 'L03', 'L04', 'L05', 'L06',
      '遊戲名稱', '個人網站網址', '最後更新時間'
    ]);
    overview.setFrozenRows(1);
    overview.getRange('A:A').setNumberFormat('@');
  }

  VALID_LESSONS.forEach(function (lid) {
    let sh = ss.getSheetByName(lid);
    if (!sh) {
      sh = ss.insertSheet(lid);
    }
    if (sh.getLastRow() === 0) {
      sh.appendRow([
        '學生代號', '年級', '班級', '座號',
        '狀態', '集星數', '重點摘要(JSON)', '完整作答(JSON)', '更新時間'
      ]);
      sh.setFrozenRows(1);
      sh.getRange('A:A').setNumberFormat('@');
      sh.getRange('F:F').setNumberFormat('@');
    }
  });
}

/**
 * 修復既有工作表中 A 欄被試算表自動轉成日期（如 2006-2-20）的學生代號（不刪除任何列）
 */
function repairStudentKeyFormats() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const names = [OVERVIEW_SHEET].concat(VALID_LESSONS);
  let fixedCount = 0;

  names.forEach(function (name) {
    const sh = ss.getSheetByName(name);
    if (!sh) return;
    sh.getRange('A:A').setNumberFormat('@');
    if (name !== OVERVIEW_SHEET) {
      sh.getRange('F:F').setNumberFormat('@');
    }
    const lastRow = sh.getLastRow();
    if (lastRow < 2) return;
    const rows = sh.getRange(2, 1, lastRow - 1, 4).getValues();
    for (let i = 0; i < rows.length; i++) {
      const g = parseInt(rows[i][1], 10);
      const c = parseInt(rows[i][2], 10);
      const s = parseInt(rows[i][3], 10);
      if (!isNaN(g) && !isNaN(c) && !isNaN(s)) {
        const expected = g + '-' + c + '-' + s;
        if (rows[i][0] instanceof Date || String(rows[i][0]).trim() !== expected) {
          sh.getRange(i + 2, 1).setNumberFormat('@').setValue(expected);
          fixedCount++;
        }
      }
    }
  });

  SpreadsheetApp.getUi().alert('已完成學生代號格式檢查，共修復 ' + fixedCount + ' 格。');
}

/**
 * 僅供老師於試算表選單手動執行：清除系統自動測試資料（9-30-* 與 6-20-40，絕不對外開放 API）
 */
function cleanupTestRows() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const names = [OVERVIEW_SHEET].concat(VALID_LESSONS);
  let deleted = 0;

  names.forEach(function (name) {
    const sh = ss.getSheetByName(name);
    if (!sh) return;
    const lastRow = sh.getLastRow();
    if (lastRow < 2) return;
    const rows = sh.getRange(2, 1, lastRow - 1, 4).getValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      const g = parseInt(rows[i][1], 10);
      const c = parseInt(rows[i][2], 10);
      const s = parseInt(rows[i][3], 10);
      if ((g === 9 && c === 30) || (g === 6 && c === 20 && s === 40)) {
        sh.deleteRow(i + 2);
        deleted++;
      }
    }
  });

  SpreadsheetApp.getUi().alert('已清除系統測試資料（9-30-* 與 6-20-40），共刪除 ' + deleted + ' 列。');
}

/**
 * 選配：透過 PropertiesService 設定班級通關密語（嚴禁寫死在程式碼中）
 */
function promptSetPasscode() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt(
    '設定班級通關密語（選配）',
    '輸入通關密語後，請將相同字串填入 shared/config.js 的 CLASS_PASSCODE。\n（留空並按確定代表關閉通關密語檢查）',
    ui.ButtonSet.OK_CANCEL
  );
  if (res.getSelectedButton() === ui.Button.OK) {
    const code = String(res.getResponseText() || '').trim();
    PropertiesService.getScriptProperties().setProperty('CLASS_PASSCODE', code);
    ui.alert(code ? '已啟用班級通關密語。' : '已關閉班級通關密語。');
  }
}

/* ======================== 安全檢核與工具函式 ======================== */

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSalt() {
  const props = PropertiesService.getScriptProperties();
  let salt = props.getProperty('PIN_SALT');
  if (!salt) {
    salt = Utilities.getUuid();
    props.setProperty('PIN_SALT', salt);
  }
  return salt;
}

function hashPin(studentKey, pin) {
  const raw = studentKey + ':' + pin + ':' + getSalt();
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function checkPasscode(incoming) {
  const expected = PropertiesService.getScriptProperties().getProperty('CLASS_PASSCODE') || '';
  if (!expected) return true;
  return String(incoming || '').trim() === expected;
}

function validateIdentity(studentKey, grade, cls, seat, pin) {
  if (!/^\d{1,2}-\d{1,2}-\d{1,2}$/.test(String(studentKey || ''))) {
    return '學生代號格式不正確。';
  }
  const g = parseInt(grade, 10);
  const c = parseInt(cls, 10);
  const s = parseInt(seat, 10);
  if (isNaN(g) || g < 1 || g > 9) return '年級數字超出合理範圍。';
  if (isNaN(c) || c < 1 || c > 30) return '班級數字超出合理範圍。';
  if (isNaN(s) || s < 1 || s > 50) return '座號數字超出合理範圍。';
  if (studentKey !== (g + '-' + c + '-' + s)) return '學生代號與年級班級座號不一致。';
  if (!/^\d{4}$/.test(String(pin || ''))) return '4 碼暗號必須為 4 位數字。';
  return '';
}

function findRowByKey(sheet, key) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const target = String(key).trim();
  const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  // 由下往上掃描：若有舊資料重複列，一律取最新一筆
  for (let i = rows.length - 1; i >= 0; i--) {
    const cellA = rows[i][0];
    if (!(cellA instanceof Date) && String(cellA).trim() === target) {
      return i + 2;
    }
    // 向下相容：舊資料 A 欄被試算表自動轉成 Date（如 2006-2-20）時，改以 B(年級)-C(班級)-D(座號) 比對
    const g = parseInt(rows[i][1], 10);
    const c = parseInt(rows[i][2], 10);
    const s = parseInt(rows[i][3], 10);
    if (!isNaN(g) && !isNaN(c) && !isNaN(s) && (g + '-' + c + '-' + s) === target) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * 寫入指定列前先將指定欄位設為純文字（@），防止 Google 試算表將 "6-2-20" 或 "4/4" 自動轉成日期
 */
function writeRowWithTextCols(sheet, rowIndex, rowVals, textCols) {
  (textCols || []).forEach(function (col) {
    sheet.getRange(rowIndex, col).setNumberFormat('@');
  });
  sheet.getRange(rowIndex, 1, 1, rowVals.length).setValues([rowVals]);
}

function nowTaipeiString() {
  return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
}

/* ======================== Web App API 入口 ======================== */

/**
 * GET: 依「學生代號 + 4 碼暗號」一次取回 L01~L06 所有已存進度
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    if (!checkPasscode(params.passcode)) {
      return jsonResponse({ ok: false, error: '班級通關密語不符。' });
    }
    if (params.action !== 'loadAll') {
      return jsonResponse({ ok: true, status: 'Vibe Coding GAS Ready' });
    }

    const studentKey = String(params.studentKey || '').trim();
    const pin = String(params.pin || '').trim();
    const parts = studentKey.split('-');
    if (parts.length !== 3) {
      return jsonResponse({ ok: false, error: '學生代號格式不正確。' });
    }
    const idErr = validateIdentity(studentKey, parts[0], parts[1], parts[2], pin);
    if (idErr) {
      return jsonResponse({ ok: false, error: idErr });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const overview = ss.getSheetByName(OVERVIEW_SHEET);
    if (!overview) {
      return jsonResponse({ ok: true, lessons: {} });
    }

    const ovRow = findRowByKey(overview, studentKey);
    if (ovRow === -1) {
      return jsonResponse({ ok: true, lessons: {} });
    }

    const savedHash = String(overview.getRange(ovRow, 5).getValue() || '').trim();
    if (savedHash && savedHash !== hashPin(studentKey, pin)) {
      return jsonResponse({ ok: false, error: '4 碼暗號不正確喔！請確認數字，或請老師協助重設。' });
    }

    const lessons = {};
    VALID_LESSONS.forEach(function (lid) {
      const sh = ss.getSheetByName(lid);
      if (!sh) return;
      const r = findRowByKey(sh, studentKey);
      if (r !== -1) {
        const rawPayload = String(sh.getRange(r, 8).getValue() || '').trim();
        if (rawPayload) lessons[lid] = rawPayload;
      }
    });

    return jsonResponse({ ok: true, lessons: lessons });
  } catch (err) {
    return jsonResponse({ ok: false, error: '伺服器讀取異常，請稍後再試。' });
  }
}

/**
 * POST: 暫存（checkpoint）或繳交（submit）單堂課進度，並同步更新總進度總覽
 * 併發最佳化：驗證與雜湊於鎖外完成、整列批次讀寫減少 RPC、28 秒鎖定＋釋放前強制 flush()
 */
function doPost(e) {
  let hasLock = false;
  const lock = LockService.getScriptLock();
  try {
    // 0. 鎖外先完成 JSON 解析、欄位驗證與 PIN 雜湊，把鎖定時間壓到最短
    const bodyText = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(bodyText);

    if (!checkPasscode(data.passcode)) {
      return jsonResponse({ ok: false, error: '班級通關密語不符。' });
    }
    if (data.action !== 'save') {
      return jsonResponse({ ok: false, error: '不支援的操作類型。' });
    }

    const lessonId = String(data.lessonId || '').trim();
    const lessonIdx = VALID_LESSONS.indexOf(lessonId);
    if (lessonIdx === -1) {
      return jsonResponse({ ok: false, error: '無效的課程編號。' });
    }

    const studentKey = String(data.studentKey || '').trim();
    const idErr = validateIdentity(studentKey, data.grade, data.cls, data.seat, data.pin);
    if (idErr) {
      return jsonResponse({ ok: false, error: idErr });
    }

    const payloadStr = String(data.payload || '');
    if (!payloadStr || payloadStr.length > MAX_PAYLOAD_LEN) {
      return jsonResponse({ ok: false, error: '作答資料長度超出安全上限。' });
    }

    const summaryStr = JSON.stringify(data.summary || {}).slice(0, MAX_SUMMARY_LEN);
    const modeLabel = data.mode === 'submit' ? '已繳交' : '暫存中';
    const stars = Math.max(0, Math.min(10, parseInt(data.stars, 10) || 0));
    const maxStars = Math.max(1, Math.min(10, parseInt(data.maxStars, 10) || 4));
    const starText = stars + '/' + maxStars;
    const nowStr = nowTaipeiString();
    const pinHash = hashPin(studentKey, String(data.pin));

    // 進入試算表寫入臨界區（最多排隊等候 28 秒，足以吸收 16~30 位學生同秒點擊）
    hasLock = lock.tryLock(28000);
    if (!hasLock) {
      return jsonResponse({
        ok: false,
        retryable: true,
        error: '目前同時按存檔的同學較多，系統正在排隊，請稍候自動重試。'
      });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let overview = ss.getSheetByName(OVERVIEW_SHEET);
    let lessonSheet = ss.getSheetByName(lessonId);
    if (!overview || !lessonSheet || overview.getLastRow() === 0 || lessonSheet.getLastRow() === 0) {
      setupSheets();
      overview = ss.getSheetByName(OVERVIEW_SHEET);
      lessonSheet = ss.getSheetByName(lessonId);
    }

    // 1. 一次整表讀出「總進度總覽」，核對 PIN 並在記憶體組裝整列後一次寫回
    const ovLastRow = overview.getLastRow();
    let ovRow = -1;
    let ovRowVals = [
      studentKey, Number(data.grade), Number(data.cls), Number(data.seat), pinHash,
      '', '', '', '', '', '', '', '', nowStr
    ];

    if (ovLastRow >= 2) {
      const ovAll = overview.getRange(2, 1, ovLastRow - 1, 14).getValues();
      for (let i = ovAll.length - 1; i >= 0; i--) {
        const row = ovAll[i];
        const cellA = row[0];
        const g = parseInt(row[1], 10);
        const c = parseInt(row[2], 10);
        const s = parseInt(row[3], 10);
        const directMatch = !(cellA instanceof Date) && String(cellA).trim() === studentKey;
        const fallbackMatch = !isNaN(g) && !isNaN(c) && !isNaN(s) && (g + '-' + c + '-' + s) === studentKey;
        if (directMatch || fallbackMatch) {
          ovRow = i + 2;
          const existingHash = String(row[4] || '').trim();
          if (existingHash && existingHash !== pinHash) {
            return jsonResponse({
              ok: false,
              error: '這組年級、班級、座號已經設定過另一組 4 碼暗號！請輸入原本的暗號，或請老師協助重設。'
            });
          }
          ovRowVals = row.slice(0, 14);
          ovRowVals[0] = studentKey;
          ovRowVals[1] = Number(data.grade);
          ovRowVals[2] = Number(data.cls);
          ovRowVals[3] = Number(data.seat);
          if (!existingHash) ovRowVals[4] = pinHash;
          break;
        }
      }
    }

    // 更新該課集星狀態、遊戲名稱、網站網址與最後更新時間
    ovRowVals[5 + lessonIdx] = modeLabel + ' ★' + starText;
    if (data.summary && data.summary.gameTitle) {
      ovRowVals[11] = String(data.summary.gameTitle).slice(0, 60);
    }
    if (data.summary && data.summary.pubTitle) {
      ovRowVals[11] = String(data.summary.pubTitle).slice(0, 60);
    }
    if (data.summary && data.summary.siteUrl && /^https:\/\/[^\s]+$/i.test(String(data.summary.siteUrl))) {
      ovRowVals[12] = String(data.summary.siteUrl).slice(0, 300);
    }
    ovRowVals[13] = nowStr;

    const targetOvRow = ovRow === -1 ? (ovLastRow + 1) : ovRow;
    const ovRange = overview.getRange(targetOvRow, 1, 1, 14);
    ovRange.setNumberFormats([OVERVIEW_FORMATS]);
    ovRange.setValues([ovRowVals]);

    // 2. 更新該堂課工作表（整列一次套用格式並寫入）
    const lessonRowVals = [
      studentKey, Number(data.grade), Number(data.cls), Number(data.seat),
      modeLabel, starText, summaryStr, payloadStr, nowStr
    ];
    const lRow = findRowByKey(lessonSheet, studentKey);
    const targetLRow = lRow === -1 ? (lessonSheet.getLastRow() + 1) : lRow;
    const lRange = lessonSheet.getRange(targetLRow, 1, 1, 9);
    lRange.setNumberFormats([LESSON_FORMATS]);
    lRange.setValues([lessonRowVals]);

    // 釋放鎖前強制 flush，確保下一位排隊學生立即讀到最新列數不覆寫
    SpreadsheetApp.flush();

    return jsonResponse({ ok: true, updatedAt: nowStr, stars: stars });
  } catch (err) {
    return jsonResponse({ ok: false, retryable: true, error: '存檔時發生錯誤，請稍後再試一次。' });
  } finally {
    if (hasLock) lock.releaseLock();
  }
}
