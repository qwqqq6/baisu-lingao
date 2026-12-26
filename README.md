# 临高启明 · 执政者

[在线游玩](https://qwqqq6.github.io/baisu-lingao/)　·　[上船须知](docs/新编/上船须知.md)　·　[加入 QQ 群](https://qm.qq.com/q/KmuwMgAzse)　·　[经典版](https://qwqqq6.github.io/baisu-lingao/classic.html)

![临高启明 · 执政者　第一卷 启航](docs/images/sail.jpg)

“马工，发给我的东西也算在二百公斤里头？”

马千瞩说当然算。他倒愿意请教一下这位仁兄，带电脑去明朝还有些道理，怎么还非得把这对音箱也带了去？

寄回去，还是找两个人，一人替他捎一只？

## 第一卷《启航》　1.2.0

一回看一张牌。按住插图或正文往左、往右划，松手落定。也可以点选项或按方向键。按住一案能看出得失，移开手再松开就取消了。

人手、物资、戒备、士气都得留点余地。图标下的短线太长太短都会变成橙色。哪一项用尽或满溢，当场收卷。余量和交情用文字表示，按住看箭头，回头翻纪事也只见升降。每幕过关前有两家要打交道。谁肯搭手，谁肯出力，谁还记着上回那笔账，点图标就知道。

- **全卷**从原著《启航》末三节出发，接《新世界》全卷，直到《建立新体系》。十二幕、五名当值人、十二家交情。插话和十二条支线沿途穿插，前一件事可能隔几幕才有人提起。
- **精简**只读要紧处，保留各节的必经场面、险情和岔史。换篇幅从下一张起生效。
- **重走**可从卡底的回音、纪事、支线或结局页回到从前。存档保存在当前浏览器。换网址、换设备或移动文件前，请先在「存档」里导出。
- **看图听曲**可在「本卡详情」里翻图录，封面点「题记」能进原声馆。游戏本身无需第三方音乐或图片服务。
- **同人改编**采用读者维护的[临高启明公开图书馆](https://lgqm.halu.lu/)的章目。登岸的事照原书，席亚洲落水以后那段广播、送督工上飞艇的梦，都是另添的笑话。见[资料与制作](docs/新编/资料与制作.md)。

## 在本机运行

工程根目录运行以下命令，用浏览器打开 <http://127.0.0.1:8080/>。运行游戏无需安装前端依赖。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory game
```

要带一份单文件离线版，在工程根目录执行以下命令。生成的 HTML 含全部新编插图、音乐和音效，用浏览器打开即可。查看原章、打开 QQ 群邀请仍需联网。

```sh
python3 -B tools/sail_pack.py --html dist/启航.html
```

经典版入口为 [game/classic.html](game/classic.html)，使用 HTTP 服务打开。原有继任规则、内容包、Mod 和存档各自保留，见[经典版说明](docs/经典版说明.md)。新编本可接续早期 1.0.0 试玩书签，1.2.0 沿用 1.1.0 的存档格式。

## 改稿与验证

- [全卷方案](docs/新编/全卷方案.md) 和 [分幕底稿](docs/新编/幕稿/) 记录主线、支线与关口。开发文档会说破结局与结算细节。
- [新编第一卷怎样写人说话](docs/文风指南.md) 记了几处改稿的来由，另有[经典版文风指南](docs/经典版文风指南.md)。
- [写卡手册](docs/新编/写卡格式.md) 说明怎样接一段后文。改稿后运行 `python3 -B tools/sail_book.py` 生成静态卡包。
- [验收记录](docs/新编/验收记录.md) 列出可复跑的检查。`tools/sail_samples.cjs` 可生成[试读书签](docs/新编/试读书签.md)，从几处岔口直接读起。
- 新编运行代码在 `game/sail/src`，图声在 `game/sail/assets`，验算指令与测试在 `game/sail/tests`。构建网站用 `python3 -B tools/build.py --out dist`，会重新创建发布目录。

```sh
python3 -B tools/sail_book.py --check
node --test game/tests/node/
node tools/sail_reach.cjs
node tools/sail_samples.cjs dist/试读书签
python3 -B tools/validate_content.py
```

## 署名与许可

《临高启明》由吹牛者等创作，原著权利归原权利人。本项目是非官方同人创作。程序见 [MIT](LICENSE)，同人内容见 [CC BY-NC-SA 4.0](LICENSE-CONTENT)，请勿商用。题字字库见 [SIL OFL](tools/fonts/OFL.txt)。经典素材见 [CREDITS](game/assets/CREDITS.md)。
