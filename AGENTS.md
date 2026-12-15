# Typora Codex Theme Suite · AI 安装入口

本文件适用于用户要求在 Windows 上安装或升级本项目时。仅审阅或开发仓库时不改动当前电脑的 Typora。

> 请完整安装并配置 https://github.com/xhm0013/Typora-Codex-Theme-Suite ，使用默认推荐配置。

## 默认推荐配置

Windows x64 当前用户，安装 Codex Light 和 Dark，启用 Light、行内公式及图表。安装 Codex Paste 并静默启动，设置登录启动。安装本地 Mermaid 查看器，该组件会备份并更新所选 Typora 的 resources/window.html，对使用该安装目录的用户及主题生效。保留原主题、个人文件和无关偏好。遵守用户明确的组件选择。

## 操作步骤

1. 使用官方仓库 xhm0013/Typora-Codex-Theme-Suite 的 [Latest Release](https://github.com/xhm0013/Typora-Codex-Theme-Suite/releases/latest)，下载名为 `Typora-Codex-Theme-Suite-Windows.zip` 的资产，核对 GitHub 资产 digest 或发布说明的 SHA-256，解压至独立目录。核对同版本 README、脚本及本文件。不要把整个包复制到用户配置目录，也不需要推送或上传任何本机数据。
2. 确认 Windows x64、PowerShell 7.2+、Typora 已安装，且目标用户至少已启动一次 Typora。若尚未初始化，打开一次并在用户保存工作后正常退出。不要丢弃未保存内容或强杀进程。升级时从托盘退出 Codex Paste。不要改动系统脚本执行策略。遇到权限限制，说明具体文件和所需权限，使用当前用户对应的安装环境。
3. 在解压后的根目录用 PowerShell 7 执行 `.\Install.ps1 -Recommended`。脚本自动定位 Typora，若发现多份请核实用户使用的目录并加 `-TyporaDir '实际目录'`。用户明确不需要查看器时可加 `-SkipViewer`。不要在推荐模式后再次运行独立 Viewer.ps1 或重复添加启动项。默认无参数安装只部署主题和工具。
4. 执行 `.\Verify.ps1 -RequireRunning`，多版本时使用相同的 `-TyporaDir`。检查版本、文件哈希、偏好、启动项、进程和查看器结果。若脚本报告回滚，先核实备份和原因，解决后再重试。不能将部分安装报告成完整安装。
5. 有桌面权限时，打开安装目录 codex-tools 下的示例 Math.md 和 Flowchart.md。查看选中主题及行内和独立公式，双击 Mermaid，验证滚轮、拖动、1:1、恢复全图、Esc 和导出 SVG。在空白测试文档中复制含 `\(x_i\)` 与 `\[x^2\]` 的测试文本，按 Ctrl+Alt+V 检查。快捷键会替换剪贴板。使用非敏感样例，不改用户笔记。
6. 报告版本、实际路径、组件状态、备份路径、验证结果与未完成项。区分启动快捷方式存在、进程已运行、重新登录验证及界面验证。不要自行重启电脑。

## 升级和移除

用同一推荐命令升级。统一卸载仅适用于有 codex-suite.json 记录的安装，退出两个程序后运行 `.\Uninstall.ps1`。手动部署历史版本、权限和备份边界见 README。不要从其他版本复制原始 window.html。
