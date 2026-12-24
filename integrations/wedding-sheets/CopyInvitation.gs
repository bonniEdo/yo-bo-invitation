// Add this file to the spreadsheet-bound project, then reload Sheets.
function onOpen() {
  SpreadsheetApp.getUi().createMenu('💌 婚禮邀請')
    .addItem('📋 複製邀請訊息', 'copyInvitation_')
    .addItem('建立／同步雙方名單', 'weddingHostsSetup_')
    .addItem('更新回覆設定', 'weddingSetup_').addToUi();
}

function copyInvitation_() {
  const ui = SpreadsheetApp.getUi();
  const selection = SpreadsheetApp.getActiveRange();
  if (!selection || selection.getRow() < 2 || selection.getNumRows() !== 1)
    return ui.alert('請在總名單或雙方分頁選取一位賓客。');
  const row = selection.getRow(), sheet = selection.getSheet();
  const book = sheet.getParent(), master = weddingSheet_(book,0);
  let guest;
  if (sheet.getSheetId() === master.getSheetId()) {
    guest = master.getRange(row,1,1,13).getValues()[0];
  } else {
    const ids = JSON.parse(PropertiesService.getScriptProperties().getProperty(W_HOST_KEY)||'[]');
    const host = ids.indexOf(sheet.getSheetId());
    if (host < 0) return ui.alert('請在總名單或雙方分頁選取一位賓客。');
    const source = sheet.getRange(row,1,1,5).getValues()[0];
    const matches = weddingRows_(master,14).filter(g=>source[4] && g[5]===source[4]);
    guest = matches[0];
    if (matches.length!==1 || guest[13]!==W_HOSTS[host] || guest[0]!==source[0] || guest[1]!==source[1])
      return ui.alert('名單尚未同步，請確認姓名與邀請方後再試。');
  }
  const [name,,,,,id,url,,,,custom,,disabled] = guest;
  if (!name || disabled || !id || !String(url).endsWith('#invite=' + id)) {
    return ui.alert('請先確認這位賓客的專屬連結已產生且未停用。');
  }
  const message = custom || [
    '我們要結婚啦！🎉',
    '想邀請你一起見證我們的重要時刻，',
    '再麻煩你幫我們填寫出席意願 ♡', '',
    '💌 你的專屬連結，不要轉傳歐！',
    '🔗 ' + url,
    '之後要修改回覆也是這個連結～'
  ].join('\n');
  if (typeof message !== 'string' || !message.includes(url) ||
      message.split('#invite=').length !== 2) {
    return ui.alert('K 欄訊息與 G 欄連結不一致，請先確認。');
  }
  const safe = message.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const html = HtmlService.createHtmlOutput(`
    <style>
      body{margin:12px;background:#faf8ef;color:#38392c;font:16px system-ui}
      textarea,button{box-sizing:border-box;width:100%;border:1px solid #bcaa84;border-radius:12px;padding:12px;color:inherit;font:inherit}
      textarea{height:265px;line-height:1.55;resize:none}
      button{margin:12px 0;background:#f5e7a9;cursor:pointer}
    </style>
    <textarea readonly aria-label="邀請訊息">${safe}</textarea>
    <button>📋 複製邀請訊息</button>
    <div role="status"></div>
    <script>
      const box = document.querySelector('textarea');
      document.querySelector('button').onclick = async () => {
        box.focus();
        box.select();
        let copied = false;
        try { copied = document.execCommand('copy'); } catch (_) {}
        if (!copied) {
          try { await navigator.clipboard.writeText(box.value); copied = true; } catch (_) {}
        }
        document.querySelector('[role=status]').textContent = copied
          ? '已複製！可以直接貼到 LINE 或 Telegram。'
          : '已選取文字，請按 ⌘C 或 Ctrl+C 複製。';
      };
    </script>`).setWidth(440).setHeight(385);
  ui.showModalDialog(html, '第 ' + row + ' 列 · ' + name);
}
