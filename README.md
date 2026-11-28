# 猫猫夜灯

一间不打烊的小房间。摸猫、捏泡泡、揉落叶、跟着光呼吸，或者只是坐一会儿。

给班里每个累了的人。里面没有“考试”两个字。

> **使用声明：只用于班级内部的非商业分享，不用于任何商业牟利。**
> 猫猫插画来自用户提供的干净九宫格原图；早期定位参考图来自小红书（水印：2642530653 / 6394814796），版权归原作者所有；如果原作者不希望被使用，会立刻撤下。完整说明见 [NOTICE.md](NOTICE.md)。

---

## 手机打开（公网）

永久地址（GitHub Pages）：

```text
https://yuying-9.github.io/cat-nightlight/
```

源码仓库：

```text
https://github.com/yuying-9/cat-nightlight
```

手机用流量或任意 Wi-Fi 都能打开。第一次加载完成后：

- iPhone Safari：分享 → **添加到主屏幕**
- Android Chrome：菜单 → **安装应用 / 添加到主屏幕**

页面会把 8MB 左右的图片、字体和音频缓存下来；缓存完成后再从桌面打开，即使断网也能离线使用。

> 仓库是公开的，页面、插画和音频都可以被访问；已写明仅班级内部非商业使用、版权归原作者。不要拿去做商业用途。

---

## 局域网打开（备用）

在这个文件夹的上一级打开终端：

```powershell
python -m http.server 8787 --bind 0.0.0.0 -d "猫猫夜灯"
```

电脑上打开 `http://127.0.0.1:8787/`。

手机和电脑连同一个 Wi‑Fi，在手机浏览器里打开：

```text
http://<电脑的局域网 IP>:8787/
```

Windows 查 IP：

```powershell
ipconfig
```

找 `IPv4 地址`，类似 `192.168.1.23` 或 `10.194.217.34`。

> 第一次手机打不开，多半是 Windows 防火墙拦了 Python。允许“专用网络”即可。
> 学校 Wi‑Fi 如果开了“设备隔离”，手机和电脑互相访问不了，就换手机热点，或者直接部署到公网（见下文）。

声音需要先点一下页面才会出现——这是浏览器的自动播放限制，不是坏了。

---

## 里面有什么

- **猫猫**：用你后来给的干净九宫格原图重新抠的九只猫，前爪都完整。可以摸，按住会呼噜；轻点会小幅抬爪，多摸几下会翻肚皮。动作只做轻微位移和缩放，不再突然换成另一张整只猫的图，所以切换是顺的。
- **九身毛**：橘子、三花、狸花、奶牛、芝麻、白猫、蓝猫、银渐层、布偶。点“换一身毛”随时换。
- **捏泡泡**：96 颗，按住拖动可以连成一片，声音是现场合成的。
- **揉落叶**：34 片叶子，按住蹭过去会碎，带一点颗粒感的脆响。
- **一起呼气**：四秒吸气、六秒呼气，六轮，大约一分钟。
- **捏软糖**：按住软糖往四周拉，松手会自己弹回来，带一点点软软的音效。
- **吹蒲公英**：点一下，几颗小白伞就飞走；吹完可以再长一朵。
- **白天 / 夜晚**：右上角的太阳/月亮切换。白天有太阳、云和浅色房间，夜晚是雨夜和暖灯；标题和墙上的便签也会跟着换。
- **环境声**：右上角云朵按钮控制，默认打开，可以关掉。夜晚是雨声，白天是一段轻音乐盒；切换白天/夜晚时会换轨，不会两首一起放。
- **留声机**：窗台上有一台小留声机，点一下放歌，再点一下停。留声机播放时会**暂停**环境声，只留一轨；播完/停下后环境声自动回来。
- **一封信**：给今晚的你；下面可以写一句只存在本机的话。落款现在是“你们班的心委”，可以改。
- **版本检查**：公告卡片和信件页各有一个“检查版本”按钮。只检查，不自动刷新；检测到新版本才出现刷新链接，没网或已最新就保持安静。
- **台灯**：点一下可以关灯。灯关了，猫还在。

所有互动记录只存在浏览器 `localStorage` 里，不上传，不联网（除了加载页面本身）。

---

## 想改哪里

| 想改 | 去哪里 |
| --- | --- |
| 信的内容、落款、底部求助提示 | `index.html` 搜索“给今晚的你” |
| 猫猫说的话 | `js/app.js` 里的 `speechLines` |
| 游戏文案、标题 | `index.html` 和 `js/app.js` 里的 `gameMeta` |
| 颜色 | `css/style.css` 顶部的 `:root` |
| 毛色、顺序、名字 | `js/app.js` 里的 `SKINS`，图片在 `assets/cats/` |
| 轻点/翻肚皮的动作 | `css/style.css` 里的 `.is-pawing`、`.is-rolling` 和 `js/app.js` 的 `showBelly` |
| 猫猫名字 / 页面标题 | `index.html` 的 `<title>`、`.brand__name`，以及 `manifest.webmanifest` |

换字体的话，把完整字体放在**和 `猫猫夜灯/` 同级的 `字体源文件/`** 里（不要放进网页目录，完整中文字体有 28MB），再跑 `tools/subset_fonts.py` 生成子集；`css/style.css` 最上面的 `@font-face` 指向子集文件。

---

## 已经部署

这个页面是纯静态的，现在托管在 GitHub Pages：

```text
https://yuying-9.github.io/cat-nightlight/
```

修改后更新：

```powershell
git add .
git commit -m "更新猫猫夜灯"
git push
```

