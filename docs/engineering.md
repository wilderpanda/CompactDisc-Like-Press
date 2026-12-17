# 代码设计与验证

## 原项目中值得复用的设计

参考 [CuilbNacl/arknights-merch-generator 的 3259905 提交](https://github.com/CuilbNacl/arknights-merch-generator/tree/32599058efb503d7cfac88277e2a8a74c6e14f9f)。该版本公开了 docs 目录下的部署产物，未见原始开发目录和构建配置。以下定位针对这一提交的打包脚本。

| 原仓库中的实现 | DiscPress 的取舍 |
|---|---|
| [模板几何与模板选择](https://github.com/CuilbNacl/arknights-merch-generator/blob/32599058efb503d7cfac88277e2a8a74c6e14f9f/docs/assets/index-C4p8ZV9Q.js#L21477-L21660) 将形状、尺寸和孔位写进模板 | 只做一款两件式挂件，通过纯函数统一计算装配和印刷坐标 |
| [人物图层与背景合成](https://github.com/CuilbNacl/arknights-merch-generator/blob/32599058efb503d7cfac88277e2a8a74c6e14f9f/docs/assets/index-C4p8ZV9Q.js#L24855-L24898) 与 [背面白墨](https://github.com/CuilbNacl/arknights-merch-generator/blob/32599058efb503d7cfac88277e2a8a74c6e14f9f/docs/assets/index-C4p8ZV9Q.js#L25064-L25103) 分别绘制，后者重新读取人物源图，需注意蒙版一致性 | 本模板定义为满版白墨，透明原图先填底。彩印与白墨共用零件轮廓，白墨只改变边界收缩值 |
| [分组与 PSD 输出](https://github.com/CuilbNacl/arknights-merch-generator/blob/32599058efb503d7cfac88277e2a8a74c6e14f9f/docs/assets/index-C4p8ZV9Q.js#L29505-L29625) 按模板生成像素图层，写入分辨率 | 在每一层名称中标明零件与印刷用途，额外写入彩色合成图，并用等尺寸 PNG 和 SVG 作为独立交付文件 |
| [导出操作](https://github.com/CuilbNacl/arknights-merch-generator/blob/32599058efb503d7cfac88277e2a8a74c6e14f9f/docs/assets/index-C4p8ZV9Q.js#L38798-L38855) 分别导出 PSD、预览和配置 | 独立工单记录当次参数与质量警告，默认 14 个文件进入同一个 ZIP，文件名按角色固定 |

参考仓库的 [LICENSE](https://github.com/CuilbNacl/arknights-merch-generator/blob/32599058efb503d7cfac88277e2a8a74c6e14f9f/LICENSE) 对代码和素材区分授权。本项目不分发其打包模块、美术、字体或模板。实际下载的样例 PSD 已额外用该仓库的 PSD 模块进行本地回读，识别到图层名、隐藏标记、8 位通道和分辨率。此模块不属于运行依赖。

## 模块

- [geometry.js](../src/geometry.js) 集中定义预设、工厂参数约束、拼版计算、有效精度和 SVG 输出。几何以 mm 为单位，挂孔和中心孔相对于各自零件左上角。
- [render.js](../src/render.js) 的 paint 使用相同装配坐标画底板和圆盘。轮廓通过偶奇规则挖孔。厚度、反射和珠链仅出现在 mock 和 parts 的展示流程。
- [files.js](../src/files.js) 从几何生成两张 RGBA 拼版。PNG 重写 pHYs，PSD 写入分辨率资源、4 个区域图层、透明通道和合成图。图层外接框向外取整以保留边缘抗锯齿。ZIP 包含 CRC-32，支持时使用浏览器的原始 Deflate 流压缩 PSD。
- [app.js](../src/app.js) 处理导入、构图草稿、视图、复核和导出状态。异步解码使用递增序号，避免旧文件覆盖后选图片。图片解码后冻结为 ImageBitmap，避免动画帧变化。配置与文件均驻留当前页面内存。
- [build-offline.cjs](../build-offline.cjs) 把脚本、样式、图标、图像和图标许可打入一个本地 HTML。发布网页可直接使用根目录静态文件。

更改工厂默认值时同步查看 BASE、LIMITS、快捷规格、制版说明与测试。更换刀模需同时更新 geometry、outline、svgCut、定位公式、预检和值域，再做实物样品确认。

## 1.1 新增模块

- [geometry.js](../src/geometry.js) 的 rearState 合并独立封底与自动封底数据。sheetFor 根据正面画板宽度反算翻面坐标。preflight 阻止任何一面低清晰度的双面导出。
- [render.js](../src/render.js) 的 coverBack 负责封底，flatCover 只生成成品展示图。背面印刷文件与展示图分别使用拼版和成品坐标。
- [ai.js](../src/ai.js) 管理提示词、参考图、候选预览和明确应用。[server.cjs](../server.cjs) 是可选的本地服务，注入 API 可用状态，不把密钥放入浏览器。
- 测试以模拟响应校验 OpenAI 文字、参考图、失败状态、回图与应用，未进行付费端到端调用。设置 CHROME 环境变量后，service.cjs 同时启用浏览器模拟测试。

## 回归测试

运行阶段没有 npm 依赖。下面的浏览器和像素测试为开发者可选工具。使用已安装的 Playwright、Chromium 与 Python Pillow，或先在开发环境安装。

```sh
node tests/geometry.cjs
node build-offline.cjs
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/service.cjs
node tests/browser.cjs test-output
TEST_URL=https://pages.test/DiscPress/ node tests/browser.cjs test-output
python3 -m pip install Pillow
python3 tests/verify.py test-output/sample.zip test-output/custom.zip test-output/single.zip
```

环境变量 CHROME 可指向已有 Chrome 可执行文件。第二次浏览器测试将模拟站点的所有请求映射到仓库内文件，用来验证项目相对路径。测试输出只存到本地并由 gitignore 排除。

| 检查 | 1.1 验证结果 |
|---|---|
| 几何约束 | 972 组合法组合通过，非法尺寸、步长和图像阈值单独测试 |
| Chrome | 桌面 1440 × 900 和窄屏 390 × 844；验证上传、预览、构图、重置、参数、确认和下载。测试了伪造头部、透明图片、低精度和过大圆盘 |
| 默认示例 | 70 × 60 mm 底板、54 mm 圆盘、600 PPI。拼版 3213 × 1512 px |
| 自定义实例 | 70 × 60 mm 底板、50 mm 圆盘、300 PPI。拼版 1559 × 756 px |
| 文件一致性 | ZIP 完整性、SVG 毫米和孔位、PNG 像素和分辨率、PSD 图层名与对应区域 RGBA 像素对照通过 |

测试边界为浏览器生成和文件回读。未实测 Photoshop、工厂 RIP、激光设备、真机移动浏览器、材料厚度误差或实体装配。导出大文件时会占用较多浏览器内存，建议优先使用桌面端。模拟预览只用于排版和层次核对。
