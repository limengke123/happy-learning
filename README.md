# Momo 的单词篮子

给 2–3 岁双语宝宝做的「听音找图」小游戏：看图、听英语/法语、点一下。一轮 3–5 分钟，到点就停；家长长按进入设置。

**在线玩：** <https://limengke123.github.io/happy-learning/>（手机浏览器「添加到主屏幕」即可安装成 App）

![游戏界面](shots/showcase-game.png)

## 特点

- **153 个词**，分名词 / 动词 / 形容词 / 位置词，法语带冠词（`une pomme`、`du lait`）。
- **圣诞小套装**：8 个圣诞主题词（圣诞树、圣诞老人、驯鹿、雪人、礼物、铃铛、蜡烛、圣诞袜），英法双语三档提示。
- **英语 / 法语 / 双语**三种模式，两种语言各有 L1–L3 三档难度，独立设置、独立记录熟练度。
- **每轮 6 / 8 / 10 题，每题 3–5 个选项**，主界面只有图片和声音。
- **间隔重复**：按 1 / 2 / 4 / 8 / 16 轮安排复习，支持只复习到期词。
- **温和纠错**：点错不提示失败，错两次后正确卡片发光。
- **动作插曲**：一轮中间插入 `Clap your hands!`，让孩子站起来动一动。
- **月度检查**：每词只出一次，结束后给出正确率和错词清单。
- **海边寻宝**：Winnie 藏宝、Gabby 帮忙找，听一句线索，从 4 张卡里找出宝藏在正确位置的那张；4 张卡是同一个宝藏，只有位置不同，专练位置词和形状词。每轮 5 题，2 个新任务 + 3 个复习任务，进度单独记，不动单词的间隔重复进度。
- **首页显示版本号**：主页底部显示当前版本（v26），方便确认手机上是不是最新版。
- **离线 / 无账号 / 无上传**：进度存在本机，安装后可离线使用。

## 设计原则

孩子还不识字，所以只用「图片 + 声音 + 动作」；选项少、语速慢、留等待时间、到点就结束。屏幕只是辅助，玩完后去家里找对应的真实物品，比多玩一轮更重要。参考 WHO / AAP 建议，2–5 岁每天屏幕时间不超过 1 小时，且最好由家长陪同。

## 本地运行

```bash
python3 -m http.server 8765
```

打开 <http://localhost:8765>。首次需点「开始玩」才会出声（浏览器自动播放限制）。PWA 安装和离线功能需要 HTTPS 或 localhost。

## 项目结构

```
index.html / styles.css / app.js   页面、样式、游戏逻辑
word-data.js                       词库数据（加词改这里）
audio/  flashcards/  icons/        音频、图片卡、图标
sw.js                              Service Worker（改代码后把 VERSION 和首页版本号一起加一）
tools/                             校验、音频生成、图片下载脚本
```

## 加词与换声音

- **加词**：编辑 `word-data.js`，运行 `python3 tools/generate_audio.py`（需 `pip install edge-tts`）；推到 `main` 后 CI 也会自动补生成音频。
- **换成爸妈的声音**：直接替换 `audio/en|fr/<词>_prompt*.mp3` 等同名文件，无需改代码。

## 部署

push 到 `main` 后，GitHub Actions 先运行 `tools/validate.py` 校验，通过后同步到 `gh-pages` 发布。

## 版权说明

19 张图片卡来自 [ARASAAC](https://arasaac.org)（作者 Sergio Palao，[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)），禁止商用。语音由 Microsoft Edge TTS 生成，仅建议个人使用。
