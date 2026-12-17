# DiscPress V1.2

仿 CD 亚克力挂件 · 三面独立制版工作室。

[在线打开 GitHub Pages](https://wilderpanda.github.io/CompactDisc-Like-Press/)

- 封面、封底、CD 盘片分别上传、编辑、镜像和预览；支持编辑器正读文字。
- 底板宽高、盘片直径、出血、PPI、挂孔位置及圆角独立设置。默认底板 50 × 50 mm，盘片 Ø42 mm 无中心孔。尺寸是试制预设，工厂需确认。
- 「成品效果」支持正反面、正面、背面和三面拆件的亚克力模拟展示，可单独下载 2000 × 1480 PNG；生产 ZIP 包同时包含四张展示图。可通过「载入成品示例」体验三张内置独立设计。
- 本地导出独立 PNG、白墨、SVG 刀线、分层 RGB PSD、镜像备选、剪影、组合校样和工单 ZIP。
- 剪影依据透明像素或手动上传遮罩，不含自动抠图；AI 作图提供可复制提示词和 ChatGPT 导入流程，不在静态页面保存 API 密钥。
- RGB 印刷稿并非 ICC CMYK 或专色通道，交厂前需核样。

## 部署

在 Settings → Pages 中选 Deploy from a branch → main → / (root)。静态 index.html 无需安装依赖，也可下载后在现代浏览器直接打开。刷新将清空素材。

## 版本回退

V1.1 保存在 backup-v1.1-before-v1.2 分支。原有模块和本机 API 服务文件保留，V1.2 首页使用独立静态实现。
