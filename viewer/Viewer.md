## Mermaid 全屏查看器（推荐安装包含此组件）

双击正文中的 Mermaid 流程图预览，进入全屏。小图保留原始大小，大图先显示全图。单击预览会稍等约 0.4 秒再进入编辑。普通图片和 Markdown 源码模式不适用。

| 操作 | 效果 |
| --- | --- |
| 滚轮 | 以指针所在位置缩放 |
| 按住左键拖动 | 平移画布 |
| 1:1 | 以 SVG 原始尺寸查看 |
| ＋ / − | 以画布中心缩放 |
| 双击画布或点击「适应窗口」 | 回到全图 |
| 导出 SVG | 将整张图保存为矢量文件，独立于当前缩放和裁剪 |
| Esc 或关闭 | 返回文档 |

图表在本地读取，不上传。建议用支持 SVG foreignObject 的现代浏览器查看导出文件。外部图片、链接交互及脚本不随图导出。已在 Windows Typora 1.8.10 和 Codex Light 下实测流程图。查看器通过本地脚本加载，适用于该安装下的所有主题，独立于托盘工具。

### 安装或卸载

推荐安装已包含此组件，使用统一卸载脚本管理。以下命令用于单独安装。此组件会修改 Typora 安装目录。先退出 Typora，进入套件的 viewer 目录，将下面的路径替换为实际含 Typora.exe 的文件夹，在 PowerShell 7 中按需执行其中一条命令。

```powershell
# 安装或更新
.\Viewer.ps1 -TyporaDir 'C:\Program Files\Typora'

# 仅卸载查看器
.\Viewer.ps1 -TyporaDir 'C:\Program Files\Typora' -Remove
```

安装脚本在 resources 目录备份 window.html，添加对 codex-mermaid-viewer.js 的引用。卸载会删除该引用和脚本，保留备份。Typora 更新可能覆盖入口，版本变化后请先确认兼容性。不要将旧版本的 window.html 备份覆盖到新版本。仅安装 CSS 或退出 Codex Paste 均不会切换查看器状态。
