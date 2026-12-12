# 3D 互動展示車 · Touch 3D Car Demo

手機與觸控螢幕用的 3D 汽車展示網頁，純靜態檔案，可直接放在 GitHub Pages。

- **單指拖曳**：旋轉視角
- **雙指捏合**：放大縮小
- **點車子部位**：跳出介紹卡（頭燈、尾燈、水箱護罩、輪胎、輪框、車門、後照鏡、車窗、車頂、引擎蓋、後車廂、保險桿、車身、排氣尾管）
- 點頭燈會開關燈，點輪胎或輪框會轉動，點尾燈會亮起煞車燈
- 下方可切換 5 種車色、重設視角、開關提示點、中英切換
- 25 秒沒人操作會自動回到初始視角並慢慢旋轉（適合展示機台）

![手機畫面](docs/preview-phone.png)

## 車子模型與授權

車子是用程式碼（three.js 的基本幾何形狀）自己組出來的**通用風格轎車**，不是任何真實品牌或車款，沒有使用外部 3D 模型檔，也沒有任何商標。部位介紹都是通用說明，不代表任何真實產品的規格。

- 本專案程式碼：MIT（見 `LICENSE`）
- [three.js](https://github.com/mrdoob/three.js) r187：MIT（見 `THIRD_PARTY_LICENSE-three.txt`），已打包進 `app.js`

## 檔案

| 檔案 | 用途 |
| --- | --- |
| `index.html`, `style.css`, `app.js` | 網站本體（`app.js` 是打包好的程式） |
| `src/car.js` | 車子的形狀與部位 |
| `src/parts.js` | 部位介紹文字（中／英），改這裡就能換內容 |
| `src/main.js` | 觸控、點選、鏡頭、介面 |

## 修改後重新打包

```bash
npm install
npm run build
```

本機預覽：`python3 -m http.server 8000`，再打開 http://localhost:8000 。網址加上 `?lang=en` 會以英文開啟。
