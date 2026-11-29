# Changelog

## v1.2 — Crystal Frosted Glass Edition（星轨晶透毛玻璃版）

基于 `qq13113013831-web/antigravity-hakimi-theme` `v1.1` 构建的界面质感与兼容性优化版本：

### 新增与改进
- **内置浏览器地址栏（Omnibox）双层叠加修复**：
  - 从 `page-header` 与 `pane` 通用输入框样式中排除 `[data-testid="browser-url-input"]`、`.text-transparent` 与 `.bg-transparent`。
  - 为 `[data-testid="browser-omnibox-pill"]` 补充独立星轨深透胶囊外观与 `:focus-within` 高亮，保留底层原始 URL 输入透明层与上层格式化展示层（`[data-testid="browser-url-display"]`）清晰分离。
  - 在 `isCenterTopHeader` 中排除 `[data-testid="builtin-browser-pane"]` 工具栏，避免误标为 `page-header`。
- **五层晶透毛玻璃与性能护栏**（整合原本地 `v6.6.2` – `v6.7.3` 迭代）：
  - 统一聊天区 AI 回复卡（L2）、右侧边栏（24px）、页顶栏（12px）与悬浮浮层/Tooltip（26px）磨砂质感，提升弱光与灰字对比度（`#e2dcfb` / `#f7f5ff`）。
  - 加入零嵌套毛玻璃守卫、视口 6 卡片并发上限、拖动卸霜（`data-resizing`）与软件光栅回退（`data-glass-fallback`）。
  - 修复紧凑 `aria-modal` 概览浮层、点击空白透明遮罩、子层 `popover-inner` 生硬黑底、纯 DOM Hover Tooltip 与子智能体分屏侧栏样式。
  - 增加右上角清晰度调节（右键 / `Shift+左键`）与 `Ctrl+Alt+Shift+H` 诊断信息导出。
- **工程与上游对齐**：
  - 对齐上游 `hakimi_theme_patch.py` / `install.bat` / `uninstall.bat` 与 `assets/` 结构，支持从官方原版 `app.asar` 直接安装与多路径自动探测，不再依赖本地硬编码路径或预装旧皮肤。
