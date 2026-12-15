# Typora Codex Theme Suite

**v1.4.0 — Advanced Mermaid Layout Engine**

浅色与深色 Typora 主题、Windows Markdown 快捷粘贴工具和本地 Mermaid 全屏查看器。适合保存包含公式、表格、代码和流程图的回答。独立社区项目，与 OpenAI 和 Typora 无隶属关系。

[下载 Windows 完整包](https://github.com/xhm0013/Typora-Codex-Theme-Suite/releases/latest/download/Typora-Codex-Theme-Suite-Windows.zip) · [发布说明与校验值](https://github.com/xhm0013/Typora-Codex-Theme-Suite/releases/latest) · [AI 安装指南](AGENTS.md) · [使用说明](codex-tools/使用说明.md) · [查看器](viewer/Viewer.md)

## v1.4.0 流程图布局

Codex Light 和 Dark 配合查看器，在本机对已有和新粘贴的 Mermaid 流程图自动排版。复杂纵向分支图会比较多种布局，优先减少交叉、重叠和折角。大型分组图先优化组间排序，再规划连线。所有计算均在本机完成。无需给 Markdown 增加配置。双击大图并选择「1:1」，拖动查看局部。详细范围和回退条件见 [流程图连线](viewer/Viewer.md#流程图连线)。

升级时请同时更新主题和查看器。开发者可用 Node.js 18+ 执行 `node tests/Routing.js`，安装和使用无需 Node.js。

## 让 Codex 安装

在目标 Windows 电脑上向有本机操作权限的 Codex 发送以下一句话。

> 请完整安装并配置 https://github.com/xhm0013/Typora-Codex-Theme-Suite ，使用默认推荐配置。请按仓库 AGENTS.md 执行并验证。

推荐配置包含两套主题，默认使用 Codex Light，启用行内公式和图表，静默启动 Codex Paste 并设置当前用户登录启动，安装支持双击全屏和 SVG 导出的 Mermaid 查看器。查看器会备份并修改 Typora 安装目录中的 `resources\window.html`，影响该安装下的所有主题。安装器不下载 Typora，不处理授权或登录。

## 自己安装 · Windows x64

1. 安装 Typora 并至少运行一次，保存文档并完全退出。升级前从托盘退出 Codex Paste。使用 PowerShell 7.2 或更高版本（`pwsh`）。已在 Windows 的 Typora 1.8.10、Codex Light 上实测公式、粘贴和流程图交互。其他版本的配置结构或入口可能不同。
2. 下载上方完整包并核对发布说明中的 SHA-256。解压至独立文件夹，保留安装包以便验证和卸载。Windows ZIP 包含未签名的 EXE，Source code 包需要本地 .NET Framework 4.x 的 64 位 C# 编译器。
3. 在解压目录打开 PowerShell 7，依次执行以下两条命令。请使用目标用户的 Windows 会话。查看器需要写入 Typora 安装目录，可能需要管理员权限。

```powershell
.\Install.ps1 -Recommended
.\Verify.ps1 -RequireRunning
```

4. 启动 Typora，打开 [Math.md](codex-tools/示例/Math.md) 与 [Flowchart.md](codex-tools/示例/Flowchart.md)。双击流程图预览，滚轮缩放、左键拖动、双击画布恢复全图、Esc 返回。点击「导出 SVG」可保存完整矢量图。

如果自动定位失败或存在多个安装位置，在命令末尾添加 `-TyporaDir 'D:\Apps\Typora'`，替换为实际包含 Typora.exe 的文件夹。此参数适用于推荐安装、验证和卸载。

### 可选安装方式

| 命令 | 行为 |
| --- | --- |
| `.\Install.ps1 -Recommended -SkipViewer` | 推荐配置但不改应用入口，适合没有程序目录写权限的新安装 |
| `.\Install.ps1` | 只部署主题及工具文件，手动选择主题并启动工具 |
| `.\Install.ps1 -AutoStart` | 部署主题及工具并设置登录启动，不更改偏好或安装查看器 |
| `.\Install.ps1 -ThemesOnly` | 只安装两套主题 |
| `.\Verify.ps1` | 核对安装记录、文件和所选组件，显示进程数；加 `-RequireRunning` 要求工具正在运行 |

若系统不允许执行脚本，可在退出应用并备份同名文件后，将完整包中的 `themes`、`codex-tools` 合并到 `%APPDATA%\Typora`。手动选择主题，启用公式和图表，运行 `codex-tools\CodexPaste.exe`。手动复制不生成安装记录，也不会安装查看器。请勿更改安全策略来运行脚本。

## 日常使用

在 Typora 正文按 **Ctrl + Alt + V** 进行兼容转换，普通粘贴仍为 Ctrl + V。`\(x_i\)` 转成 `$x_i$`，`\[a+b\]` 转成独立公式，反引号和标准代码围栏内的内容保留。结构恢复可在托盘菜单关闭。双击托盘图标批量转换 UTF-8 Markdown 文件，在原目录生成副本。

**快捷转换会把剪贴板替换为转换后的纯文本。** 内容在本机处理。缺失的结构及复杂嵌套仍需核对。

## 升级、验证与卸载

- 退出两个程序，解压新版到新目录，重复相同安装命令。自动识别首次安装、同版重装和旧版升级。v1.0/v1.1 手动安装没有版本记录，按已有主题和可识别的查看器版本判断。已有查看器的托管安装不允许不经卸载直接缩减组件。
- 安装记录保存在 `%APPDATA%\Typora\codex-suite.json`。`Verify.ps1` 以所选安装模式为基准。推荐模式下手动切换到 Dark 后，验证会报告主题偏好不同。脚本检查不能代替真实界面和重新登录测试。
- 操作前将可能改动的原文件备份到 `%APPDATA%\Typora\codex-backups`，其中的 `files.json` 记录对应关系。备份可能包含个人偏好，仅在本地保管。遇到可捕获的安装错误会尝试恢复原文件并报告结果。停电、进程被终止或恢复时权限不足可能需要人工处理。空目录和备份会保留。
- 退出 Typora 和 Codex Paste 后，在对应版本的解压目录运行 `.\Uninstall.ps1`。卸载按记录移除组件和启动项，保留修改过的主题与工具文件，恢复首次托管前的相关偏好并保留无关设置。若首次接管时已是 Codex 主题且无法知道更早选择，卸载时回退到 GitHub 主题。卸载不自动降级至旧套件。
- Typora 升级可能覆盖入口。确认兼容后重新安装，切勿将旧版 window.html 覆盖到新版。独立部署的查看器见[单独卸载说明](viewer/Viewer.md)。手动复制安装的文件按[使用说明](codex-tools/使用说明.md)单独管理。

## 开发验证

`.\tests\Smoke.ps1` 检查文件部署、公式转换及查看器安装还原。`.\tests\Installation.ps1` 使用隔离的配置目录、应用入口和启动快捷方式验证推荐安装、重复安装、升级、改动检测、故障回滚和卸载，不启动真实应用。`-Destination` 用于隔离测试，非默认目录下不会启动工具或写入系统启动文件夹。

## Quick start in English

Windows x64, PowerShell 7.2+. Start Typora once, save your work and quit Typora and Codex Paste. Extract the Windows release ZIP. Run `.\Install.ps1 -Recommended` then `.\Verify.ps1 -RequireRunning`. The recommended installation enables Codex Light, math, diagrams and startup, and modifies Typora's resources/window.html to load the local viewer. Use `-SkipViewer` to omit it on a fresh install. Ctrl+Alt+V replaces the clipboard with converted plain text. Double-click a Mermaid diagram to zoom and pan. Exit both apps before running `.\Uninstall.ps1`. This is an independent community project.
