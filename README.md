# CompactDisc-Like-Press

[English README](README_EN.md) · [打开在线制版台](https://wilderpanda.github.io/CompactDisc-Like-Press/)

**DiscPress 1.1 · 仿 CD 亚克力挂件制版台**

将一张插画或照片做成仿 CD 亚克力挂件的打样文件。上传图片后自动排好底板和圆盘，核对校样后下载 ZIP。默认**底板双面 UV 外印、圆盘正面单印、固定贴合**，也可在工厂参数中关闭封底。

![DiscPress 桌面预览](docs/preview.png)

上传一张原图即可本地生成封面、封底和盘片三稿。封底默认自动制作双画幅；CD 盘片默认沿用封面，也可独立换图、调整构图和标题。需要无孔盘面时可选 Ø42 mm 无中心孔。默认 ZIP 包含 14 个文件。平面展示图与含出血的生产稿分开保存。

![封底预览](docs/back.png)

## AI 作图

- **ChatGPT**　打开「AI 作图」复制提示词和可选的封面参考图，在 ChatGPT 中生成后粘贴图片。适用离线单页与 GitHub Pages。
- **本机 API**　需要 Node.js 22+ 和独立计费的 OpenAI API 密钥。macOS 可运行 `zsh ./启动AI制版.command`，然后访问 [本机制版台](http://127.0.0.1:47831/)。支持文字生成与参考图生成。详见 [AI 接入说明](docs/ai.md)。

自动排版与本地制版无需密钥。只有使用外部 AI 功能才会向相应平台发送信息。

## 三步出样

1. 上传有权使用的原始图片。支持 PNG、JPEG、WebP，最大 30 MiB。示例图和示例标题会自动移除。不要把商品宣传海报当作原始图，否则海报上的背景和文字也会印出。
2. 核对「成品效果」「拆件预览」「生产排版」。默认底板 70 × 60 mm，圆盘直径 54 mm。可选填标题，或在「调整构图」里移动、缩放及保留全图。生产排版可分别看标注、彩印、白墨、刀线。
3. 核对封底的右上挂孔和正读文字，点击「确认并导出生产包」，检查警告与校样，勾选确认，下载 ZIP。将整包交厂核样，提醒工厂先看 `07_ORDER.txt`。生产包内的 PNG 和 PSD 提供两种等效交付方式，不能叠加输出。

本项目采用可调整的通用打样尺寸。参考图无法确定实际刀模、印刷面、夹层和公差。请在打样前核实板材厚度、白墨、胶黏剂、刀补、孔位、色彩和设备要求。需要抽拉、旋转、透过透明板观察的反面镜像印刷、CMYK 或专色通道时，须按工厂规范另行制版。

## 直接发布到 GitHub Pages

1. 将仓库内容放入目标仓库的 `main` 分支。确保 `index.html`、`assets/` 和 `src/` 位于仓库根目录。使用 ZIP 时先解压再上传里面的文件，保留 `.nojekyll`。样例工单、客户稿和测试输出请留在仓库外。
2. 在 Settings → Pages 中将发布源设为 **GitHub Actions**，使用仓库已有的 [Pages 工作流](.github/workflows/static.yml)。推送到 `main` 或在 Actions 中手动运行该工作流即可发布。参见 [GitHub Pages 发布源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
3. 打开 GitHub 显示的站点地址，上传原图并测试一次下载。所有资源采用相对路径，支持项目子路径。

静态站点无需编译。保持 server.cjs 不含密钥，不上传 .env 或密钥文件。本地调试可在仓库根运行以下命令，在浏览器打开 [本地地址](http://127.0.0.1:8080/)。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

也可使用 Node.js 18 或更高版本生成独立 HTML，之后直接双击打开。离线时请打开生成的单页。浏览器可能限制从文件系统直接打开源目录的 index.html 后读取示例图像像素。

```sh
node build-offline.cjs
```

## 文档和源码

- [封面、封底与 CD 盘片三稿设计](docs/disc-design.md)
- [产品规则、输入、生产文件与异常处理](docs/production.md)
- [与原仓库的关系、模块与验证方法](docs/engineering.md)
- [示例图的生成记录](docs/artwork.md)
- [Lucide 图标许可](assets/LUCIDE-LICENSE.txt)

本项目参考 [arknights-merch-generator v1.5](https://github.com/CuilbNacl/arknights-merch-generator/tree/32599058efb503d7cfac88277e2a8a74c6e14f9f) 的本地渲染和印刷分层思路，独立实现挂件模板与导出器。未包含原项目的游戏素材、字体、模板和打包代码。示例插画由 AI 生成。发布者可按自身需要为原创部分选择许可证，第三方图标保留其原许可。
