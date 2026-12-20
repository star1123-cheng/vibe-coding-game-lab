/**
 * Vibe Coding 六堂課共用互動學習單引擎（Zero-XSS、本機＋GAS 試算表雙軌、跨課資料接力）
 */
(function () {
  'use strict';

  const PROFILE_KEY = 'vc_course_profile_v2';
  const lessonStorageKey = id => `vc_course_${id}_v2`;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function cleanDigits(val, maxLen) {
    return String(val || '').replace(/\D/g, '').slice(0, maxLen);
  }

  function normNumStr(val) {
    const d = String(val || '').replace(/\D/g, '');
    if (!d) return '';
    const n = parseInt(d, 10);
    return isNaN(n) ? '' : String(n);
  }

  function isSafeHttpUrl(url) {
    if (!url) return false;
    return /^https?:\/\/[^\s]+$/i.test(String(url).trim());
  }

  function idKeyOf(idObj) {
    if (!idObj) return '';
    const g = normNumStr(idObj.grade);
    const c = normNumStr(idObj.cls);
    const s = normNumStr(idObj.seat);
    if (!g || !c || !s) return '';
    return `${g}-${c}-${s}`;
  }

  function idReadable(idObj) {
    return `${idObj.grade}年${idObj.cls}班${idObj.seat}號`;
  }

  function loadProfile() {
    let urlCode = '';
    try {
      urlCode = (new URLSearchParams(window.location.search).get('code') || '').trim();
    } catch (e) {}
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return { grade: '', cls: '', seat: '', pin: '', ownerKey: '', passcode: urlCode };
      const parsed = JSON.parse(raw);
      return {
        grade: parsed.grade || '',
        cls: parsed.cls || '',
        seat: parsed.seat || '',
        pin: parsed.pin || '',
        ownerKey: parsed.ownerKey || '',
        passcode: urlCode || parsed.passcode || ''
      };
    } catch (e) {
      return { grade: '', cls: '', seat: '', pin: '', ownerKey: '', passcode: urlCode };
    }
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (e) {}
  }

  function loadLessonRaw(lessonId) {
    try {
      const raw = localStorage.getItem(lessonStorageKey(lessonId));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveLessonRaw(lessonId, obj) {
    try {
      localStorage.setItem(lessonStorageKey(lessonId), JSON.stringify(obj));
    } catch (e) {}
  }

  function clearAllLocalLessons() {
    const cfg = window.VC_CONFIG || { LESSONS: [] };
    (cfg.LESSONS || []).forEach(l => {
      try { localStorage.removeItem(lessonStorageKey(l.id)); } catch (e) {}
    });
  }

  function hasAnyCourseWork() {
    const cfg = window.VC_CONFIG || { LESSONS: [] };
    return (cfg.LESSONS || []).some(l => {
      const st = loadLessonRaw(l.id);
      if (!st || !st.data) return false;
      return Object.values(st.data).some(v => (Array.isArray(v) ? v.length > 0 : String(v || '').trim().length > 0));
    });
  }

  /* ========================================================================
   * 建立每課共用的頂部導覽、彈窗與底部元件骨架
   * ======================================================================== */
  function injectChrome(opts) {
    // 1. 教師預覽列
    const adminBanner = document.createElement('div');
    adminBanner.id = 'adminBanner';
    adminBanner.className = 'admin-banner hidden';
    const adminText = document.createElement('span');
    adminText.textContent = '教師預覽模式（#admin）：已展開本課所有作答區（若尚未填身分將自動帶入示範身分）';
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.id = 'exitAdminBtn';
    exitBtn.textContent = '退出教師模式';
    adminBanner.append(adminText, exitBtn);
    document.body.prepend(adminBanner);

    // 2. Sticky Topbar
    const topbar = document.createElement('div');
    topbar.className = 'topbar';
    const inner = document.createElement('div');
    inner.className = 'topbar-inner';

    const idRow = document.createElement('div');
    idRow.className = 'id-row';

    const navLeft = document.createElement('div');
    navLeft.style.cssText = 'display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap;';

    const back = document.createElement('a');
    back.className = 'home-back';
    back.href = '../index.html';
    back.textContent = '🏠 課程目錄';

    const gHelp = document.createElement('button');
    gHelp.type = 'button';
    gHelp.className = 'home-back';
    gHelp.id = 'googleLoginHelpBtn';
    gHelp.style.cssText = 'background:#f0f9ff; border-color:#7dd3fc; color:#0369a1;';
    gHelp.textContent = '🔑 Google 登入教學';

    navLeft.append(back, gHelp);
    idRow.appendChild(navLeft);

    const idBox = document.createElement('div');
    idBox.id = 'idBox';
    idBox.className = 'id-box';

    const lblMain = document.createElement('span');
    lblMain.className = 'id-label-main';
    lblMain.textContent = '我是誰';
    idBox.appendChild(lblMain);

    const fields = [
      { id: 'idGrade', text: '年級', max: 2, ph: '5', cls: 'idnum' },
      { id: 'idClass', text: '班級', max: 2, ph: '1', cls: 'idnum' },
      { id: 'idStudent', text: '座號', max: 2, ph: '1', cls: 'idnum' },
      { id: 'idPin', text: '4 碼暗號', max: 4, ph: '1234', cls: 'idnum pin', title: '自設 4 位數字，保護進度不被別人拿走' }
    ];
    fields.forEach(f => {
      const lb = document.createElement('label');
      lb.className = 'id-field';
      if (f.title) lb.title = f.title;
      lb.append(document.createTextNode(f.text + ' '));
      const inp = document.createElement('input');
      inp.id = f.id;
      inp.className = f.cls;
      inp.type = 'text';
      inp.inputMode = 'numeric';
      inp.maxLength = f.max;
      inp.placeholder = f.ph;
      inp.setAttribute('aria-label', f.text);
      lb.appendChild(inp);
      idBox.appendChild(lb);
    });

    const idNeed = document.createElement('span');
    idNeed.id = 'idNeed';
    idNeed.className = 'id-status-need';
    idNeed.textContent = '← 先填年級、班級、座號與暗號';
    const idOk = document.createElement('span');
    idOk.id = 'idOk';
    idOk.className = 'id-status-ok hidden';
    idOk.textContent = '✓ 已記住';
    idBox.append(idNeed, idOk);

    const progWrap = document.createElement('div');
    progWrap.className = 'prog-wrap';
    const progTxt = document.createElement('span');
    progTxt.id = 'progTxt';
    progTxt.className = 'prog-txt';
    progTxt.textContent = `★ 0／${opts.stars.length}`;
    const progTrack = document.createElement('div');
    progTrack.className = 'prog-track';
    const progBar = document.createElement('div');
    progBar.id = 'progBar';
    progBar.className = 'prog-bar';
    progTrack.appendChild(progBar);
    progWrap.append(progTxt, progTrack);

    idRow.append(idBox, progWrap);

    const stepper = document.createElement('nav');
    stepper.id = 'stepper';
    stepper.className = 'stepper';
    stepper.setAttribute('aria-label', '本課學習步驟');

    inner.append(idRow, stepper);
    topbar.appendChild(inner);
    adminBanner.after(topbar);

    // 3. 共用底部暫存列與上/下一步（插在 main 結尾）
    const main = $('#main');
    if (main) {
      const ckpt = document.createElement('div');
      ckpt.id = 'ckptBar';
      ckpt.className = 'ckptbar hidden';
      const ckLeft = document.createElement('div');
      const ckInfo = document.createElement('div');
      ckInfo.className = 'ckpt-info';
      ckInfo.textContent = '寫不完沒關係！先存起來，下節課輸入同一組「年級、班級、座號、4 碼暗號」就能拿回來繼續寫。';
      const ckStat = document.createElement('div');
      ckStat.id = 'ckStat';
      ckStat.style.cssText = 'font-size:0.86rem; font-weight:800; color:var(--teal); margin-top:3px;';
      ckLeft.append(ckInfo, ckStat);

      const ckRight = document.createElement('div');
      ckRight.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px;';
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.id = 'ckSaveBtn';
      saveBtn.className = 'btn btn-amber btn-sm';
      saveBtn.textContent = '💾 先存檔交一次';
      const expBtn = document.createElement('button');
      expBtn.type = 'button';
      expBtn.id = 'ckExportBtn';
      expBtn.className = 'btn btn-ghost btn-sm';
      expBtn.textContent = '下載 .json 備份';
      ckRight.append(saveBtn, expBtn);
      ckpt.append(ckLeft, ckRight);

      const nav = document.createElement('div');
      nav.className = 'stepnav';
      const prev = document.createElement('button');
      prev.type = 'button';
      prev.id = 'prevBtn';
      prev.className = 'btn btn-ghost';
      prev.textContent = '← 上一步';
      const ind = document.createElement('span');
      ind.id = 'stepIndicator';
      ind.className = 'cute';
      ind.style.cssText = 'font-weight:700; color:var(--ink-muted);';
      const next = document.createElement('button');
      next.type = 'button';
      next.id = 'nextBtn';
      next.className = 'btn btn-coral';
      next.textContent = '下一步 →';
      nav.append(prev, ind, next);

      main.append(ckpt, nav);
    }

    // 4. 全域 Toast / StarPop / Modal / FileInput / PrintReport
    const extras = [
      { id: 'jsonFileInput', tag: 'input', cls: 'hidden', attrs: { type: 'file', accept: 'application/json,.json' } },
      { id: 'printReport', tag: 'div' },
      { id: 'toast', tag: 'div', attrs: { role: 'status', 'aria-live': 'polite' } }
    ];
    extras.forEach(e => {
      if (!document.getElementById(e.id)) {
        const el = document.createElement(e.tag);
        el.id = e.id;
        if (e.cls) el.className = e.cls;
        if (e.attrs) Object.entries(e.attrs).forEach(([k, v]) => el.setAttribute(k, v));
        document.body.appendChild(el);
      }
    });

    if (!$('#starPop')) {
      const sp = document.createElement('div');
      sp.id = 'starPop';
      sp.className = 'hidden';
      sp.setAttribute('role', 'status');
      const bs = document.createElement('span');
      bs.className = 'bigstar';
      bs.textContent = '★';
      const wrap = document.createElement('div');
      const t = document.createElement('div');
      t.id = 'starPopTitle';
      t.style.cssText = 'font-weight:900; color:#92400e; font-size:1.05rem;';
      const s = document.createElement('div');
      s.id = 'starPopSub';
      s.style.cssText = 'font-weight:700; color:#b45309; font-size:0.88rem;';
      wrap.append(t, s);
      sp.append(bs, wrap);
      document.body.appendChild(sp);
    }

    if (!$('#modalBackdrop')) {
      const mb = document.createElement('div');
      mb.id = 'modalBackdrop';
      mb.className = 'modal-backdrop hidden';
      mb.setAttribute('role', 'dialog');
      mb.setAttribute('aria-modal', 'true');
      const box = document.createElement('div');
      box.id = 'modalBox';
      box.className = 'modal-box';
      mb.appendChild(box);
      document.body.appendChild(mb);
    }
  }

  /* ========================================================================
   * 啟動單堂課互動引擎
   * ======================================================================== */
  function initLesson(opts) {
    const cfg = window.VC_CONFIG || {};
    injectChrome(opts);

    const totalSteps = $$('section.step').length;
    let profile = loadProfile();
    let isAdmin = window.location.hash === '#admin';
    let toastTimer = null;
    let starPopTimer = null;
    let prevStars = {};

    function freshLessonState() {
      return {
        lessonId: opts.lessonId,
        step: 1,
        opened: {},
        quizzes: {},
        data: JSON.parse(JSON.stringify(opts.defaultData || {}))
      };
    }

    let state = freshLessonState();
    const saved = loadLessonRaw(opts.lessonId);
    if (saved && typeof saved === 'object') {
      state = {
        ...state,
        ...saved,
        opened: { ...(saved.opened || {}) },
        quizzes: { ...(saved.quizzes || {}) },
        data: { ...state.data, ...(saved.data || {}) }
      };
    }

    if (isAdmin) {
      $('#adminBanner').classList.remove('hidden');
      if (!idKeyOf(profile)) {
        profile = { grade: '5', cls: '1', seat: '1', pin: '0000', ownerKey: '5-1-1' };
      }
    }

    function showToast(msg) {
      const el = $('#toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }

    function showStarPop(label) {
      const pop = $('#starPop');
      $('#starPopTitle').textContent = `★ 拿到「${label}」星星了！`;
      $('#starPopSub').textContent = '做得很棒，繼續往下一關前進吧！';
      pop.classList.remove('hidden');
      clearTimeout(starPopTimer);
      starPopTimer = setTimeout(() => pop.classList.add('hidden'), 2600);
    }

    function closeModal() {
      $('#modalBackdrop').classList.add('hidden');
    }

    function openFailModal(title, bodyText, focusSel) {
      const box = $('#modalBox');
      box.className = 'modal-box';
      box.textContent = '';

      const h3 = document.createElement('h3');
      h3.style.cssText = 'margin:0 0 10px; font-size:1.35rem; color:#e11d48; font-weight:900;';
      h3.textContent = '⚠️ ' + title;

      const p = document.createElement('p');
      p.style.cssText = 'margin:0 0 18px; font-size:1.02rem; color:#334155; font-weight:600; line-height:1.65;';
      p.textContent = bodyText;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-coral';
      btn.textContent = '我知道了，馬上去填';
      btn.addEventListener('click', () => {
        closeModal();
        if (focusSel) {
          const t = $(focusSel);
          if (t) t.focus();
        }
      });

      box.append(h3, p, btn);
      $('#modalBackdrop').classList.remove('hidden');
    }

    function validateId(requirePin = true) {
      const g = parseInt(profile.grade, 10);
      const c = parseInt(profile.cls, 10);
      const s = parseInt(profile.seat, 10);
      const p = profile.pin || '';
      if (!g || g < (cfg.GRADE_MIN || 1) || g > (cfg.GRADE_MAX || 9)) {
        return { ok: false, msg: `請填寫正確的年級（${cfg.GRADE_MIN || 3}～${cfg.GRADE_MAX || 6}）。`, focus: '#idGrade' };
      }
      if (!c || c < (cfg.CLASS_MIN || 1) || c > (cfg.CLASS_MAX || 20)) {
        return { ok: false, msg: `請填寫正確的班級（${cfg.CLASS_MIN || 1}～${cfg.CLASS_MAX || 20}）。`, focus: '#idClass' };
      }
      if (!s || s < (cfg.SEAT_MIN || 1) || s > (cfg.SEAT_MAX || 40)) {
        return { ok: false, msg: `請填寫正確的座號（${cfg.SEAT_MIN || 1}～${cfg.SEAT_MAX || 40}）。`, focus: '#idStudent' };
      }
      if (requirePin && p.length !== 4) {
        return { ok: false, msg: '請設定 4 位數字的「4 碼暗號」，保護進度不被別人拿走。', focus: '#idPin' };
      }
      return { ok: true };
    }

    function persist() {
      saveLessonRaw(opts.lessonId, state);
      saveProfile(profile);
    }

    function renderIdStatus() {
      const ok = validateId(true).ok;
      $('#idBox').classList.toggle('idwarn', !ok);
      $('#idNeed').classList.toggle('hidden', ok);
      $('#idOk').classList.toggle('hidden', !ok);
    }

    function evalAll() {
      const res = opts.evaluate(state.data, state.quizzes);
      const stars = {};
      opts.stars.forEach(st => {
        const list = res[st.key] || [];
        stars[st.key] = list.length > 0 && list.every(item => item.ok);
      });
      return { map: res, stars };
    }

    function renderChecksAndStars(allowPop) {
      const { map, stars } = evalAll();

      opts.stars.forEach(st => {
        const ul = $(`#ck_${st.key}`);
        if (ul) {
          ul.textContent = '';
          (map[st.key] || []).forEach(item => {
            const li = document.createElement('li');
            li.className = item.ok ? 'ck-ok' : 'ck-todo';
            li.textContent = (item.ok ? '✓ ' : '☐ ') + item.text;
            ul.appendChild(li);
          });
        }
        const got = Boolean(stars[st.key]);
        const badge = $(`[data-star-badge="${st.key}"]`);
        if (badge) {
          badge.textContent = got ? '★ 拿到這顆星了！' : '☆ 尚未集星';
          badge.classList.toggle('got', got);
        }
        if (allowPop && got && !prevStars[st.key]) {
          showStarPop(st.label);
        }
        prevStars[st.key] = got;
      });

      const count = Object.values(stars).filter(Boolean).length;
      const total = opts.stars.length;
      $('#progTxt').textContent = `★ ${count}／${total}`;
      $('#progBar').style.width = `${Math.round((count / Math.max(1, total)) * 100)}%`;

      const finalBadge = $('#finalStarBadge');
      if (finalBadge) {
        finalBadge.textContent = `★ ${count}／${total}`;
        finalBadge.classList.toggle('got', count === total);
      }

      // 步驟導覽圓點
      const nav = $('#stepper');
      nav.textContent = '';
      const stepStarMap = {};
      opts.stars.forEach(st => { stepStarMap[st.step] = Boolean(stars[st.key]); });

      for (let i = 1; i <= totalSteps; i++) {
        const item = document.createElement('div');
        item.className = 'step-item';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stepdot';
        btn.title = `第 ${i} 步`;

        let done = false;
        if (i === 1) done = validateId(true).ok;
        else if (i in stepStarMap) done = stepStarMap[i];
        else if (i === totalSteps) done = count === total;
        else if (opts.stepDoneCheck) done = Boolean(opts.stepDoneCheck(i, state));

        if (i === state.step) {
          btn.classList.add('current');
          btn.setAttribute('aria-current', 'step');
          btn.textContent = String(i);
        } else if (done) {
          btn.classList.add('done');
          btn.textContent = '✓';
        } else {
          btn.textContent = String(i);
        }
        btn.addEventListener('click', () => goStep(i));
        item.appendChild(btn);
        if (i < totalSteps) {
          const line = document.createElement('div');
          line.className = 'stepline' + (done ? ' done' : '');
          item.appendChild(line);
        }
        nav.appendChild(item);
      }

      // Step 1 星星小卡總覽
      const starGrid = $('#starGrid');
      if (starGrid) {
        starGrid.textContent = '';
        opts.stars.forEach((st, idx) => {
          const got = Boolean(stars[st.key]);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'starmini' + (got ? ' got' : '');
          card.addEventListener('click', () => goStep(st.step));
          const ico = document.createElement('div');
          ico.className = 'starmini-icon';
          ico.textContent = got ? '★' : '☆';
          const num = document.createElement('div');
          num.className = 'starmini-num';
          num.textContent = `第 ${idx + 1} 顆星 · Step ${st.step}`;
          const ttl = document.createElement('div');
          ttl.className = 'starmini-title';
          ttl.textContent = st.label;
          card.append(ico, num, ttl);
          starGrid.appendChild(card);
        });
      }

      // 最後一步總覽清單
      const sumList = $('#summaryList');
      if (sumList) {
        sumList.textContent = '';
        opts.stars.forEach((st, idx) => {
          const got = Boolean(stars[st.key]);
          const row = document.createElement('div');
          row.className = 'summary-row' + (got ? ' got' : '');
          const left = document.createElement('div');
          const title = document.createElement('div');
          title.style.fontWeight = '900';
          title.textContent = `${got ? '★' : '☆'} 第 ${idx + 1} 顆星：${st.label}`;
          const prev = document.createElement('div');
          prev.className = 'summary-preview';
          prev.textContent = st.preview ? st.preview(state.data) : (got ? '已完成！' : '尚未完成');
          left.append(title, prev);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-sm ' + (got ? 'btn-ghost' : 'btn-coral');
          btn.textContent = got ? '去修改' : '去完成 →';
          btn.addEventListener('click', () => goStep(st.step));
          row.append(left, btn);
          sumList.appendChild(row);
        });
      }
    }

    function renderScaffolding() {
      $$('[data-fill]').forEach(fill => {
        const s = fill.getAttribute('data-fill');
        const opened = isAdmin || Boolean(state.opened[s]);
        fill.classList.toggle('hidden', !opened);
        const ow = $(`[data-openwrap="${s}"]`);
        if (ow) ow.classList.toggle('hidden', opened);
      });
    }

    function renderStepVisibility() {
      $$('section.step').forEach(sec => {
        const s = Number(sec.getAttribute('data-step'));
        sec.classList.toggle('active', s === state.step);
      });
      $('#stepIndicator').textContent = `${state.step} / ${totalSteps}`;
      $('#prevBtn').classList.toggle('hidden', state.step === 1);
      $('#nextBtn').classList.toggle('hidden', state.step === totalSteps);
      $('#ckptBar').classList.toggle('hidden', state.step === 1 || state.step === totalSteps);
    }

    function syncInputsFromState() {
      $('#idGrade').value = profile.grade || '';
      $('#idClass').value = profile.cls || '';
      $('#idStudent').value = profile.seat || '';
      $('#idPin').value = profile.pin || '';

      $$('[data-k]').forEach(el => {
        const k = el.getAttribute('data-k');
        el.value = state.data[k] || '';
      });

      $$('[data-chips]').forEach(group => {
        const k = group.getAttribute('data-chips');
        const multi = group.getAttribute('data-multi') === 'true';
        const cur = state.data[k];
        $$('.chip', group).forEach(btn => {
          const val = btn.getAttribute('data-val');
          const active = multi ? (Array.isArray(cur) && cur.includes(val)) : (cur === val);
          btn.classList.toggle('on', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      });
    }

    function renderAll(allowPop = false) {
      renderIdStatus();
      renderScaffolding();
      if (opts.onRender) opts.onRender(state, api);
      renderChecksAndStars(allowPop);
      renderStepVisibility();
    }

    function goStep(n) {
      state.step = Math.max(1, Math.min(totalSteps, n));
      persist();
      renderStepVisibility();
      renderChecksAndStars(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /* ---------- 共用電腦身分防誤蓋 ---------- */
    function handleIdChange() {
      const nextProf = {
        grade: normNumStr(cleanDigits($('#idGrade').value, 2)),
        cls: normNumStr(cleanDigits($('#idClass').value, 2)),
        seat: normNumStr(cleanDigits($('#idStudent').value, 2)),
        pin: cleanDigits($('#idPin').value, 4),
        ownerKey: profile.ownerKey,
        passcode: profile.passcode || ''
      };
      $('#idGrade').value = nextProf.grade;
      $('#idClass').value = nextProf.cls;
      $('#idStudent').value = nextProf.seat;
      $('#idPin').value = nextProf.pin;

      const newKey = idKeyOf(nextProf);
      if (profile.ownerKey && newKey && newKey !== profile.ownerKey && hasAnyCourseWork() && !isAdmin) {
        const [og, oc, os] = profile.ownerKey.split('-');
        const ok = window.confirm(
          `這台電腦上現在的作答是 ${og}年${oc}班${os}號 的，你填的是 ${idReadable(nextProf)}。\n要清掉換成你的嗎？（對方如果按過「先存檔交一次」，之後還是拿得回來。）`
        );
        if (!ok) {
          syncInputsFromState();
          return;
        }
        clearAllLocalLessons();
        const keepStep = state.step;
        state = freshLessonState();
        state.step = keepStep;
        profile = { ...nextProf, ownerKey: newKey };
        prevStars = {};
        persist();
        syncInputsFromState();
        renderAll(false);
        showToast(`已清空舊草稿，現在切換為 ${idReadable(profile)}`);
        return;
      }

      profile = { ...nextProf, ownerKey: newKey || (hasAnyCourseWork() ? profile.ownerKey : '') };
      persist();
      renderIdStatus();
    }

    /* ---------- Google Apps Script 試算表後端通訊 ---------- */
    let isSaving = false;

    async function saveToGas(mode) {
      if (isSaving) {
        showToast('正在幫你存檔中，請稍等一下不要連點喔！');
        return;
      }
      const check = validateId(true);
      if (!check.ok) {
        openFailModal('還不能存檔或繳交！', check.msg, check.focus);
        return;
      }
      const { stars } = evalAll();
      const starCount = Object.values(stars).filter(Boolean).length;
      const total = opts.stars.length;

      if (!cfg.GAS_URL) {
        persist();
        const t = new Date().toLocaleTimeString('zh-TW', { hour12: false });
        const msg = mode === 'submit'
          ? `✓ 已於 ${t} 完成本機存檔（★ ${starCount}／${total}）。目前尚未接上 Google 試算表，請點「下載 .json 備份」保存進度！`
          : `✓ 已幫你存進這台電腦（${t}）。下週如果會換電腦，請按右邊「下載 .json 備份」帶走喔！`;
        const ck = $('#ckStat');
        const sb = $('#submitStat');
        if (ck) ck.textContent = msg;
        if (sb) { sb.textContent = msg; sb.style.color = 'var(--teal)'; }
        showToast('本機存檔成功！');
        return;
      }

      const summaryObj = opts.buildCloudSummary ? opts.buildCloudSummary(state.data, starCount, total) : {};
      const body = {
        action: 'save',
        passcode: profile.passcode || cfg.CLASS_PASSCODE || '',
        lessonId: opts.lessonId,
        mode,
        studentKey: idKeyOf(profile),
        grade: normNumStr(profile.grade),
        cls: normNumStr(profile.cls),
        seat: normNumStr(profile.seat),
        pin: profile.pin,
        stars: starCount,
        maxStars: total,
        summary: summaryObj,
        payload: JSON.stringify(state)
      };

      const ckBtn = $('#ckSaveBtn');
      const sbBtn = $('#submitBtn');
      isSaving = true;
      if (ckBtn) ckBtn.disabled = true;
      if (sbBtn) sbBtn.disabled = true;

      try {
        const MAX_TRIES = 3;
        let lastJson = null;
        let lastErr = null;
        for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
          if (attempt === 1) {
            showToast(mode === 'submit' ? '正在繳交到 Google 試算表…' : '正在雲端暫存…');
          } else {
            showToast(`同時交作業的人較多，正在自動重試（第 ${attempt} 次）…`);
          }
          try {
            const res = await fetch(cfg.GAS_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify(body)
            });
            const json = await res.json();
            lastJson = json;
            if (json.ok) {
              const t = new Date().toLocaleTimeString('zh-TW', { hour12: false });
              const okMsg = mode === 'submit'
                ? `🎉 繳交成功！（${t}，本課收集 ★ ${starCount}／${total}，之後隨時可以重交更新）`
                : `✓ 已於 ${t} 暫存到雲端試算表！下次用同一組年級、班級、座號、4 碼暗號就能拿回來！`;
              const ck = $('#ckStat');
              const sb = $('#submitStat');
              if (ck) ck.textContent = okMsg;
              if (sb) { sb.textContent = okMsg; sb.style.color = 'var(--teal)'; }
              showToast(mode === 'submit' ? '本課繳交成功！' : '雲端存檔成功！');
              return;
            }
            if (json.error && json.error.includes('通關密語')) {
              const entered = window.prompt('請輸入老師黑板上的「班級通關密語」（輸入一次就會自動記住）：', profile.passcode || '');
              if (entered !== null && entered.trim()) {
                profile.passcode = entered.trim();
                persist();
                body.passcode = profile.passcode;
                attempt--;
                continue;
              }
              openFailModal('存檔沒有成功', json.error);
              return;
            }
            // 若非鎖定／忙碌錯誤（例如 4 碼暗號不符），直接停止重試並回報
            if (!json.retryable) {
              openFailModal('存檔沒有成功', json.error || '請檢查 4 碼暗號是否與第一次設定的相同，或舉手請老師幫忙。');
              return;
            }
          } catch (err) {
            lastErr = err;
          }
          if (attempt < MAX_TRIES) {
            const delayMs = 1200 + Math.floor(Math.random() * 1800) * attempt;
            await new Promise(r => setTimeout(r, delayMs));
          }
        }
        if (lastJson && lastJson.error) {
          openFailModal('存檔沒有成功', lastJson.error);
        } else {
          openFailModal('連線失敗', '目前連不上 Google 試算表，別擔心，你的作品已經存在這台電腦，也可以先下載 .json 備份檔！');
        }
      } finally {
        isSaving = false;
        if (ckBtn) ckBtn.disabled = false;
        if (sbBtn) sbBtn.disabled = false;
      }
    }

    async function loadFromGas() {
      const check = validateId(true);
      const msgEl = $('#resumeMsg');
      if (!check.ok) {
        if (msgEl) { msgEl.style.color = 'var(--rose)'; msgEl.textContent = check.msg; }
        const t = $(check.focus);
        if (t) t.focus();
        return;
      }

      if (!cfg.GAS_URL) {
        if (msgEl) {
          msgEl.style.color = '#92400e';
          msgEl.textContent = '目前為本機模式（尚未接上 Google 試算表），請點右邊「讀取備份檔 (.json)」還原！';
        }
        return;
      }

      try {
        if (msgEl) { msgEl.style.color = 'var(--indigo)'; msgEl.textContent = '正在向雲端試算表尋找你的所有課程進度…'; }
        const qs = new URLSearchParams({
          action: 'loadAll',
          passcode: profile.passcode || cfg.CLASS_PASSCODE || '',
          studentKey: idKeyOf(profile),
          pin: profile.pin
        });
        const res = await fetch(`${cfg.GAS_URL}?${qs.toString()}`);
        const json = await res.json();
        if (!json.ok) {
          if (json.error && json.error.includes('通關密語')) {
            const entered = window.prompt('請輸入老師黑板上的「班級通關密語」（輸入一次就會自動記住）：', profile.passcode || '');
            if (entered !== null && entered.trim()) {
              profile.passcode = entered.trim();
              persist();
              return loadFromGas();
            }
          }
          if (msgEl) { msgEl.style.color = 'var(--rose)'; msgEl.textContent = json.error || '找不到這組座號與暗號的存檔，請確認有沒有打錯喔！'; }
          return;
        }
        const lessonsMap = json.lessons || {};
        let foundCount = 0;
        Object.entries(lessonsMap).forEach(([lid, rawStr]) => {
          try {
            const parsed = JSON.parse(rawStr);
            if (parsed && parsed.data) {
              saveLessonRaw(lid, parsed);
              foundCount++;
            }
          } catch (e) {}
        });

        const curSaved = loadLessonRaw(opts.lessonId);
        if (curSaved && curSaved.data) {
          const base = freshLessonState();
          state = {
            ...base,
            ...curSaved,
            opened: { ...(curSaved.opened || {}) },
            quizzes: { ...(curSaved.quizzes || {}) },
            data: { ...base.data, ...(curSaved.data || {}) }
          };
        }
        profile.ownerKey = idKeyOf(profile);
        persist();
        syncInputsFromState();
        renderAll(false);
        if (msgEl) {
          msgEl.style.color = 'var(--teal)';
          msgEl.textContent = foundCount > 0
            ? `✓ 成功從雲端拿回 ${foundCount} 堂課的紀錄（包含前面寫好的資料）！`
            : '這組座號與暗號目前還沒有雲端存檔，直接往下開始寫吧！';
        }
        showToast('已同步雲端紀錄！');
      } catch (err) {
        if (msgEl) { msgEl.style.color = 'var(--rose)'; msgEl.textContent = '連線失敗，請稍後再試或改用「讀取備份檔 (.json)」。'; }
      }
    }

    /* ---------- 離線 .json 備份（整套 6 課一起打包） ---------- */
    function exportJson() {
      const key = idKeyOf(profile) || 'draft';
      const bundle = { version: 2, profile, lessons: {} };
      (cfg.LESSONS || []).forEach(l => {
        const d = loadLessonRaw(l.id);
        if (d) bundle.lessons[l.id] = d;
      });
      bundle.lessons[opts.lessonId] = state;
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VibeCoding_${key}_${opts.lessonId}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`已下載進度檔 VibeCoding_${key}_${opts.lessonId}.json`);
    }

    function importJson(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          if (!parsed || !parsed.lessons) throw new Error('格式錯誤');
          if (parsed.profile) {
            profile = { ...profile, ...parsed.profile };
            saveProfile(profile);
          }
          Object.entries(parsed.lessons).forEach(([lid, ldata]) => {
            if (ldata && ldata.data) saveLessonRaw(lid, ldata);
          });
          const cur = loadLessonRaw(opts.lessonId);
          if (cur && cur.data) {
            const base = freshLessonState();
            state = { ...base, ...cur, data: { ...base.data, ...cur.data } };
          }
          persist();
          syncInputsFromState();
          renderAll(false);
          showToast('成功讀取進度備份檔！');
        } catch (e) {
          openFailModal('無法讀取這個檔案', '請確認你選的是這套學習單下載的 .json 進度檔喔！');
        }
      };
      reader.readAsText(file);
    }

    /* ---------- 概念暖身選擇題初始化 ---------- */
    function bindQuizzes() {
      $$('[data-quiz]').forEach(box => {
        const qid = box.getAttribute('data-quiz');
        const fb = $('.quiz-fb', box);
        const btns = $$('.quiz-opt', box);

        function applyQuizUI(chosenIdx) {
          btns.forEach((b, idx) => {
            b.classList.remove('right', 'wrong');
            if (idx === chosenIdx) {
              const isOk = b.getAttribute('data-ok') === 'true';
              b.classList.add(isOk ? 'right' : 'wrong');
              if (fb) {
                fb.classList.remove('hidden', 'ok', 'no');
                fb.classList.add(isOk ? 'ok' : 'no');
                fb.textContent = (isOk ? '✓ 答對了！' : '✕ 再想想看：') + (b.getAttribute('data-msg') || '');
              }
            }
          });
        }

        if (typeof state.quizzes[qid] === 'number') {
          applyQuizUI(state.quizzes[qid]);
        }

        btns.forEach((btn, idx) => {
          btn.addEventListener('click', () => {
            state.quizzes[qid] = idx;
            persist();
            applyQuizUI(idx);
            renderChecksAndStars(true);
          });
        });
      });
    }

    /* ---------- 公開給各課腳本的 API ---------- */
    const api = {
      getState: () => state,
      getProfile: () => profile,
      getOtherLesson: lid => loadLessonRaw(lid),
      setField: (k, v) => {
        state.data[k] = v;
        if (!profile.ownerKey && idKeyOf(profile)) profile.ownerKey = idKeyOf(profile);
        persist();
        syncInputsFromState();
        renderAll(true);
      },
      goStep,
      showToast,
      openFailModal,
      closeModal,
      isSafeHttpUrl,
      copyText: async (text, okMsg) => {
        try {
          await navigator.clipboard.writeText(text);
          showToast(okMsg || '📋 已複製到剪貼簿！');
        } catch (e) {
          showToast('無法自動複製，請選取文字後按 Ctrl + C 複製！');
        }
      },
      openGoogleLoginModal: () => showGoogleLoginGuide(),
      openCueModal: (titleText, sections) => {
        const box = $('#modalBox');
        box.className = 'modal-box cue-card';
        box.textContent = '';
        const head = document.createElement('div');
        head.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;';
        const h3 = document.createElement('h3');
        h3.style.cssText = 'margin:0; font-size:1.45rem; color:#152c4b; font-weight:900;';
        h3.textContent = titleText;
        const cbtn = document.createElement('button');
        cbtn.type = 'button';
        cbtn.className = 'btn btn-ghost btn-sm';
        cbtn.textContent = '關閉';
        cbtn.addEventListener('click', closeModal);
        head.append(h3, cbtn);
        box.appendChild(head);
        sections.forEach(s => {
          const item = document.createElement('div');
          item.className = 'cue-item';
          const h4 = document.createElement('h4');
          h4.textContent = s.title;
          const p = document.createElement('p');
          p.textContent = s.text;
          item.append(h4, p);
          box.appendChild(item);
        });
        $('#modalBackdrop').classList.remove('hidden');
      }
    };

    /* ---------- 綁定通用事件 ---------- */
    ['#idGrade', '#idClass', '#idStudent', '#idPin'].forEach(sel => {
      const el = $(sel);
      el.addEventListener('input', () => {
        el.value = cleanDigits(el.value, sel === '#idPin' ? 4 : 2);
      });
      el.addEventListener('change', handleIdChange);
      el.addEventListener('blur', handleIdChange);
    });

    $$('[data-k]').forEach(el => {
      const k = el.getAttribute('data-k');
      el.addEventListener('input', () => {
        state.data[k] = el.value;
        if (!profile.ownerKey && idKeyOf(profile)) profile.ownerKey = idKeyOf(profile);
        persist();
        if (opts.onRender) opts.onRender(state, api);
        renderChecksAndStars(true);
      });
    });

    $$('[data-chips]').forEach(group => {
      const k = group.getAttribute('data-chips');
      const multi = group.getAttribute('data-multi') === 'true';
      $$('.chip', group).forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-val');
          if (multi) {
            const arr = Array.isArray(state.data[k]) ? [...state.data[k]] : [];
            const idx = arr.indexOf(val);
            if (idx >= 0) arr.splice(idx, 1);
            else arr.push(val);
            state.data[k] = arr;
          } else {
            state.data[k] = state.data[k] === val ? '' : val;
          }
          if (!profile.ownerKey && idKeyOf(profile)) profile.ownerKey = idKeyOf(profile);
          persist();
          syncInputsFromState();
          if (opts.onRender) opts.onRender(state, api);
          renderChecksAndStars(true);
        });
      });
    });

    $$('.insbtn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-ins'));
        const txt = btn.getAttribute('data-text') || '';
        if (!target) return;
        target.value = target.value.trim() ? `${target.value.trim()}\n${txt}` : txt;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.focus();
        showToast('已插入句型，把「＿＿」換成自己的想法吧！');
      });
    });

    $$('[data-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = btn.getAttribute('data-open');
        state.opened[s] = true;
        persist();
        renderScaffolding();
        const fill = $(`[data-fill="${s}"]`);
        if (fill) fill.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    $$('[data-review]').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = btn.getAttribute('data-review');
        const demo = $(`[data-demo="${s}"]`);
        if (!demo) return;
        demo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        demo.classList.remove('flash');
        void demo.offsetWidth;
        demo.classList.add('flash');
      });
    });

    $('#prevBtn').addEventListener('click', () => goStep(state.step - 1));
    $('#nextBtn').addEventListener('click', () => goStep(state.step + 1));
    $('#ckSaveBtn').addEventListener('click', () => saveToGas('checkpoint'));
    $('#ckExportBtn').addEventListener('click', exportJson);

    const submitBtn = $('#submitBtn');
    if (submitBtn) submitBtn.addEventListener('click', () => saveToGas('submit'));

    const loadCloudBtn = $('#loadCloudBtn');
    if (loadCloudBtn) loadCloudBtn.addEventListener('click', loadFromGas);

    $$('[data-export-json]').forEach(b => b.addEventListener('click', exportJson));
    $$('[data-import-json]').forEach(b => b.addEventListener('click', () => $('#jsonFileInput').click()));
    $('#jsonFileInput').addEventListener('change', e => {
      importJson(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    $('#modalBackdrop').addEventListener('click', e => {
      if (e.target === $('#modalBackdrop')) closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
    });
    $('#exitAdminBtn').addEventListener('click', () => {
      window.location.hash = '';
      window.location.reload();
    });

    const gHelpBtn = $('#googleLoginHelpBtn');
    if (gHelpBtn) gHelpBtn.addEventListener('click', showGoogleLoginGuide);
    $$('[data-open-google-guide]').forEach(b => b.addEventListener('click', showGoogleLoginGuide));

    // 連線狀態顯示
    const syncBadge = $('#syncBadge');
    if (syncBadge) {
      if (cfg.GAS_URL) {
        syncBadge.className = 'sync-pill';
        syncBadge.textContent = '● 已連線 Google 試算表（支援雲端暫存與跨電腦接力）';
      } else {
        syncBadge.className = 'sync-pill local';
        syncBadge.textContent = '● 本機暫存模式（老師設定 config.js 後自動啟用 Google 試算表同步）';
      }
    }

    // 同步連結
    $$('[data-link]').forEach(a => {
      const k = a.getAttribute('data-link');
      if (cfg.LINKS && cfg.LINKS[k]) a.setAttribute('href', cfg.LINKS[k]);
    });

    bindQuizzes();
    const initEval = evalAll();
    prevStars = { ...initEval.stars };
    syncInputsFromState();
    if (opts.onInit) opts.onInit(api);
    renderAll(false);

    return api;
  }

  /* ========================================================================
   * 共用彈窗：教學生登入老師給的學校 Google 帳號（4 步驟 ＋ 加入 Classroom）
   * ======================================================================== */
  function showGoogleLoginGuide() {
    let backdrop = $('#modalBackdrop');
    let box = $('#modalBox');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'modalBackdrop';
      backdrop.className = 'modal-backdrop hidden';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      box = document.createElement('div');
      box.id = 'modalBox';
      box.className = 'modal-box';
      backdrop.appendChild(box);
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    }

    box.className = 'modal-box cue-card';
    box.style.borderColor = '#0284c7';
    box.textContent = '';

    const head = document.createElement('div');
    head.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap;';
    const h3 = document.createElement('h3');
    h3.style.cssText = 'margin:0; font-size:1.38rem; color:#0369a1; font-weight:900;';
    h3.textContent = '🔑 怎麼登入老師給的 Google 帳號？（4 步驟）';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-ghost btn-sm';
    closeBtn.textContent = '關閉';
    closeBtn.addEventListener('click', () => backdrop.classList.add('hidden'));
    head.append(h3, closeBtn);
    box.appendChild(head);

    const lead = document.createElement('p');
    lead.style.cssText = 'margin:0 0 12px; font-size:0.95rem; color:#475569; font-weight:600;';
    lead.textContent = '進 Google Classroom、Gemini 寫遊戲、Canva 去背或 Google Sites，都要先登入老師幫你建立的學校 Google 帳號：';
    box.appendChild(lead);

    const steps = [
      {
        title: '步驟 1｜開啟 Google 服務',
        text: '打開 Google Classroom（classroom.google.com）、Gmail 或 Google 雲端硬碟，點選「登入」。如果畫面上已經登入了別人的帳號，請點「使用其他帳戶」。'
      },
      {
        title: '步驟 2｜輸入老師發給你的帳號',
        text: '輸入老師發給你的學校 Google 帳號，確認 @ 後面沒有打錯字，而且號碼沒有少打 0（例如要打 zkst05，不是 zkst5），再按「下一步」。'
      },
      {
        title: '步驟 3｜輸入密碼（嚴禁外洩！）',
        text: '輸入老師上課公布的密碼，按「下一步」。⚠️ 密碼只能自己用，不要告訴別人，也不要寫在公開的地方！'
      },
      {
        title: '步驟 4｜第一次登入完成確認',
        text: '第一次登入會出現「歡迎使用新帳戶」的說明，看完後按「我瞭解」，就登入成功囉！'
      },
      {
        title: '步驟 5｜加入本課程 Google Classroom 班級',
        text: `登入成功後，點下方綠色「🚀 直接加入 Google Classroom 班級」按鈕並按「加入課程」即可！或在 Classroom 右上角點「＋ 加入課程」，輸入課程代碼「${(window.VC_CONFIG && window.VC_CONFIG.LINKS && window.VC_CONFIG.LINKS.classroomCode) || 'dm5tdv3p'}」。`
      }
    ];

    steps.forEach(s => {
      const item = document.createElement('div');
      item.className = 'cue-item';
      item.style.borderColor = '#bae6fd';
      const h4 = document.createElement('h4');
      h4.style.color = '#0369a1';
      h4.textContent = s.title;
      const p = document.createElement('p');
      p.style.cssText = 'margin:0; font-size:1rem; font-weight:700; color:#1e293b; line-height:1.65;';
      p.textContent = s.text;
      item.append(h4, p);
      box.appendChild(item);
    });

    const tip = document.createElement('div');
    tip.style.cssText = 'background:#fffbeb; border:2px solid #fcd34d; border-radius:14px; padding:10px 14px; font-size:0.92rem; font-weight:700; color:#92400e; margin-bottom:14px; line-height:1.65;';
    tip.textContent = '💡 小提醒：① 最常登入失敗是「@ 後面打錯」或「號碼少打 0（要打 zkst05，不是 zkst5）」。② 使用學校電腦下課前記得按右上角頭像 →「登出」。③ 交作業時帳號會顯示成 student 01 等代號，請務必在作業「私人留言」寫上【座號＋姓名】！';
    box.appendChild(tip);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex; flex-wrap:wrap; gap:10px;';
    const joinUrl = (window.VC_CONFIG && window.VC_CONFIG.LINKS && window.VC_CONFIG.LINKS.classroomJoin) || 'https://classroom.google.com/';
    const links = [
      { label: '🚀 直接加入 Google Classroom 班級 ↗', url: joinUrl, cls: 'btn btn-teal btn-sm' },
      { label: '📚 開啟 Google Classroom ↗', url: 'https://classroom.google.com/', cls: 'btn btn-indigo btn-sm' },
      { label: '📁 開啟 Google 雲端硬碟 ↗', url: 'https://drive.google.com/', cls: 'btn btn-ghost btn-sm' },
      { label: '✉️ 開啟 Gmail ↗', url: 'https://mail.google.com/', cls: 'btn btn-ghost btn-sm' }
    ];
    links.forEach(lk => {
      const a = document.createElement('a');
      a.className = lk.cls;
      a.href = lk.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = lk.label;
      actions.appendChild(a);
    });
    box.appendChild(actions);

    backdrop.classList.remove('hidden');
  }

  window.VCEngine = {
    initLesson,
    loadProfile,
    saveProfile,
    loadLessonRaw,
    idKeyOf,
    idReadable,
    cleanDigits,
    normNumStr,
    showGoogleLoginGuide
  };
})();
