# ✦ Antigravity Hakimi Star-Orbit v1.2（星轨晶透毛玻璃优化版）

基于开源项目 [qq13113013831-web/antigravity-hakimi-theme](https://github.com/qq13113013831-web/antigravity-hakimi-theme)（`v1.1`，MIT License）深度调优的 **星轨晶透毛玻璃（Crystal Frosted Glass）** 独立分支版本。

在完整保留原版 **HiDPI 双引擎动态星空、铜版画天球星图、立绘与星盘光环、对话文件右键菜单** 以及与 **表情包缩小补丁（`HAKIMI_MEME_STICKER_CSS`）无损共存** 的基础上，重点重构了聊天气泡、侧边栏、自定义页与各类浮层的毛玻璃分层与可读性细节。

---

## ✨ v1.2 新增与优化亮点

- **五层星轨靛蓝晶透毛玻璃（5-Layer Star-Indigo Crystal Frosted Glass）**：
  - AI 回复卡（`ai-prose`）、输入栏（`composer`）与悬浮切换按钮采用温和通透的 `rgba(24, 21, 58, 0.46)` + 18px 模糊高光镶边，并内置视口可见 AI 卡片上限（最多 6 张同时开霜）与三条回退腿（拖动窗口自动卸霜、无 `backdrop-filter` / 软件光栅降级）。
  - 严格实行 **零嵌套毛玻璃守卫（Zero-Nested-Glass）**：代码块、行内代码、表格与子面板内层不二次叠加模糊，行内代码零文字阴影不糊边。
- **右侧边栏 & 子智能体分屏透底联动**：
  - 右侧边栏面板（`[data-hk-surface="pane"]`）升级为 `24px` 深色星轨磨砂，并支持 `iframe / webview` 内嵌页面通过 `postMessage`（`hakimi-theme-state` / `hakimi-theme-query`）实时同步主题状态。
  - 修复分屏/子智能体（Subagent）侧栏顶栏与主对话顶栏统一样式（`page-header` 12px 轻磨砂）。
- **右侧边栏内置浏览器地址栏修复（Omnibox Fix）**：
  - 精准豁免内置浏览器地址栏（`[data-testid="browser-omnibox-pill"]` / `input[data-testid="browser-url-input"]`），防止通用输入框覆写把底层透明原始 URL 重新显色，彻底解决与上层展示 URL 重叠糊成一片的问题。
- **悬浮菜单 / Radix 对话框 / Tooltip 0ms 直出与内层透明化**：
  - 同步微任务快速通道，悬浮菜单、二级子菜单、紧凑型 `aria-modal` 概览浮层与纯 DOM Hover Tooltip 首帧即完成分类（`26px` 磨砂），并自动剥离点击空白关闭遮罩与 `popover-inner` 的生硬黑底。
- **实时清晰度调节 & 诊断热键**：
  - 右上角按钮：左键切换 `✦ 星轨皮肤 / ✧ 原版`；**右键或 `Shift + 左键`** 循环切换背景清晰度 `--hk-bg-clarity`（`0.75` 通透 / `1.00` 均衡 / `1.25` 高可读）；`Ctrl + Alt + Shift + H` 复制当前布局与表面分类诊断 JSON。
- **开箱即用 & 原版直装兼容**：
  - 复用上游 `assets/` 素材目录与多路径自动探测（常见安装目录、Windows 注册表、环境变量 `ANTIGRAVITY_ASAR`、拖拽 `Antigravity.exe` 或 `app.asar`），**支持直接安装到原版未打补丁的 Antigravity**（Windows / macOS）。

---

## 📦 包含文件

- `hakimi_theme_patch.py`：零第三方依赖（仅 Python 3.10+ 标准库）安装 / 卸载 / 校验脚本，支持 `install`、`uninstall`、`status`、`dry-run` 与 `stage`。
- `hakimi_skin.css` / `hakimi_skin.js`：v1.2 星轨晶透毛玻璃样式与运行时 DOM 表面分类器。
- `assets/`：背景与立绘/装饰贴图素材（与上游 `v1.1` 一致，支持放置自定义 `<key>.png` 配合 `Pillow` 自动替换）。
- `install.bat` / `uninstall.bat`：Windows 一键安装与 100% 逐字节卸载脚本（支持直接拖放 `Antigravity.exe` 或 `resources\app.asar`）。
- `preview.html`：离线回归预览与自测页面（支持 `?custom_view=1`、`?browser_view=1` 等测试视图）。

---

## 🚀 安装与使用（Windows）

> **前提**：电脑已安装 Python 3.10+（无需 `pip install` 任何第三方包）。

1. **完全退出 Antigravity**（注意右键系统托盘图标彻底退出）。
2. 双击运行根目录的 **`install.bat`**（若自动探测未命中自定义安装路径，直接把 `Antigravity.exe` 或 `resources\app.asar` 拖到 `install.bat` 上松手即可）。
3. 重新启动 Antigravity 生效。

### 命令行用法（Windows / macOS）

```bash
python hakimi_theme_patch.py install [可选: Antigravity目录或app.asar路径]
python hakimi_theme_patch.py dry-run [可选路径]   # 仅内存模拟安装/卸载与 SHA-256 校验，不改原文件
python hakimi_theme_patch.py status [可选路径]    # 查看当前皮肤与表情包补丁状态
python hakimi_theme_patch.py uninstall [可选路径] # 100% 无损卸载并还原字节
```

### 🧹 无损卸载

- 完全退出 Antigravity 后双击 **`uninstall.bat`**（或执行 `python hakimi_theme_patch.py uninstall`），即可完整移除皮肤标记并恢复原版 `app.asar`（安装时亦会自动备份为 `app.asar.hakimi-bak`）。

---

## 🙏 致谢与开源协议

- 原作项目：[qq13113013831-web/antigravity-hakimi-theme](https://github.com/qq13113013831-web/antigravity-hakimi-theme)（视觉构图设计：小克；动态渲染与套件工程：哈基米）。
- 本项目基于 [MIT License](LICENSE) 开源。
