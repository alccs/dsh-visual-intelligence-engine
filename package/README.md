# dsh-Visual-Interactive-Engine 0.35.0

DeepSeek Harness 通用图文交互插件。把复杂概念变成看得见、能操作的解释。

## 主要功能

- **图文讲解**：图形、正文和相关对比图自然穿插，适用于任意主题。
- **图表与示意**：根据问题生成数据图、函数曲线、频谱、流程图、结构图及自由 SVG/Canvas/三维场景。
- **交互实验**：使用滑块、数值框和选项改变参数，让曲线、图形、读数及解释同步变化。
- **学习与练习**：支持阶段演示、选择题、数值练习、计分与交卷后批改，按需追加测验。
- **本地操作**：播放、单步、复位和已实现的交互无需每次重新调用模型；可带当前参数继续追问。

## 使用

在输入框旁选择 **自动、标准模式、学习模式、关闭**，或输入 `/vie auto`、`/vie standard`、`/vie study`、`/vie off`。自动按每回合意图选择标准或学习；标准适合日常聊天的自然图文穿插，仅在有帮助时出图；学习提供按思路的图文教学、合适的互动和练习。旧命令 `/vie on` 及已有聊天的 `on` 配置仍兼容标准模式。直接提出问题即可，例如「用图文解释 PWM，让我拖动占空比观察波形与平均电压」。

## 安装

使用 Harness 桌面版插件管理器安装本地或 GitHub Releases 下载的 TGZ；已发布到 npm 的版本，也可从 npm 来源安装 `dsh-visual-interactive-engine`。Web CLI 可执行：

```sh
dsh plugin --profile web add dsh-visual-interactive-engine
```

安装后完全退出并重启 Harness；宿主和 Node.js 要求以安装包及 Harness 说明为准。

## 说明

图形内容由模型提供，VIE 负责校验、隔离渲染和共享状态。完整交互以实际宿主支持为准；dsh-go 原生卡片为初始只读概览，完整交互可在「VIE 图解」或网页版进行。`mobileImagePreviews: false` 可关闭手机图片转换。

生成所需时间取决于模型和内容；默认继承 Harness 的推理与输出设置。图形能运行不等于专业结论一定正确，重要数据和计算仍需核对。

[效果展示与源码](https://github.com/alccs/dsh-visual-intelligence-engine#readme) · [安装说明](https://github.com/alccs/dsh-visual-intelligence-engine/blob/main/INSTALL.md) · [下载插件](https://github.com/alccs/dsh-visual-intelligence-engine/releases)
