# 循证 · 科研问答反馈

[在线体验](https://zzzzzxl1006.github.io/research-feedback/)　·　[验证改进](https://zzzzzxl1006.github.io/research-feedback/team.html)　·　[我的反馈](https://zzzzzxl1006.github.io/research-feedback/confirm.html)

研究者核对已有 AI 回答，团队根据原文修正，最后由提出反馈的人确认问题是否解决。

| 页面 | 使用场景 |
| --- | --- |
| [错误标记](https://zzzzzxl1006.github.io/research-feedback/) | 上传 PDF、TXT 或 Markdown，录入现有问答，划选错误或标记引用 |
| [验证改进](https://zzzzzxl1006.github.io/research-feedback/team.html) | 查看证据、复核、记录改进措施、复测及同类问题抽检 |
| [我的反馈](https://zzzzzxl1006.github.io/research-feedback/confirm.html) | 查看修正前后差异，确认解决或提出仍有问题的原因 |

## 本地运行

在项目目录运行 `python -m http.server 8000 --bind 127.0.0.1`，用浏览器打开 http://127.0.0.1:8000/ 。GitHub Pages 可直接发布 main 分支根目录。

## 体验完整流程

1. 上传自己的材料添加问答，或打开公开参考题，选择「标记参考答案」。两类反馈分开统计。请依据实际疑点标记。
2. 提交后可在「我的反馈」查看。团队在「验证改进」核对证据，选择成立、不成立或留待专业复核。
3. 对成立的反馈记录具体改动和完整修正答案，核对后填写复测理由。复测通过才开放用户确认。
4. 在「我的反馈」确认解决或说明尚存问题。后者会回到「需再改进」，保留处理历史。

## 数据与限制

- 无服务器数据库，使用 IndexedDB，个人文件和反馈只留在本机浏览器。不同页面区分任务，不提供身份认证。请勿使用敏感资料。
- 跨设备时由用户导出单条反馈，团队导入、处理后导出，用户导入并确认，再将单条结果交回团队导入。文件含原始问答和处理记录，不带 PDF。请仅接收可信来源的文件。完整备份另含原件，应妥善保管。
- 本地 PDF.js 解析可选中文字的文献。数字和关键词用于定位证据，最终判断由人作出。无模型调用或虚构评测分数。
- 有效反馈率按已明确判定的反馈统计，修复率取当前轮复测通过数除以已复测数，用户确认解决率只统计已回应的反馈。需同时关注待确认量。单条反馈无法代表全平台准确率。

## 来源

5 篇论文的链接及 27 条参考问答来自 [QASPER](https://huggingface.co/datasets/allenai/qasper) v0.3 训练集，保留原始问题编号和人工答案，中文短标题为检索辅助。见 [Dasigi 等，2021](https://aclanthology.org/2021.naacl-main.365/)。公开版不包含 PDF 原件。文献解析使用 [PDF.js](https://github.com/mozilla/pdf.js)，许可见 vendor/LICENSE.txt。

