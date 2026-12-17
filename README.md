# 潮汐港 Tidehaven
**櫻潮線｜沿海慢走，找個位子看天、聽浪。**

沒有任務倒數。你可以沿海散步，在四張長椅休息；想換一段海岸，再搭電車來往江之島站和濱海展望台。「舊港城」則保留自由探索、駕車和白塔棧橋。

| 看海席 | 日式茶屋 |
| --- | --- |
| ![櫻潮線海岸與夕光](media/coast.jpg) | ![茶屋與平交道的濕路倒影](media/crossing.jpg) |
| **車窗海景** | **舊港城** |
| ![電車窗外的海景](media/train.jpg) | ![紅磚市場、海灣旅寓與車輛](media/harbor.jpg) |

**[播放遊戲展示・MP4](media/walkthrough.mp4)** · [江之島站](media/station.jpg) · [濱海展望台下車](media/bay.jpg)

以上是遊戲相容模式的實拍畫面，不是離線 Blender 場景。展示片的聲音另外用原創合成器配製。

## 開始玩

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

開啟 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。舊港城在右上，也可直接開啟 [tidehaven.html](http://127.0.0.1:8000/tidehaven.html)。不用 npm、API 金鑰、外部 CDN 或帳號。請用 HTTP，不要用 file:// 開啟。

| 動作 | 操作 |
| --- | --- |
| 散步 | WASD／方向鍵或手機搖桿，拖曳轉頭；也能點「沿岸慢走」。 |
| 看天與海 | 到長椅按 E 或點「坐下看海」。坐下後可轉頭、抬頭；「起身」才會離開。 |
| 取景 | 點「取景」（C）收起介面。輕點畫面、C 或 Esc 返回。 |
| 搭電車 | 江之島站 ↔ 濱海展望台。行駛中可預約下車，停靠時可直接下車；兩站均可步行到海岸。 |
| 環境音 | 進入遊戲後才播放；右上可靜音、調音量。 |
| 舊港城開車 | 靠近起點藍灰轎車，按 E／上車。W、S 控制加速煞車，A、D 轉向。|

## 美術與技術

- **櫻潮線**：三款重新建模的日式街屋，瓦片、門窗、格柵與雨遮是立體幾何。保留海浪、潮線、日景／夕照、平交道及神社。
- **舊港城**：重建紅磚市場、海灣旅寓、港灣修造所；其餘街廓補分層立面與屋頂輪廓。相容模式轎車由現有車身網格實際渲染八個角度。
- **遊戲**：Three.js / WebGL2；沒有 WebGL2 時仍可用 Canvas 相容模式走動，反射和部分細節簡化。
- **素材**：Blender 產生 GLB 與相容模式角度素材；C++ 烘焙天空、濕路與浪花；Web Audio 即時合成海浪、腳步、警鈴、車輪及引擎。沒有取用麥克風或外部音檔。

## 重建與驗證

model-source/ 有六套可編輯的 Blender 原檔；dist/ 已附遊戲成品，平常不必跑下列步驟。

```sh
blender -b -t 6 --python-exit-code 1 --python tools/build-street-kit.py
blender -b --python-exit-code 1 --python tools/build-rail-kit.py
node tools/prepare-sedan.mjs /tmp/tidehaven-sedan.json
blender -b -t 6 --python-exit-code 1 --python tools/bake-sedan.py -- /tmp/tidehaven-sedan.json
for f in tests/*.mjs; do node "$f" || exit 1; done
```

建議 Blender 4.3+、Node.js 22+。天空／柏油重烘步驟及第三方授權見 [ASSETS.md](ASSETS.md)。測試涵蓋路線、接駁時序、音效數值、素材及模型，不是手機效能認證。場景參考湘南海岸和江之島站，非測量地圖或 1:1 復刻。

原創程式、建築與合成聲音採 [MIT](LICENSE)；第三方素材各自沿用原授權。
