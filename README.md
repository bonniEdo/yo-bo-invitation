# 鑫佑 & 宛瑩的婚禮小誌

2027 年 6 月 19 日，12:00 入座、12:30 午宴。場地為晶宴・御豐館／綺麗劇場，地址：新竹市東區公道五路三段 1 號 2 樓。

## 喜帖與出席意願

若要發布整合版，請在 GitHub Pages 選擇從 `feature/invitation-rsvp` 根目錄發布。首頁 `index.html` 同時包含翻頁喜帖及出席意願表單，封面和婚宴資訊頁皆可開啟。直接回覆的連結為 https://bonniedo.github.io/yo-bo-invitation/#rsvp 。

`survey-preview/` 保留原本的獨立調查入口。整合頁共用該目錄的 `survey-config.js` 及 `assets/survey.js`，使用 `assets/reply.css` 控制整合版外觀。請勿用舊分支的匯出腳本覆蓋共用程式。測試時攔截 Google 表單 POST，以免送出測試資料。

正式喜帖相簿目前恢復為原本三張婚禮插畫，支援左右切換、愛心選圖與點圖放大。日後可在 `config.js` 的 `photos` 替換為婚紗照；第 0 張為封面／封底，其後三張對應相簿。

## 桌機跨頁與手機單頁

封面與封底始終維持直式 2:3，開合時使用等比尺寸，照片不會因桌機寬度被裁成橫幅。視窗寬度達 1000px 時，內頁以左右兩葉及中央書脊呈現，右葉向左翻；較窄視窗維持原本單頁順序。改變視窗寬度時會搬回同一批內容節點，保留相簿、故事與行事曆事件。

`assets/invitation-spread.css` 控制跨頁版面，`assets/invitation-material.css` 最後載入並繪製書脊、右側書口、底部疊頁與立體陰影；`assets/invitation-book.js` 控制等比開合、節點分葉及翻頁動畫。意願調查使用獨立樣式與程式，未受影響。

## 更新

- 婚宴設定在 `config.js`，場地名稱與場館分別為 `venueName`、`venueRoom`。
- 修改日期、地點後執行 `node scripts/generate-calendar.cjs` 重新產生行事曆檔案；更新下載網址的版本號，避免行動瀏覽器快取舊場館。
- 表單收件程式留在 `integrations/` 供歷史參考，目前使用 Google 表單。

## 預覽與發布

本地執行 `python -m http.server 8090`。

不要把賓客資料、API key 或私人收件內容提交到 repo。
