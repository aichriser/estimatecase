# EstimateCase

面向软件投标团队的招投标需求分析与成本估算工具，基于 ShipAny Template Two 开发。

产品版本从 `V0.1` 开始，每次交付将次版本号加 1。版本标签和 `package.json` 同步。各版功能见 [版本记录](./CHANGELOG.md)，发布约定见 [版本规则](./AGENTS.md#每次交付的版本号)。

运行 `pnpm dev` 后打开 `http://localhost:3000`（英文）或 `http://localhost:3000/zh`（中文）。V0.2 首页支持同时上传招标文件和投标方标准功能表，也可使用高校电子签章样例预览四类比对结果。

- **招标文件**使用文字版 PDF 或 UTF-8 TXT，单份最大 4 MB，最多 30 页、40,000 个提取字符及 150 条需求。
- **功能表**从 Excel 另存为 CSV UTF-8，首行须包含 `功能名称,功能描述`（或 `name,description`）。可加 `功能编号`（或 `id`）。每份最多 256 KB、300 条完整记录。
- 结果包含招标文件名、PDF 页码与提取行号或 TXT 行号，以及功能表文件名、CSV 记录行号和描述原文。同一 CSV 字段内的换行属于同一记录，表头为第 1 行。
- 系统按需求措辞和功能表文本做规则初判，请复核含隐含要求、同义表达和特殊适用条件的条款。扫描件需先 OCR。无可引用的功能表条目时会明确标注。自有工时估算、投标方通知和月度汇总属于后续功能。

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

GitHub Actions 在推送和 PR 时执行 [Automated tests](./.github/workflows/test.yml)。要在 GitHub 上阻止检查失败的 PR 合并，可在仓库分支规则中将 `Test, typecheck, build and smoke test` 设为必需状态检查。

## Buy Templates

check [ShipAny Templates](https://shipany.ai/templates) to buy Business Templates.

## Feedback

submit your feedbacks on [Github Issues](https://github.com/shipanyai/shipany-template-two/issues)

## LICENSE

!!! Please do not publicly release ShipAny's Code. Illegal use will be prosecuted

[ShipAny LICENSE](./LICENSE)