GitHub Pages 会自动重新构建，通常一两分钟。`sw.js` 只有在 HTTPS 或 `localhost` 下注册；局域网 HTTP 也能玩，但没有离线缓存。

---

## 文件结构

```text
猫猫夜灯/
├─ index.html              页面结构
├─ css/style.css           视觉、布局、动效
├─ js/app.js               互动、合成音效、小游戏
├─ manifest.webmanifest    PWA 信息
├─ sw.js                   离线缓存
├─ version.json            给“检查版本”按钮读的版本号
├─ NOTICE.md               非商业与插画来源声明
├─ assets/
│  ├─ icon-192.png         应用图标（三花猫抠图）
│  ├─ icon-512.png
│  ├─ icon-maskable-512.png
│  ├─ cats/                九只猫的透明 PNG（干净原图重抠）
│  ├─ audio/               夜雨、白天音乐盒、留声机音乐（m4a）
│  └─ fonts/               开源中文字体（已做子集）
├─ tools/
│  ├─ source/              干净九宫格原图 + 两张旧参考图（只在制作时用）
│  ├─ cutout_final.py      用 rembg 重新抠图
│  ├─ extract_audio.py     从录屏里抽环境声和音乐
│  ├─ subset_fonts.py      重新生成字体子集
│  ├─ make_icons_new.py    用三花猫重新生成图标
│  └─ cdp.mjs              本地截图/检查用的小脚本
└─ DESIGN.md               设计笔记
```

改完 `index.html`、`css/style.css` 或 `js/app.js` 后，如果加了新汉字，要重新跑一次字体子集，否则新字会回退到系统字体：

```powershell
$env:PYTHONPATH="..\.tools\pylibs"
python tools\subset_fonts.py
```

（`fonttools` 只是生成时用，页面运行时不需要。）

如果改了猫猫素材，`tools/cutout_final.py` 可以重新抠图。它依赖 `rembg` 的 `u2net` 模型和 `scipy`，只在制作时用，页面运行时不需要：

```powershell
$env:PYTHONPATH="..\.tools\pylibs312"
python tools/cutout_final.py
```

---

## 声音

声音分两类：

**1. 两条录音素材**（从你给的录屏里抽出来，放在 `assets/audio/`）：

- `rain-loop.m4a`：88 秒雨声循环，取的是 `22-55-29.mkv` 里最平稳的一段，首尾做了 2 秒交叉淡化，对应**夜晚**。
- `day-loop.m4a`：15 秒左右的轻音乐盒循环，来自 `23-10-17.mkv`，对应**白天**。
- `gramophone.m4a`：留声机音乐，来自 `23-10-57.mkv`，约 5 分 57 秒。点击窗台上的留声机播放，播完自动停。
- 白天/夜晚切换时，两轨环境声会换轨；留声机播放时环境声暂停，不会再叠在一起。

右上角三个按钮分别是：**白天/夜晚**、**环境声开关**、**总声音开关**。

**2. 现场合成的互动音效**（Web Audio，不需要音频文件）：

- 呼噜：低通噪声 + 24Hz 振幅调制
- 泡泡：正弦下滑 + 一小段高频噪声
- 落叶：带通噪声 + 随机颗粒包络
- 点击/换毛色：短促的三角波

整个页面（含九只干净猫图、三条音频、字体）大约 9MB；音频只在需要时加载，环境声按当前主题循环。

---

## 素材与许可

- **站酷快乐体**（ZCOOL KuaiLe Regular）：SIL Open Font License 1.1，许可见 `assets/fonts/OFL-ZCOOLKuaiLe.txt`。
- **霞鹜文楷**（LXGW WenKai Regular）：SIL Open Font License 1.1，许可见 `assets/fonts/OFL-LXGWWenKai.txt`。
- **猫猫插画**：来自网上参考图（小红书水印：2642530653 / 6394814796），版权归原作者所有。只做了抠图、裁切和尺寸调整，仅用于班级内部非商业分享；如原作者有异议会立即撤下。详见 [NOTICE.md](NOTICE.md)。
- **环境声 / 留声机音乐**：来自用户提供的录屏素材，版权归原作者所有。只做了截取、循环交叉淡化和 AAC 转码，仅用于班级内部非商业分享。详见 [NOTICE.md](NOTICE.md)。
- **房间、小游戏、图标排版、合成音效**：本项目自己画的 / 写的。
- 设计方法参考了 [anthropics/skills 的 frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design)，刻意避开了常见的“AI 感”模板。

如果你要把这个页面公开分享，请保留上面两条字体许可和 `NOTICE.md` 的插画来源说明。

---

## 给下一个想改的人

- 猫的底层是当前毛色，轻点/翻肚皮只做 CSS 位移和缩放，不再切换到旧动作图。
- 九只猫的透明 PNG 都在 `assets/cats/`，换图只需改 `SKINS` 里的 `img` 路径；重新抠图脚本是 `tools/cutout_clean_skins.py`。
- 泡泡和落叶都用 `pointerdown` + `pointermove` + `elementFromPoint`，手指拖过去就能连续触发。
- 主题用 `body[data-theme="day"]` 覆盖房间的 CSS 变量，不复制页面。
- 环境声分白天/夜晚两个 `<audio>`，留声机音乐是第三个；同一时间只放一轨。状态在 `state.ambientOn`、`state.theme` 和 `musicPlaying`。
- 所有动画尽量只改 `transform` / `opacity`；猫的图层没有挂 `filter`，避免手机上掉帧。

猫猫夜灯 · 一个不打烊的小房间 · 非商业
