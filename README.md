# Typora Codex Theme Suite

浅色与深色 Typora 主题，配套 Windows Markdown 粘贴工具。适合将含有 LaTeX 公式、表格和 Mermaid 流程图的回答保存为本地笔记。

Two Typora themes and a local Windows clipboard converter for math, tables and Mermaid. Independent community project, unaffiliated with OpenAI or Typora.

**[下载 Windows 版](https://github.com/xhm0013/Typora-Codex-Theme-Suite/releases/latest) · [使用说明](codex-tools/使用说明.md) · [公式示例](codex-tools/示例/Math.md) · [流程图示例](codex-tools/示例/Flowchart.md)**

## 快速安装 · Windows x64

1. 从 Releases 下载 `Typora-Codex-Theme-Suite-Windows.zip` 并解压。仓库的 Source code 压缩包仅包含源码。
2. 退出正在运行的 Codex Paste。打开 `%APPDATA%\Typora`，备份同名文件后，把解压出的 `themes` 和 `codex-tools` 复制到此目录并合并。保留其他主题。只用主题可仅复制 `themes`。
3. 重启 Typora，在「主题」菜单选 **Codex Light** 或 **Codex Dark**。启用行内公式与图表。
4. 双击 `codex-tools\CodexPaste.exe`，复制 Markdown，切到 Typora 正文按 **Ctrl + Alt + V**。普通粘贴仍用 Ctrl + V。可选登录自启动，向 `shell:startup` 添加该程序的快捷方式。

**使用快捷键会将剪贴板替换为转换后的纯文本。** 工具不上传文本。文件转换只创建副本，建议先用非敏感示例核对。程序由仓库源码编译，未进行代码签名。

## 从源码安装

在解压后的项目根目录运行 PowerShell 7，需安装 64 位 .NET Framework 4.x 自带的 C# 编译器。若系统不允许运行脚本，可按上面的步骤手动安装。

```powershell
.\Install.ps1
```

- `.\Install.ps1 -ThemesOnly` 只复制主题。
- `.\Install.ps1 -AutoStart` 安装全部文件并为当前用户添加登录启动快捷方式。首次使用仍需手动运行程序。
- 同名文件的备份位于 `%APPDATA%\Typora\codex-backups`。不自动切换主题，也不清除已有启动项。
- `.\tests\Smoke.ps1` 在本项目的 `build` 目录编译、隔离安装并验证转换，不改变当前 Typora 设置。

## 示例与限制

| 输入 | 处理 |
| --- | --- |
| `\(x_i\)` | `$x_i$` |
| `\[a+b\]` | 多行 `$$` 公式块 |
| 行内代码、标准围栏、Mermaid | 保留源码 |
| 编号标题、制表符表格和字符图 | 尝试恢复，可在托盘菜单关闭 |

```mermaid
flowchart LR
    A[Copy Markdown] --> B[Convert math] --> C[Paste into Typora]
```

在 Typora 中可给流程图节点添加 `:::green`、`:::yellow`、`:::purple`、`:::red`。GitHub 预览使用自己的渲染样式。已在 Windows 上使用 Typora 1.8.10 验证浅色主题和快捷粘贴。复杂嵌套、缺失的 Markdown 结构和图表布局需要人工复核。

## Quick start in English

Download the Windows ZIP from Releases. Merge its `themes` and `codex-tools` directories into `%APPDATA%\Typora`. Restart Typora, select Codex Light or Dark, enable inline math and diagrams, and launch `CodexPaste.exe`. Press **Ctrl + Alt + V** inside the editor. This replaces the clipboard with plain Markdown. Double-click the tray icon to convert UTF-8 Markdown files into sibling copies. The tray menus are in Chinese. To uninstall, switch themes, exit the tray app, remove its optional startup shortcut and remove only the files installed by this suite.
