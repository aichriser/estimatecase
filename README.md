# EstimateCase

面向软件投标团队的招投标需求分析与成本估算工具，基于 ShipAny Template Two 开发。

产品版本从 `V0.1` 开始，每次交付将次版本号加 1。版本标签和 `package.json` 同步。各版功能见 [版本记录](./CHANGELOG.md)，发布约定见 [版本规则](./AGENTS.md#每次交付的版本号)。

运行 `pnpm dev` 后打开 `http://localhost:3000`（英文）或 `http://localhost:3000/zh`（中文）。首页可上传招标文件、投标方标准功能表及可选的客户访谈纪要，也可运行银行授信反欺诈样例查看四类结果、访谈提醒和评审建议。

- **招标文件**支持 PDF（含扫描件）、Word DOCX 与 UTF-8 TXT，单份最大 4 MB，最多 40,000 个提取字符及 150 条需求，PDF 最多 30 页。DOCX 提取正文和表格单元格，按提取段落编号定位。PDF 优先使用文字层，对识别为扫描件的页面在服务器本地执行简体中文和英文 OCR，每份最多处理 4 个扫描页，超过时请拆分或只上传技术要求章节。报告保留原 PDF 页码并标记 OCR 来源，识别失败的页面需人工核对。低清晰度、复杂分栏、手写、印章遮挡及图表会影响效果，数字、单位和强制条款请对照原 PDF。旧版 Word 文件请另存为 DOCX。
- **功能表**可在首页下载空白模板，在 Excel 中编辑后另存为 CSV UTF-8。至少填写 `功能名称,功能描述`（或 `name,description`），每份最多 256 KB、300 条完整记录。功能编号如提供须唯一，别名以 `|` 分隔。功能描述中写清标准版本、支持范围及明确的限制。比对结果显示功能表文件名、CSV 记录号和描述原文。带换行的引用字段属于同一记录，表头为第 1 行。
- **客户访谈**可选上传一份有效 UTF-8 TXT，最多 64 KB。单独对照招标条款，并从纪要中提示可识别的标书冲突、缺少资料、接口待确认和工期风险。提示附访谈原文与行号，能定位到对应招标条款时附招标出处。工时和四类标书统计仍以招标需求为依据。
- **工时依据**可在同一功能行填写可复用的历史增量范围，包括交付与协调、开发、测试三类最少和最多小时，以及任务编号或估算依据。六个数值与依据应一并填写或一并留空。只汇总有唯一匹配功能和完整依据的差距，同一功能仅计一次，未估事项需单独核价。工时区间是评审参考，由团队复核复杂度和适用范围后再报价。
- **投标建议**先提示强制条款差距，再提示核对未决范围、补齐估算及明确验收条件。比对为规则初判，请结合双方原文复核。

## 百炼差异拆解

在服务器环境中设置 `DASHSCOPE_API_KEY`，按百炼工作空间配置 `DASHSCOPE_BASE_URL`（以 `/compatible-mode/v1` 结尾），可用 `DASHSCOPE_MODEL` 指定兼容模型，默认 `qwen-plus`。环境变量只供服务端读取。

在上传区勾选「使用百炼拆解差异并估算工时」后提交。招标部分只拆解「相似但有差距」与「不一致」的增量实施任务。访谈部分将冲突、资料、接口和工期问题拆成待确认事项，工时单列。任务列出来源条目、验收条件、估算假设和各角色人时。缺乏依据的任务标记为未估；历史参考独立展示。当前每次提交最多拆解 24 个去重后的差异，超出时可拆分资料重新提交。百炼超时或返回无效结果时，仍会返回原始比对与历史工时。

仅在获得材料外发许可后勾选。集成测试使用合成文件和模拟的百炼响应，不调用线上服务。

## Getting Started

read [ShipAny Document](https://shipany.ai/docs/quick-start) to start your AI SaaS project.

## 开发规范

每个新需求、缺陷修复或代码改动都从自动化测试开始。先写验收条件和用例，验证用例会因目标行为缺失而失败，再修改实现并重跑测试。纯重构先用测试确认现有行为，改动后复跑。提交前运行全套检查，记录结果和未验证范围。AI 与维护者遵循同一份项目指令，见 [AGENTS.md](./AGENTS.md)。

## 标书估算原型

第一版使用高校电子签章模拟案例验证上传标书、匹配功能和人工成本估算。运行步骤、两张数据样表和百炼配置见 [Streamlit 原型指南](./prototypes/bid_estimator/README.md)。GitHub Actions 的 `Python estimator tests` 会独立运行估算逻辑和 Streamlit 上传测试。

## 自动化测试

使用 Node.js 24 和 pnpm 10.24.0。先运行 `pnpm install --frozen-lockfile`。测试使用现有的 `tsx` 和 Node.js 原生测试运行器。

| 命令                    | 用途                                                        |
| ----------------------- | ----------------------------------------------------------- |
| `pnpm test:unit`        | 执行 `tests/unit` 中的单元用例，例如响应格式                |
| `pnpm test:integration` | 执行 `tests/integration` 中跨模块的用例，例如限流及重试响应 |
| `pnpm test`             | 运行单元及集成测试，适合开发时快速回归                      |
| `pnpm test:coverage`    | 汇报上述用例加载的源码覆盖率                                |
| `pnpm typecheck`        | 生成 Next.js 路由类型并检查 TypeScript                      |
| `pnpm test:e2e`         | 启动已构建的生产服务并运行 HTTP 冒烟测试                    |
| `pnpm test:ci`          | 依次运行单元和集成测试、类型检查、生产构建和 HTTP 冒烟测试  |

可用 `pnpm exec tsx --test tests/unit/response.test.ts` 运行单个文件。运行冒烟测试前先在无生产凭据的环境中执行 `pnpm build`。用例覆盖首页、登录重定向和公开配置 API。服务绑定本机，测试结束后自动退出，默认使用 4317 端口，可通过 `TEST_PORT` 覆盖。生产构建沿用应用的 Google Fonts 下载流程。

如果 Windows 在生成 standalone 产物时因符号链接权限报 `EPERM`，可在新的 PowerShell 会话中运行 `$env:VERCEL = '1'`，再运行 `pnpm test:ci`。这会使用项目现有的 Vercel 构建配置。GitHub Actions 使用 Linux 上的默认构建配置。

GitHub Actions 在推送和 PR 时执行 [Automated tests](./.github/workflows/test.yml)。要在 GitHub 上阻止检查失败的 PR 合并，可在仓库分支规则中将 `Test, typecheck, build and smoke test` 设为必需状态检查。标书上传回归使用合成文件和本地服务，覆盖格式错误后的重试、双方出处、阈值判断、工时去重和评审建议。修改首页上传或报告时，额外用浏览器运行样例和一次真实文件上传，确认下载、筛选和错误恢复。

OCR 回归使用合成的中英文扫描页，运行 `pnpm exec tsx --test tests/integration/bid-ocr.test.ts` 可检查纯扫描、文字扫描混排、带文字页眉和超出扫描页上限。生产冒烟测试通过上传接口调用随依赖打包的 OCR 模型，无需配置外部识别服务。

## Buy Templates

check [ShipAny Templates](https://shipany.ai/templates) to buy Business Templates.

## Feedback

submit your feedbacks on [Github Issues](https://github.com/shipanyai/shipany-template-two/issues)

## LICENSE

!!! Please do not publicly release ShipAny's Code. Illegal use will be prosecuted

[ShipAny LICENSE](./LICENSE)
