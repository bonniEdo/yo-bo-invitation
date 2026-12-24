(() => {
  'use strict';
  let locked = false, excluded = false;
  const closedText = '💌 出席回覆已截止，如需調整，請直接聯絡我們唷！';
  const inactiveText = '這份邀請連結已停用，請直接聯絡我們唷！';
  let previousReply = null;
  let rawReceipt = false;
  let replyId = '';
  let replyPrefix = '您';
  let cardName = '';
  async function personalize({invite, request}) {
    const guest = await request;
    excluded = guest?.active === false;
    locked = guest?.locked === true;
    if (guest?.active !== true || !guest.display) return;
    document.documentElement.classList.toggle('easy-read', guest.easyRead === true);
    replyId = invite;
    rawReceipt = guest.rawReceipt === true;
    previousReply = guest.reply || null;
    const home = document.querySelector('.wordmark[href="#top"]');
    if (home) home.addEventListener('click', event => {
      event.preventDefault();
      window.scrollTo({top:0,behavior:reducedMotion ? 'instant' : 'smooth'});
    });
    const heading = document.querySelector('.hero .eyebrow');
    heading.style.cssText = 'white-space:normal;overflow-wrap:anywhere';
    cardName = guest.display.trim();
    const name = cardName.replace(/^親愛的\s*/, '').replace(/^『(.*)』$/u, '$1').trim();
    if (name) {
      const input = fields.guestName;
      input.defaultValue = name;
      input.required = false;
      input.placeholder = name;
      input.labels[0].querySelector('.required-choice')?.remove();
    }
    if (name) replyPrefix = `『${name}』`;
    if (name) {
      const guestName = document.createElement("span");
      guestName.className = "guest-name";
      guestName.textContent = name;
      heading.replaceChildren("親愛的 『", guestName, "』");
    }
    if (guest.note) {
      const note = document.createElement('p');
      note.className = 'description';
      note.style.cssText = 'white-space:pre-line;overflow-wrap:anywhere;max-width:28em;margin:0.5em auto;font-size:calc(clamp(19px,5.4vw,26px) + var(--hand-extra));line-height:1.65';
      note.textContent = guest.note;
      document.querySelector('.hero .description').after(note);
    }
  }
  function writeCard(name) {
    const text = document.getElementById('card-name');
    const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;
    const chars = segmenter ? Array.from(segmenter.segment(name.trim()), part => part.segment) : Array.from(name.trim());
    if (!chars.length) return;
    // Wrap the lines inside the stitched border, using the loaded typeface.
    const minSize = 6;
    for (let size = 28; size >= minSize; size--) {
      text.style.fontSize = size + 'px';
      // At the last size, lay out every line before fitting the whole block.
      const count = size === minSize ? Infinity : Math.floor(58 / (size * 1.15));
      const lines = [];
      let line = '';
      for (const char of chars) {
        text.textContent = line + char;
        if (line && text.getComputedTextLength() > 126) {
          lines.push(line);
          line = char;
          if (lines.length >= count) break;
        } else line += char;
      }
      if (lines.length >= count) continue;
      lines.push(line);
      text.replaceChildren();
      lines.forEach((value, i) => {
        const span = document.createElementNS(text.namespaceURI, 'tspan');
        span.setAttribute('x', '140');
        span.setAttribute('y', 139 + (i - (lines.length - 1) / 2) * size * 1.15 + size * .32);
        span.textContent = value;
        text.append(span);
      });
      // Center the font’s measured bounds below the stitching and above the heart.
      const bounds = text.getBBox();
      const scale = size === minSize
        ? Math.min(1, 122 / bounds.width, 58 / bounds.height)
        : Math.min(1, 126 / bounds.width, 62 / bounds.height);
      const cx = bounds.x + bounds.width / 2;
      const cy = bounds.y + bounds.height / 2;
      text.setAttribute('transform', `translate(140 144) scale(${scale}) translate(${-cx} ${-cy})`);
      document.querySelector('.card-art').setAttribute('transform','translate(140 198) scale(.42) translate(-140 -142)');
      return;
    }
  }

  async function openLetter() {
    const root = document.documentElement;
    const greeting = window.surveyGreeting ? personalize(window.surveyGreeting)
      : window.surveyPolicy?.().then(policy => { locked = policy?.locked === true; });
    const fonts = ['Star Panda Kids', 'WenKai'];
    const loaded = new Set();
    const downloads = fonts.map(async family => {
      const faces = await document.fonts.load('400 20px "' + family + '"');
      if (faces.length) loaded.add(family);
    });
    const deadline = new Promise(resolve => setTimeout(resolve, 4500));
    const photo = document.querySelector('.portrait img');
    await Promise.allSettled([
      greeting,
      Promise.race([Promise.allSettled(downloads), deadline]),
      Promise.race([photo?.decode?.(), deadline])
    ]);
    // A late font swap would reflow the invitation after the cover fades.
    if (root.classList.contains('easy-read')) {
      const family = loaded.has('WenKai') ? 'WenKai, ' : '';
      root.style.setProperty('--zh', family + '"PingFang TC", "Microsoft JhengHei", sans-serif');
    } else if (loaded.size < fonts.length) {
      const available = fonts.filter(name => loaded.has(name)).map(name => '"' + name + '"');
      root.style.setProperty('--zh', [...available, 'serif'].join(','));
    }
    const letter = document.getElementById('letter-intro');
    clearTimeout(window.introGuard);
    window.introGuard = setTimeout(() => root.classList.remove("opening"), 5500);
    if (letter && root.classList.contains('opening') && (replyId || !reducedMotion.matches)) {
      if (replyId) writeCard(cardName);
      letter.classList.add('unfold');
      const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
      if (!reducedMotion.matches) {
        const pop = letter.querySelector(".card").getAnimations?.().find(a => a.animationName === "pop-card");
        if (pop) await pop.finished.catch(() => {});
        else await delay(1050);
      }
      if (replyId) await delay(2000);
    }
    clearTimeout(window.introGuard);
    root.classList.remove('opening');
    requestAnimationFrame(updateProgress);
    if (previousReply) { restoreReply(previousReply); showReview(); openDialog(entry); }
    else if (locked || excluded) {
      entry.hidden = true;
      entry.style.display = 'none';
      entry.insertAdjacentText('beforebegin',excluded ? inactiveText : closedText);
    }
    else if (window.surveyGreeting && !replyId) {
      entry.textContent = '重新讀取專屬邀請';
      entry.insertAdjacentText('beforebegin','暫時無法確認回覆，請重新載入或聯絡新人。');
    }
  }
  openLetter();

  const dialog = document.getElementById('survey-dialog');
  const form = document.getElementById('survey-form');
  const status = document.getElementById('form-status');
  const submit = document.getElementById('submit-button');

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const progress = document.createElement('div');
  progress.className = 'scroll-ribbon';
  progress.setAttribute('aria-hidden', 'true');
  document.body.append(progress);

  // The handwritten heart and fallback glyph have different space above the ink.
  function alignProgressHeart() {
    const style = getComputedStyle(progress, '::after');
    if (style.content === 'none') return;
    const context = document.createElement('canvas').getContext('2d');
    if (!context) return;
    context.font = style.fontSize + ' ' + style.fontFamily;
    context.textBaseline = 'middle';
    const ascent = context.measureText('♥').actualBoundingBoxAscent;
    if (Number.isFinite(ascent)) {
      progress.style.setProperty('--heart-top', (5 + ascent - parseFloat(style.lineHeight) / 2) + 'px');
    }
  }
  alignProgressHeart();
  document.fonts.ready.then(alignProgressHeart);
  reducedMotion.addEventListener('change', alignProgressHeart);

  function updateProgress() {
    // Opening the dialog temporarily fixes the body and resets scrollY.
    if (dialog.open || reducedMotion.matches) return;
    const range = document.documentElement.scrollHeight - innerHeight;
    const fraction = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
    progress.style.transform = `translateX(${(fraction - 1) * 100}%)`;
  }
  window.addEventListener('scroll', updateProgress, {passive:true});
  window.addEventListener('resize', updateProgress);
  window.addEventListener('pageshow', updateProgress);
  reducedMotion.addEventListener('change', updateProgress);
  document.fonts.ready.then(updateProgress);

  if ('IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal.unobserve(entry.target);
        if (!reducedMotion.matches) entry.target.classList.add('in-view');
      }
    }, {threshold:0.15});
    document.querySelectorAll('.day-grid > div, .shuttle-note, .early-rsvp')
      .forEach(section => reveal.observe(section));
  }

  const pageHearts = document.createElement('div');
  const dialogHearts = document.createElement('div');
  [pageHearts, dialogHearts].forEach(layer => {
    layer.className = 'survey-heart-layer'; layer.setAttribute('aria-hidden','true');
  });
  document.body.append(pageHearts); dialog.append(dialogHearts);
  document.addEventListener('click', event => {
    if (reducedMotion.matches || event.detail === 0 || event.button !== 0 || event.target.closest('input,textarea,select,option,label,#love-charge')) return;
    const layer = dialog.open ? dialogHearts : pageHearts;
    const rect = dialog.open ? dialog.getBoundingClientRect() : {left:0,top:0};
    for (let i=0;i<6;i++) {
      while (layer.childElementCount>=72) {
        const old=layer.firstElementChild;
        old.getAnimations().forEach(animation=>animation.cancel()); old.remove();
      }
      const heart=document.createElementNS('http://www.w3.org/2000/svg','svg');
      heart.setAttribute('viewBox','0 0 24 24'); heart.classList.add('survey-tap-heart');
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d','M12 21s-9-5.6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.4-9 12-9 12Z');heart.append(path);
      heart.style.left=`${event.clientX-rect.left}px`;heart.style.top=`${event.clientY-rect.top}px`;
      heart.style.width=`${12+Math.random()*12}px`;heart.style.color=['#ee9857','#e77835','#f5b477'][i%3];
      layer.append(heart);
      const dx=(Math.random()-.5)*130,rise=65+Math.random()*100;
      const animation=heart.animate([
        {transform:'translate(-50%,-50%) scale(.35)',opacity:0},
        {transform:`translate(calc(-50% + ${dx*.3}px),-35px) scale(1)`,opacity:1,offset:.2},
        {transform:`translate(calc(-50% + ${dx}px),-${rise}px) scale(.7) rotate(${dx*.5}deg)`,opacity:0}
      ],{duration:900+Math.random()*450,easing:'cubic-bezier(.2,.6,.4,1)',fill:'forwards'});
      animation.onfinish=animation.oncancel=()=>heart.remove();
    }
  });

  const charge = document.getElementById('love-charge');
  const water = charge.querySelector('.love-water-level');
  const chargeArt = charge.querySelector('.love-charge-art');
  const loveCelebration = document.getElementById('love-celebration');
  const chargeStatus = document.getElementById('love-charge-status');
  let loveLevel = 20, loveBusy = false, lovePulse = null;
  function burstLove() {
    charge.classList.add('is-full');
    loveCelebration.hidden = false;
    chargeStatus.textContent = '愛心補滿了，送你一個飛吻！😘';
    charge.setAttribute('aria-label','愛心已補滿，再點一次重新開始');
    if (reducedMotion.matches) { loveBusy = false; return; }
    loveCelebration.animate([
      {transform:'translate(-50%,-50%) scale(.2) rotate(-18deg)',opacity:0},
      {transform:'translate(-50%,-50%) scale(1.3) rotate(-5deg)',opacity:1,offset:.55},
      {transform:'translate(-50%,-50%) scale(1) rotate(-8deg)',opacity:1}
    ], {duration:850,easing:'cubic-bezier(.2,.7,.3,1)'});
    const bloom = chargeArt.animate([
      {transform:'scale(1)'}, {transform:'scale(.9)',offset:.12},
      {transform:'scale(1.9)',offset:.46}, {transform:'scale(1.12)',offset:.78},
      {transform:'scale(1.18)'}
    ], {duration:900,easing:'cubic-bezier(.2,.7,.3,1)'});
    const ring = document.createElementNS('http://www.w3.org/2000/svg','svg');
    ring.setAttribute('viewBox','0 0 100 100');ring.classList.add('love-burst-ring');ring.setAttribute('aria-hidden','true');
    const outline = document.createElementNS('http://www.w3.org/2000/svg','use');outline.setAttribute('href','#love-shape');ring.append(outline);charge.append(ring);
    const ripple=ring.animate([
      {transform:'translate(-50%,-50%) scale(.7)',opacity:.8},
      {transform:'translate(-50%,-50%) scale(2.8)',opacity:0}
    ],{duration:850,easing:'ease-out'});
    ripple.onfinish=ripple.oncancel=()=>ring.remove();
    for(let i=0;i<12;i++){
      const heart=document.createElementNS('http://www.w3.org/2000/svg','svg');heart.setAttribute('viewBox','0 0 24 24');heart.setAttribute('aria-hidden','true');heart.classList.add('love-burst-heart');
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M12 21s-9-5.6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.4-9 12-9 12Z');heart.append(path);charge.append(heart);
      const angle=i/12*Math.PI*2,dx=Math.cos(angle)*95,dy=Math.sin(angle)*85;
      const flight=heart.animate([
        {transform:'translate(-50%,-50%) scale(.3)',opacity:0},
        {transform:`translate(calc(-50% + ${dx*.55}px),calc(-50% + ${dy*.55}px)) scale(1)`,opacity:1,offset:.25},
        {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy+20}px)) scale(.5)`,opacity:0}
      ],{duration:1000,easing:'cubic-bezier(.2,.7,.3,1)'});
      flight.onfinish=flight.oncancel=()=>heart.remove();
    }
    bloom.finished.catch(()=>{}).finally(()=>{loveBusy=false;});
  }
  charge.addEventListener('click',()=>{
    if(loveBusy)return;
    if(loveLevel===100){loveLevel=20;charge.classList.remove('is-full');loveCelebration.hidden=true;}
    else loveLevel+=20;
    charge.dataset.charge=String(loveLevel);
    // Fill from the tapered tip to above both rounded lobes.
    water.style.transform=`translateY(${90-loveLevel*.75}px)`;
    charge.setAttribute('aria-label',`點一下幫愛心加滿，目前 ${loveLevel}%`);
    chargeStatus.textContent=`愛心已補滿 ${loveLevel}%`;
    if(lovePulse){lovePulse.cancel();lovePulse=null;}
    if(!reducedMotion.matches&&loveLevel<100)lovePulse=chargeArt.animate([
      {transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}
    ],{duration:280,easing:'ease-out'});
    if(loveLevel===100){loveBusy=true;setTimeout(burstLove,reducedMotion.matches?0:460);}
  });

  // Number inputs otherwise accept exponent notation, decimal points and signs.
  form.querySelectorAll('input[type="number"]').forEach(input => {
    input.addEventListener('keydown', event => {
      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 && !/^[0-9]$/.test(event.key)) event.preventDefault();
    });
    input.addEventListener('beforeinput', event => {
      if (event.data != null && !/^[0-9]*$/.test(event.data)) event.preventDefault();
    });
    input.addEventListener('paste', event => {
      if (!/^[0-9]+$/.test(event.clipboardData?.getData('text') || '')) event.preventDefault();
    });
    input.addEventListener('drop', event => event.preventDefault());
    input.addEventListener('input', () => {
      if (!/^[0-9]*$/.test(input.value) || input.validity.badInput) input.value = '';
    });
  });

  const count = document.getElementById('guest-count');
  const busCount = document.getElementById('bus-count');
  let saved = null, pending = false;
  const review = document.getElementById('reply-review');
  const keepAddress = document.getElementById('keep-address');
  const title = document.getElementById('survey-dialog-title');
  const originalTitle = title.textContent;
  const entry = document.querySelector('[data-survey-open]');
  const fields = form.elements;
  function renderReplyTitle() {
    const suffix = document.createElement('span');
    suffix.className = 'reply-subtitle';
    suffix.textContent = '的出席回覆';
    title.replaceChildren(replyPrefix, suffix);
  }
  function showReview() {
    form.hidden = true;
    review.hidden = false;
    editReply.hidden = locked;
    document.getElementById('locked-notice').hidden = !locked;
    renderReplyTitle();
    dialog.querySelector('.modal-body').scrollTop = 0;
  }
  const editReply = document.getElementById('edit-reply');
  const viewLatest = document.getElementById('view-latest');
  const receipt = review.querySelector('h3');
  const messagePlaceholder = fields.message.placeholder;
  let submitted = null;
  let pendingNote = '';
  let localNote = '';
  function noteKey() { return 'wedding:note:' + replyId; }

  function addNoteViewer(item) {
    item.append(document.getElementById('note-receipt').content.cloneNode(true));
    if (!localNote) return;
    const details = document.createElement('details');
    const toggle = document.createElement('summary');
    const body = document.createElement('div');
    toggle.textContent = '👀 查看留言';
    details.addEventListener('toggle', () => {
      toggle.textContent = details.open ? '收起留言' : '👀 查看留言';
      body.textContent = details.open ? localNote : '';
    });
    details.append(toggle,body);
    item.append(details);
  }
  let checking = null;

  // Google Forms posts are opaque. Check only fields exposed in the masked summary.
  function matchesSubmission(r, sent) {
    if (!r || r.guestName !== sent.guestName || r.attendance !== sent.attendance) return false;
    if (sent.hasMessage && !r.hasMessage) return false;
    if (sent.attendance !== 'yes') return true;
    return ['guestCount','vegetarianCount','highchairCount','tablewareCount','invitationFormat']
      .every(key => (r[key] ?? '') === (sent[key] ?? '')) &&
      Math.max(r.out,r.back) === sent.busCount &&
      (sent.invitationFormat !== 'paper' || !!r.maskedAddress);
  }

  async function checkLatest() {
    const snapshot = submitted;
    if (!snapshot || checking === snapshot) return;
    checking = snapshot;
    viewLatest.hidden = true;
    dialog.classList.add('checking');
    receipt.textContent = '';
    title.textContent = originalTitle;
    title.focus({preventScroll:true});
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await new Promise(resolve => setTimeout(resolve, snapshot.receiptId ? 350 * attempt : 1500));
        if (submitted !== snapshot) return;
        const guest = await window.surveyGreeting.refresh(snapshot.receiptId);
        if (submitted !== snapshot) return;
        if (!guest) continue;
        if (!guest.active || (guest.locked && !guest.received)) {
          location.reload();
          return;
        }
        if (snapshot.receiptId) {
          // The receipt is specific to this POST, even for private-only edits.
          if (guest.received !== true) continue;
          previousReply = snapshot;
        } else {
          if (!matchesSubmission(guest.reply, snapshot)) continue;
          previousReply = guest.reply;
        }
        if (pendingNote) {
          localNote = pendingNote;
          try { localStorage.setItem(noteKey(), localNote); } catch { /* This tab only. */ }
        }
        const wroteNote = Boolean(pendingNote.trim());
        pendingNote = '';
        submitted = null;
        // A late response must not replace changes already being typed.
        if (form.hidden) restoreReply(previousReply, wroteNote);
        receipt.textContent = '已收到！🫡';
        return;
      }
      receipt.textContent = '還沒確認，稍後再查喔！';
      viewLatest.hidden = false;
    } finally {
      if (checking === snapshot) {
        checking = null;
        if (form.hidden) renderReplyTitle();
        dialog.classList.remove('checking');
      }
    }
  }
  viewLatest.addEventListener('click', checkLatest);

  function restoreReply(r, showNote = true) {
    form.reset();
    validationAttempted = false;
    review.querySelector('dl').replaceChildren();
    document.getElementById('bus-history')?.remove();
    fields.message.placeholder = messagePlaceholder;
    const values = [['出席意願', {yes:'確定出席',no:'無法出席',maybe:'還在考慮'}[r.attendance] || '待確認']];
    fields.guestName.value = r.guestName;
    fields.attendance.value = r.attendance;
    if (r.attendance === 'yes') {
      const busSeats = Math.max(r.out, r.back);
      values.push(['出席人數',r.guestCount ? r.guestCount+' 位' : '待確認'],
        ['餐點',r.vegetarianCount == null || !r.guestCount ? '待確認' : '葷食 '+(r.guestCount-r.vegetarianCount)+' 位、素食 '+r.vegetarianCount+' 位']);
      if (busSeats > 0) values.push(['基隆接駁',r.out == null || r.back == null ? '待確認' :
          r.out === r.back ? '來回 '+busSeats+' 位' : '去程 '+r.out+' 位、回程 '+r.back+' 位']);
      values.push(['喜帖形式',r.invitationFormat ? ({paper:'電子＋紙本',both:'電子＋紙本',digital:'電子喜帖'}[r.invitationFormat] || '待確認') : '預設電子喜帖']);
      if (r.highchairCount || r.tablewareCount) values.push(['兒童用品','嬰兒椅 '+r.highchairCount+' 張、餐具 '+r.tablewareCount+' 份']);
      count.value = r.guestCount || '';
      fields.vegetarianCount.value = r.vegetarianCount ?? '';
      fields.highchairCount.value = r.highchairCount || 0;
      fields.tablewareCount.value = r.tablewareCount || 0;
      document.getElementById('needs-child-items').checked = !!(r.highchairCount || r.tablewareCount);
      fields.bus.checked = busSeats > 0;
      busCount.value = busSeats || 1;
      fields.invitationFormat.checked = ['paper','both'].includes(r.invitationFormat);
      if (r.maskedAddress) {
        values.push(['寄送地址',r.maskedAddress]);
        keepAddress.checked = true;
        document.getElementById('address-hint').textContent = '沿用原地址 '+r.maskedAddress+'（取消勾選可修改）';
      }
      if (r.out !== r.back) {
        const hint = document.createElement('p');
        hint.id = 'bus-history';
        hint.textContent = '原接駁為去程 '+r.out+' 位、回程 '+r.back+' 位。人數不變會保留原安排，變更後按來回計算。';
        document.getElementById('bus-field').append(hint);
      }
    }
    if (r.hasMessage) {
      fields.message.placeholder = '';
      if (!localNote && !submitted) {
        try { localNote = localStorage.getItem(noteKey()) || ''; } catch { /* Storage disabled. */ }
      }
      if (showNote && (submitted ? pendingNote : localNote)?.trim()) {
        values.push(['給新人的話',submitted ? '已填寫' : '我們收到啦 ']);
      }
    }
    const list = review.querySelector('dl');
    for (const [label,value] of values) {
      const key = document.createElement('dt'), item = document.createElement('dd');
      key.textContent = label;
      for (const part of String(value).split(/(\d+)(?=\s*[位張份])/)) {
        if (Number(part) > 0) {
          const number = document.createElement('span');
          number.className = 'reply-count';
          number.textContent = part;
          item.append(number);
        } else {
          item.append(part);
        }
      }
      if (label === '給新人的話' && !submitted) addNoteViewer(item);
      list.append(key,item);
    }
    entry.textContent = locked ? '查看回覆 ♡' : '修改回覆 ♡';
    sync();
  }
  function startEditing() {
    if (locked || excluded) return;
    dialog.classList.remove('checking');
    const opened = review.querySelector('details[open]');
    if (opened && !fields.message.value) fields.message.value = localNote;
    if (opened) opened.open = false;
    review.hidden = true;
    form.hidden = false;
    title.textContent = '修改出席回覆';
    submit.textContent = '儲存修改 ♡';
    title.focus();
    dialog.querySelector('.modal-body').scrollTop = 0;
  }
  editReply.addEventListener('click', startEditing);
  function close() { dialog.close(); }
  document.querySelectorAll('[data-survey-open]').forEach(button => button.addEventListener('click', () => {
    if (dialog.open) return;
    if (window.surveyGreeting && !replyId) return location.reload();
    if (excluded || (locked && !previousReply)) return;
    if (locked) showReview();
    else if (previousReply && !pending) startEditing();
    openDialog(button);
  }));
  function openDialog(button) {
    saved = {top:scrollY,css:document.body.style.cssText,trigger:button};
    document.body.style.position = 'fixed';
    document.body.style.top = `${-saved.top}px`;
    document.body.style.width = '100%';
    dialog.showModal();
    document.getElementById('survey-dialog-title').focus({preventScroll:true});
  }
  dialog.addEventListener('close', () => {
    const opened = review.querySelector('details[open]');
    if (opened) opened.open = false;
    if (!saved) return;
    document.body.style.cssText = saved.css;
    window.scrollTo({top:saved.top,behavior:'instant'});
    updateProgress();
    saved.trigger.focus({preventScroll:true}); saved = null;
  });
  document.getElementById('survey-close').addEventListener('click', close);
  document.getElementById('survey-done').addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r=dialog.getBoundingClientRect(); if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) close(); } });
  const veg = fields.vegetarianCount;
  const steppers = [count, veg].map(input => {
    const [minus, plus] = input.parentElement.querySelectorAll('button');
    function step(delta) {
      input.stepUp(delta);
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }
    minus.addEventListener('click', () => step(-1));
    plus.addEventListener('click', () => step(1));
    return {input, minus, plus};
  });
  function sync() {
    const data = new FormData(form);
    const confirmed = data.get('attendance') === 'yes';
    const invitationField = document.getElementById('invitation-format-field');
    invitationField.hidden = !confirmed;
    invitationField.disabled = !confirmed;
    if (!confirmed) fields.invitationFormat.checked = false;
    const paperSelected = confirmed && fields.invitationFormat.checked;
    document.getElementById('address-option').hidden = !paperSelected || !previousReply?.maskedAddress;
    const needsAddress = paperSelected && !keepAddress.checked;
    const address = document.getElementById('postal-address');
    document.getElementById('postal-address-field').hidden = !needsAddress;
    address.disabled = !needsAddress; address.required = needsAddress;
    document.getElementById('count-field').hidden = !confirmed; count.disabled = !confirmed;
    document.getElementById('no-attendance-reaction').hidden = data.get('attendance') !== 'no';
    document.getElementById('bus-field').hidden = !confirmed; document.getElementById('bus-field').disabled = !confirmed;
    for (const id of ['meal-field','child-field']) {
      document.getElementById(id).hidden = !confirmed;
      document.getElementById(id).disabled = !confirmed;
    }
    const childNeeded = confirmed && document.getElementById('needs-child-items').checked;
    document.getElementById('child-counts').hidden = !childNeeded;
    for (const id of ['highchair-count','tableware-count']) document.getElementById(id).disabled = !childNeeded;
    const guests = count.valueAsNumber;
    const validGuests = Number.isSafeInteger(guests) && guests >= 1;
    veg.max = validGuests ? String(guests) : '0';
    if (veg.valueAsNumber > Number(veg.max)) veg.value = veg.max;
    for (const {input, minus, plus} of steppers) {
      const value = input.valueAsNumber || 0;
      minus.disabled = !confirmed || value <= Number(input.min);
      plus.disabled = !confirmed || value >= Number(input.max || Number.MAX_SAFE_INTEGER);
    }
    const validMeals = confirmed && validGuests && veg.validity.valid;
    document.getElementById('meal-summary').textContent = validMeals ? `葷食 ${Number(count.value)-Number(veg.value)} 位・素食 ${Number(veg.value)} 位` : '';
    const takingBus = confirmed && form.querySelector('[name=bus]:checked')?.value === 'yes';
    document.getElementById('bus-count-field').hidden = !takingBus; busCount.disabled = !takingBus;
    if (validGuests) {
      busCount.max = String(guests);
      if (Number(busCount.value) > guests) busCount.value = String(guests);
    } else busCount.removeAttribute('max');
  }
  form.addEventListener('change',sync); form.addEventListener('input',sync); sync();
  // Inline, accessible validation replaces the browser's unstyled popup.
  form.noValidate = true;
  let validationAttempted = false;
  const errorNodes = new Map();
  function validateSurvey(focusFirst = false) {
    errorNodes.forEach(({node, controls}, id) => {
      node.remove();
      controls.forEach(control => {
        control.removeAttribute('aria-invalid');
        const descriptions = (control.getAttribute('aria-describedby') || '').split(' ').filter(value => value && value !== id);
        if (descriptions.length) control.setAttribute('aria-describedby', descriptions.join(' '));
        else control.removeAttribute('aria-describedby');
      });
    });
    errorNodes.clear();
    let first = null;
    const visited = new Set();
    [...form.elements].filter(control => control.willValidate).forEach(control => {
      if (control.name === 'guestName' && control.defaultValue && !control.value.trim()) return;
      if (control.validity.valid && !(['guestName','postalAddress'].includes(control.name) && !control.value.trim())) return;
      if (visited.has(control.name)) return;
      visited.add(control.name);
      first ||= control;
      const message = control.name === 'guestName' ? '請填寫您的姓名。'
        : control.name === 'postalAddress' ? '請填寫完整的紙本喜帖寄送地址。'
        : control.name === 'attendance' ? '請選擇您的出席意願。'
        : control.name === 'invitationFormat' ? '請選擇您想收到的喜帖形式。'
        : control.name === 'bus' ? '請選擇是否搭乘遊覽車。'
        : ['meatCount','vegetarianCount'].includes(control.name) ? (control.validity.customError ? '請確認素食人數。' : `請填寫 0 至 ${count.value || 0} 位素食人數。`)
        : ['highchairCount','tablewareCount'].includes(control.name) ? '請填寫 0 或以上的整數數量。'
        : control.name === 'busCount' ? `請填寫 1 至 ${count.value} 位搭車人數。`
        : '請填寫至少 1 位的整數人數。';
      const id = 'error-' + control.name;
      const node = document.createElement('p'); node.id = id; node.className = 'field-error'; node.textContent = message;
      const controls = [...form.elements].filter(item => item.name === control.name);
      controls.forEach(item => {
        item.setAttribute('aria-invalid', 'true');
        item.setAttribute('aria-describedby', [item.getAttribute('aria-describedby'),id].filter(Boolean).join(' '));
      });
      (control.closest('.field') || control.closest('fieldset')).append(node);
      errorNodes.set(id, {node, controls});
    });
    if (first && focusFirst) first.focus({preventScroll:false});
    return !first;
  }
  ['input','change'].forEach(type => form.addEventListener(type, () => { if (validationAttempted) validateSurvey(); }));
  if (!window.SURVEY_CONFIG?.googleFields || !window.SURVEY_CONFIG?.choiceValues) {
    status.textContent = '調查表設定中，暫未開放送出。';
    submit.disabled = true;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || locked || excluded || (window.surveyGreeting && !replyId)) return;
    const nameInput = form.elements.guestName;
    if (!nameInput.value.trim() && nameInput.defaultValue) nameInput.value = nameInput.defaultValue;
    validationAttempted = true;
    if (!validateSurvey(true)) return;
    const data = new FormData(form);
    const record = {postalAddress:String(data.get('postalAddress')||'').trim(),meatCount:data.get('attendance')==='yes'?Number(count.value)-Number(data.get('vegetarianCount')):0,vegetarianCount:Number(data.get('vegetarianCount')),highchairCount:Number(data.get('highchairCount')),tablewareCount:Number(data.get('tablewareCount')),invitationFormat:data.get('attendance')==='yes'?(data.get('invitationFormat') || 'digital'):null,guestName:String(data.get('guestName')||'').trim(),attendance:data.get('attendance'),guestCount:data.get('attendance')==='yes'?Number(count.value):data.get('attendance')==='no'?0:null,bus:data.get('attendance')==='yes'?(data.get('bus')||'no'):data.get('attendance')==='maybe'?'maybe':'no',busCount:data.get('attendance')==='yes'&&data.get('bus')==='yes'?Number(busCount.value):0,message:String(data.get('message')||'').trim()};
    if (!record.guestName) { status.textContent='請填寫您的姓名。'; document.getElementById('guest-name').focus(); return; }
    if (!['yes','maybe','no'].includes(record.attendance)||!['yes','maybe','no'].includes(record.bus)||(record.attendance==='yes'&&(!Number.isSafeInteger(record.guestCount)||record.guestCount<1))||!Number.isSafeInteger(record.busCount)||record.busCount<0||record.busCount>(record.guestCount||0)) { status.textContent='請確認出席與搭車人數。'; return; }
    if (record.invitationFormat && !['digital','paper','both'].includes(record.invitationFormat)) { status.textContent='請選擇您想收到的喜帖形式。'; return; }
    if (record.attendance !== 'yes' && record.invitationFormat) { status.textContent='請確認您的出席意願與喜帖選擇。'; return; }
    const config=window.SURVEY_CONFIG||{},fields=config.googleFields,choices=config.choiceValues;
    if (!fields || !choices) { status.textContent='表單連線設定中，暫時請直接告訴鑫佑或宛瑩。'; status.focus(); return; }
    if (record.attendance !== 'yes' && !choices.guestCount?.['0']) {
      status.textContent='無法出席的回覆尚未開放送出，請先直接告訴鑫佑或宛瑩。'; status.focus(); return;
    }
    let url,body;
    const receiptId = rawReceipt ? Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2,'0')).join('') : '';
    try {
      url=new URL(config.googleFormUrl);
      if(url.origin!=='https://docs.google.com'||!/^\/forms\/d\/e\/[\w-]+\/viewform$/.test(url.pathname)||url.username||url.password)throw new Error();
      const params=new URLSearchParams({fvv:'1',pageHistory:'0'});
      const keep = [];
      if (previousReply?.hasMessage && !record.message) keep.push('留言');
      if (record.invitationFormat==='paper' && keepAddress.checked) keep.push('地址');
      if (previousReply && previousReply.out !== previousReply.back &&
          record.busCount === Math.max(previousReply.out,previousReply.back)) keep.push('接駁');
      const message=[record.message,keep.length?'【沿用資料】'+keep.join('、'):'',!keep.includes('地址') && record.attendance==='yes' && ['paper','both'].includes(record.invitationFormat) ? `【喜帖寄送地址】${record.postalAddress}` : '',record.attendance==='yes' ? `【葷素人數】${record.meatCount} 葷、${record.vegetarianCount} 素\n【嬰兒椅】${record.highchairCount} 張\n【兒童餐具】${record.tablewareCount} 份` : '',record.invitationFormat ? `【喜帖形式】${{digital:'電子喜帖',paper:'電子喜帖＋紙本喜帖',both:'我都要（電子喜帖＋紙本喜帖）'}[record.invitationFormat]}` : '',record.attendance==='no'?'【出席人數】不出席':record.attendance==='maybe'?'【出席人數】尚未確定，暫未填寫':`【出席人數】${record.guestCount} 位`,`【基隆遊覽車】${{yes:'需要搭乘',no:'自行前往',maybe:'尚未確定'}[record.bus]}${record.busCount?`，${record.busCount} 位`:''}`].filter(Boolean).join('\n');
      const values={...record,attendance:choices.attendance?.[record.attendance],guestCount:record.attendance==='yes'?(choices.guestCount?.[String(record.guestCount)]||config.customGuestCount):choices.guestCount?.['0'],bus:choices.bus?.[record.bus],message:replyId ? message+(receiptId?'\n【回覆編號】'+receiptId:'')+'\n【邀請 ID】'+replyId : message};
      for(const key of ['guestName','attendance','guestCount','message'])if(!/^entry\.\d+$/.test(fields[key]||''))throw new Error();
      if(typeof values.attendance!=='string'||!values.attendance||typeof values.guestCount!=='string'||!values.guestCount)throw new Error();
      for(const [key,id] of Object.entries(fields)){
        if(!/^entry\.\d+$/.test(id)||!(key in values)||values[key]==null)throw new Error();
        params.set(id,String(values[key]));
        if (config.checkboxFields?.includes(key)) params.set(`${id}_sentinel`, '');
      }
      body=params;
    }catch{status.textContent='目前無法送出，請直接聯絡鑫佑或宛瑩。';return;}
    if(!navigator.onLine){status.textContent='目前沒有網路，請連線後再試一次。';return;}
    pending=true;submit.disabled=true;status.textContent='';
    dialog.classList.add('sending');
    const editingTitle = title.textContent;
    title.textContent = originalTitle;
    dialog.querySelector('.modal-body').scrollTop = 0;
    title.focus({preventScroll:true});
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
      // Recheck stale tabs before writing anything to Google Forms.
      const policy = await window.surveyPolicy();
      if (typeof policy?.active !== 'boolean') {
        title.textContent=editingTitle;
        status.textContent='無法確認回覆權限，請稍後再試。';
        return;
      }
      if (policy.locked || (replyId && !policy.active)) {
        location.reload();
        return;
      }
      await fetch(url.href.replace('/viewform','/formResponse'),{method:'POST',mode:'no-cors',keepalive:true,body,signal:controller.signal});
      // An opaque response cannot confirm Google has stored the submission.
      title.textContent = originalTitle;
      if (replyId) {
        // Render a masked snapshot while the spreadsheet trigger catches up.
        const split = previousReply && previousReply.out !== previousReply.back &&
          record.busCount === Math.max(previousReply.out, previousReply.back);
        const { postalAddress, message, ...summary } = record;
        pendingNote = message;
        submitted = {
          ...summary, receiptId,
          out: split ? previousReply.out : record.busCount,
          back: split ? previousReply.back : record.busCount,
          maskedAddress: record.invitationFormat === 'paper'
            ? (keepAddress.checked ? previousReply?.maskedAddress : '••••••') : '',
          hasMessage: Boolean(message || previousReply?.hasMessage)
        };
        // Use this tab's masked copy immediately, even before the first sheet sync.
        previousReply = submitted;
        restoreReply(submitted);
        showReview();
        if (dialog.open) title.focus({preventScroll:true});
        checkLatest();
        return;
      }
      form.hidden=true;document.getElementById('survey-success').hidden=false;
      document.getElementById('success-title').textContent='回覆已送出';
      document.getElementById('receipt-note').textContent='人數或安排有變動\n請直接 LINE 告訴我們';
      document.getElementById('receipt-note').hidden=record.attendance==='maybe';
      document.getElementById('response-summary').textContent={yes:"太棒了！婚禮見！ 🥳",maybe:"想好再敲我們 ♡",no:"那就另約啦 ☺️"}[record.attendance];
      document.getElementById('invitation-confirmation').textContent={digital:'已預定『電子喜帖』',paper:'已預訂『電子＋紙本喜帖』',both:'已預訂『兩種喜帖』'}[record.invitationFormat] || '';
      document.getElementById('invitation-confirmation').hidden=!record.invitationFormat;
      document.getElementById('success-title').focus({preventScroll:true});
    }catch{title.textContent=editingTitle;dialog.classList.remove('sending');status.textContent='還沒確認送達，內容有留著喔！';status.focus();}
    finally{dialog.classList.remove('sending');clearTimeout(timer);pending=false;submit.disabled=false;submit.textContent='送出意願 ♡';}
  });
})();

const photoSwitch = document.querySelector('.photo-switch');
let gesture = null;
let suppressClick = false;
photoSwitch.addEventListener('dragstart', event => event.preventDefault());
photoSwitch.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) {
    gesture = null;
    return;
  }
  suppressClick = false;
  gesture = event;
  if (event.pointerType === 'mouse') photoSwitch.setPointerCapture(event.pointerId);
});
photoSwitch.addEventListener('pointercancel', () => { gesture = null; });
photoSwitch.addEventListener('pointerup', event => {
  if (gesture?.pointerId !== event.pointerId) return;
  const dx = Math.abs(event.clientX - gesture.clientX);
  const dy = Math.abs(event.clientY - gesture.clientY);
  gesture = null;
  // Ignore synthetic clicks after touch or drag, but keep keyboard activation.
  const tap = Math.max(dx, dy) <= 12;
  suppressClick = !tap || event.pointerType === "touch";
  if ((tap && event.pointerType === "touch") || (dx >= 36 && dx > dy * 1.4)) switchPhoto();
});
photoSwitch.addEventListener('click', event => {
  if (!suppressClick || event.detail === 0) switchPhoto();
});
function switchPhoto() {
  photoSwitch.classList.add('has-switched');
  const [proposal, snow] = photoSwitch.querySelectorAll('picture');
  proposal.hidden = !proposal.hidden;
  snow.hidden = !proposal.hidden;
  photoSwitch.querySelector('span').textContent = proposal.hidden ? '02 / 02 ↻' : '01 / 02 ↻';
  photoSwitch.setAttribute('aria-label', proposal.hidden ? '切換至求婚合照' : '切換至雪人合照');
}
