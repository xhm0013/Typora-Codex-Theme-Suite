# Typora Codex Theme Suite

浅色与深色 Typora 主题，配套 Windows Markdown 粘贴工具。适合将含有 LaTeX 公式、表格和 Mermaid 流程图的回答保存为本地笔记。

Two Typora themes and a local Windows clipboard converter for math, tables and Mermaid. Independent community project, unaffiliated with OpenAI or Typora.

**[下载 Windows 版](https://github.com/xhm0013/Typora-Codex-Theme-Suite/releases/latest) · [使用说明](codex-tools/使用说明.md) · [公式示例](codex-tools/示例/Math.md) · [流程图示例](codex-tools/示例/Flowchart.md)**

## Windows x64 安装与升级

下载并解压 [Windows 完整包](https://github.com/xhm0013/Typora-Codex-Theme-Suite/releases/download/v1.1.0/Typora-Codex-Theme-Suite-Windows.zip)。GitHub 自动生成的 Source code 包不含编译好的 EXE。已测试 Windows 上的 Typora 1.8.10，其他版本请先核对目录及兼容性。

### 新电脑

1. 安装 Typora，启动一次后完全退出。将解压后的 `themes` 和 `codex-tools` 两个文件夹合并到 `%APPDATA%\Typora`，先备份同名文件。只用主题时只复制 `themes`。
2. 如需双击全屏，按下方说明单独安装查看器。仅复制主题或运行 `Install.ps1` 不会启用查看器。
3. 启动 Typora，选择 **Codex Light** 或 **Codex Dark**，在偏好设置中启用行内公式和图表。打开 `codex-tools\示例\Flowchart.md`，双击渲染后的图表检查全屏功能。
4. 双击 `%APPDATA%\Typora\codex-tools\CodexPaste.exe`，复制 Markdown，切到 Typora 正文按 **Ctrl + Alt + V**。普通粘贴仍用 Ctrl + V。要在登录时自启动，在文件资源管理器打开 `shell:startup`，添加已安装的 EXE 的快捷方式。

### 可选的 Mermaid 全屏查看器

完全退出 Typora。在解压目录打开 PowerShell 7，把命令中的示例路径换成**包含 Typora.exe 的文件夹**。安装目录需要写入权限，必要时以管理员身份运行此步骤。

```powershell
.\viewer\Viewer.ps1 -TyporaDir 'C:\Program Files\Typora'
```

该脚本备份并修改 `resources\window.html`，加载本地查看器。对该 Typora 安装下的所有主题生效。若系统不允许运行脚本，可先使用主题和快捷粘贴。查看器支持双击全屏、滚轮缩放、左键拖动、1:1 和 SVG 导出。双击画布恢复全图，Esc 退出。[安装与还原说明](viewer/Viewer.md)

### 从 v1.0.0 升级

退出 Typora 和托盘中的 Codex Paste，备份同名文件后合并新版的两个文件夹，再按需安装查看器。原有启动快捷方式仍指向同一路径时无需重复添加。不要删除个人文档或其他主题。

Typora 自身升级后若双击失效，先确认新版本兼容，再重新运行查看器安装命令。卸载查看器时退出 Typora，在同一命令末尾加 `-Remove`。不要用旧版入口覆盖升级后的文件。

**使用快捷键会将剪贴板替换为转换后的纯文本。** 工具不上传文本。文件转换只创建副本，建议先用非敏感示例核对。程序由仓库源码编译，未进行代码签名。

## 从源码安装

在解压后的项目根目录运行 PowerShell 7，需安装 64 位 .NET Framework 4.x 自带的 C# 编译器。若系统不允许运行脚本，可按上面的步骤手动安装。

```powershell
.\Install.ps1
```

- `.\Install.ps1 -ThemesOnly` 只复制主题。
- `.\Install.ps1 -AutoStart` 安装主题与快捷粘贴工具并为当前用户添加登录启动快捷方式。首次使用仍需手动运行程序。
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

Optional viewer: close Typora and run the viewer command above in PowerShell 7 using your actual Typora folder. It backs up and modifies resources/window.html. Append -Remove to uninstall. Double-click a rendered Mermaid flowchart to open it, scroll to zoom, drag to pan and press Esc to exit.
