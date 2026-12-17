# 素材與重建

- 原創場景、建築、電車內裝、海、船、山島、環境音及實拍：MIT。
- Three.js 與附帶模組：[THREE-LICENSE](dist/THREE-LICENSE.txt)。
- cpp-3d-styles #503 濕路、#545 碎石與海浪、#569 船型與水動力靈感：MIT，[出處](dist/bay/CREDITS.txt)、[授權](dist/bay/LICENSE-MIT.txt)。
- Poly Haven 兩款天空與 AmbientCG 的柏油、石材和砂礫採 CC0：[天空出處](dist/bay/CREDITS.txt)｜[地面出處](dist/materials/CREDITS.txt)。
- Mint 的人物、汽車、老屋備援、神社為 CC0：[各檔案出處](dist/km-assets/CREDITS.txt)。
- 江之島站照片和示意圖只參考，未把照片放進遊戲：[考據記錄](dist/km-assets/STATION-REFERENCES.txt)。

C++ 生成需 libwebp 與上列 CC0 官方天空 4K HDR。不重烘則不需下載。

```sh
g++ -std=c++17 -O3 tools/bake-shonan.cpp -lwebp -o /tmp/tidehaven-bake
/tmp/tidehaven-bake dist/bay materials
/tmp/tidehaven-bake dist/bay island
/tmp/tidehaven-bake dist/bay sky kloofendal_48d_partly_cloudy_puresky_4k.hdr day day
/tmp/tidehaven-bake dist/bay sky industrial_sunset_02_puresky_4k.hdr dusk dusk
blender -b --python-exit-code 1 --python tools/bake-coast-cars.py
```
