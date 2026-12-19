# FingerTone
指尖 · 吉他学习与指弹练习平台

## 练习工具

- **《晴天》指弹跟练**：67 小节，按节拍高亮六线谱与和弦图。点击小节定位，空格播放或暂停，方向键切换小节。点一节即可循环，再点另一节会自动补齐连续选段，也可按音选取。支持 30–180 BPM、听弹交替、渐进加速、原版、自然版及 Meta 版。

- **随机识音**：C 大调第一把位，从五弦三品的 C3 到二弦一品的 C4，每轮 100 题。可在指板上点选，也可用麦克风答题。
- **大调指板**：切换 12 个大调，点击音位试听，查看音名和级数。
- **吉他调音器**：先选择要调的弦，再单独拨响空弦。标准定弦从六弦到一弦为 E2、A2、D3、G3、B3、E4。
- **节拍器**：调整速度和拍号，跟着声音和指示灯练习。

## 运行与部署

直接打开 `dist/index.html` 即可使用手动练习。需要麦克风时，请使用 HTTPS 或本机的 localhost，并在页面中点击授权。例如在项目根目录运行：

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

打开 http://localhost:8000/ 。麦克风音频只在本机浏览器中处理。请一次只弹一个音，识别结果可以区分八度，但无法区分同音高的不同指法。

## 添加歌曲
每首曲子在 songs/ 下独立维护一份 JSON，参考 qingtian.json。执行 `node build.mjs` 后首页按 category 分组，生成 dist/<id>.html。保持 id 不变可保留网址与浏览器练习记录；仅在编排兼容时复用旧 id。首页以文件名排序，第一首作为封面。发布完整 dist，支持本地直接打开。无需录音、服务器或第三方 CDN。

- 元数据：id（小写字母开头，允许数字、短横线）、title、artist、category、bpm、beats（2 至 6 拍，四分音符一拍）、capo（变调夹品数）。
- sections：各段为 [首节,末节,名称]，从 1 开始，连续覆盖。bars 每项一个小节。
- tab：起音间空格分隔，弦:品，如 4:2；同弹如 6:0+2:3，击勾滑在对应音前加 H/P/S，休止用 -。lengths 与起音一一对应，以十六分音符为单位，4/4 一节合计 16。
- chords：每个起手为 [从零开始的起音序号,和弦名,六到一弦的品位字符串,对应指号字符串]。如 [0,"Em7","xx203x","002040"]。指法图暂用单字符品位，按谱变化音不必全按住。
- 变化音、连音技巧与延音按谱面模拟，并非录音。新增未支持的节拍、调弦或特殊技巧需扩展模板。
- 默认自然版，首次播放时载入与原版共用的基础库。仅选择 Meta 版并播放才会加载真实分弦采样。首次加载期间保留当前声音。换曲可复用浏览器缓存。谱面和演奏均不依赖旧版录音文件。
- Netlify 使用 `node build.mjs` 发布 dist。只有 dist/banks 下按内容命名的文件缓存一年。发布时同步提交 src/samples.json 和对应采样文件，不要覆盖同名文件。普通构建不需要 FFmpeg。
- 离线打包：构建后运行 `node tools/offline.mjs qingtian qingtian-offline.html`，目标文件不能已存在。
- 采样授权见 dist/credits.txt 和 COPYING.txt。重建采样需要 FFmpeg（libmp3lame）、Python + NumPy/SciPy、TimGM6mb、FluidSynth 3 及 Meta Steel Guitar 的原始 OGG。依次执行 `gcc dist/notes.c -o notes -l:libfluidsynth.so.3 -lm`、`./notes`、`python tools/pack-meta.py <采样目录>`、`node tools/pack-tones.mjs`、`node build.mjs`。本次 Meta 库覆盖《晴天》所用弦位，其他弦位按同弦最近采样移调。
- 用 Node.js 22+ 执行 `node --test tests/*.mjs`。
