# 高校电子签章标书估算

此案例使用模拟数据。第一版从标书中提取文字，按功能目录匹配需求，再以可比项目的历史工时计算已匹配功能的人工成本区间。招标监测留待后续。

## 产品功能表

| 功能编号 | 产品功能           | 本样例的工作范围                                  |
| -------- | ------------------ | ------------------------------------------------- |
| SIGN-01  | 电子签章与批量盖章 | 既有电子签章组件接入，支持校内 PDF 单件与批量盖章 |
| SIGN-02  | 签章验签           | 验证签章及签后文档完整性，显示结果                |
| SIGN-03  | 校内统一身份认证   | 接入校方已有身份系统并验证单点登录                |
| SIGN-04  | 签章审计与日志导出 | 记录签章操作并提供审计日志导出                    |

## 历史工时表

按项目和功能编号记录实际投入的总人时。下表是模拟历史，覆盖相同范围的开发、联调和测试。实际维护时每个项目与功能编号只保留一条汇总记录。

| 功能编号 | 模拟高校 A | 模拟高校 B | 模拟高校 C | 样本区间（人时） |
| -------- | ---------: | ---------: | ---------: | ---------------: |
| SIGN-01  |         24 |         32 |         40 |            24–40 |
| SIGN-02  |         12 |         16 |         20 |            12–20 |
| SIGN-03  |         16 |         24 |         32 |            16–32 |
| SIGN-04  |          8 |         12 |         16 |             8–16 |
| 合计     |         60 |         84 |        108 |           60–108 |

程序从 [example.json](./example.json) 读取两张表，以功能编号关联。百炼返回功能编号与原文证据，程序核对原文、按功能去重，对至少两个历史样本取最小和最大工时，分别求和再乘以小时成本。这是历史样本范围。重复条款只计一次，范围扩张和独立工作量需人工核价。

## 1. 安装并运行

安装 Python 3.12。在仓库根目录打开 PowerShell，依次执行以下命令。

```powershell
python -m venv .venv-estimator
$EstimatorPython = (Resolve-Path .\.venv-estimator\Scripts\python.exe).Path
Set-Location .\prototypes\bid_estimator
& $EstimatorPython -m pip install -r requirements.txt
& $EstimatorPython -m unittest discover -s tests -v
& $EstimatorPython -m streamlit run app.py --server.address localhost
```

打开 [本地 Streamlit 页面](http://localhost:8501)。下载或直接上传 [sample_bid.txt](./sample_bid.txt)，保持“本地演示”和默认 **350 元/小时**，点击“匹配并估算”。预期得到 **60–108 人时、¥21,000–¥37,800**，以及一条待核价项“国产密码设备联调及专项验收”。该区间仅含已匹配功能的人工成本，其他采购、差旅、税费和利润需另行计算。

当前接受 UTF-8 TXT 和带文字层的 PDF。文件上限 5 MB，PDF 最多 30 页，提取文本最多 40,000 字符。扫描 PDF 可先做 OCR，再上传文字版。用例可随时通过上面的 unittest 命令重跑。[Streamlit 文档](https://docs.streamlit.io/get-started)

## 2. 启用百炼

在百炼控制台开通模型服务，创建 API Key，并从所属工作空间复制同地域的 OpenAI 兼容接口地址。确认工作空间已开通支持 JSON 输出的模型，默认模型名为 `qwen-plus`。在同一个 PowerShell 窗口按 Ctrl+C 停止服务，然后执行以下命令。[百炼 OpenAI 兼容接口](https://www.alibabacloud.com/help/zh/model-studio/qwen-api-via-openai-chat-completions)

```powershell
$env:DASHSCOPE_API_KEY = Read-Host '输入百炼 API Key' -MaskInput
$env:DASHSCOPE_BASE_URL = Read-Host '输入官方 Base URL，以 /compatible-mode/v1 结尾'
$env:DASHSCOPE_MODEL = 'qwen-plus'
& $EstimatorPython -m streamlit run app.py --server.address localhost
```

选择“阿里云百炼”，勾选发送文字的确认项，再上传脱敏样例并点击估算。页面会发送提取的标书文字与功能目录，工时表和小时成本用于本地计算。对照“标书原文”和匹配结果复核遗漏及错配。百炼可能给出与关键词演示不同的匹配结果。若调用失败，检查 Key、工作空间地域、接口地址、模型权限及额度。
