# Force Paste Assistant / 强制粘贴助手

一个 Chrome / Edge Manifest V3 扩展：在输入框右键菜单中加入“强制粘贴”，读取剪贴板文本后用模拟输入的方式写入当前输入框，用来处理只拦截普通 `paste` 事件的网站。
网页强制粘贴，浏览器强制粘贴，模拟真实输入。

> 这个工具适合部分网站上使用。浏览器不允许扩展伪造 `isTrusted === true` 的真实键盘事件，所以强风控页面不保证可用。经测试，超星学习通可用。

## 功能

- 右键菜单：在可编辑区域右键显示“强制粘贴”。
- 弹窗执行：点击扩展图标后可立即对当前输入框执行强制粘贴。
- 快捷键：默认 `Alt+Shift+V`，可在浏览器扩展快捷键页面修改。
- 多种输入策略：
  - 逐字模拟：默认模式，更接近手动输入。
  - 智能快速：先尝试浏览器原生插入命令，失败后再逐字模拟。
  - 直接写入：最快，但部分前端框架可能无法完全感知。
- 支持 `input`、`textarea`、`contenteditable`。
- 可配置每字延迟、每次写入字符数、最大字符数、是否清空原内容、是否显示页面提示。
- 内置测试页，用于验证阻止普通粘贴的网站场景。

## 安装

### 从源码加载

```bash
git clone https://github.com/cwyuu/force-paste-assistant.git
```

然后：

1. 打开 `chrome://extensions/` 或 `edge://extensions/`。
2. 开启“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择克隆下来的 `force-paste-assistant` 目录。

如果要在本地 `file://` 测试页使用，需要在扩展详情页开启“允许访问文件网址”。

## 使用

1. 复制需要输入的文本。
2. 点击网页里的输入框、文本域或富文本编辑区域。
3. 右键选择“强制粘贴”。

也可以先点击输入框，再通过扩展弹窗中的“立即强制粘贴”执行。

## 设置

扩展图标里可以快速切换模式。完整设置在扩展的“选项”页：

- `输入模式`：选择逐字模拟、智能快速或直接写入。
- `每字延迟`：逐字输入时的间隔，默认 12ms。
- `每次写入字符数`：设为 1 最像手动输入，调大可以加速长文本。
- `最大粘贴字符数`：避免误粘贴超大内容。
- `发送键盘事件`：逐字模拟时发送 `keydown` / `keypress` / `keyup`。
- `粘贴前清空当前输入框`：适合每次都要覆盖原内容的场景。
- `显示页面提示`：在页面右下角显示执行结果。

## 测试

仓库内置了一个阻止普通粘贴的测试页：

```bash
python3 -m http.server 8765
```

然后打开：

```text
http://127.0.0.1:8765/test/blocked-paste.html
```

该页面会阻止普通 `paste` 事件。安装扩展后，在测试输入框中右键选择“强制粘贴”即可验证效果。

## 项目结构

```text
.
├── manifest.json
├── popup.html
├── options.html
├── src
│   ├── background.js
│   ├── content.js
│   ├── defaults.js
│   ├── force-paste.js
│   ├── options.js
│   └── popup.js
├── styles
│   └── ui.css
└── test
    └── blocked-paste.html
```

## 开发检查

本项目没有构建步骤。修改 JS 后可以用 Node 做基础语法检查：

```bash
node --check src/background.js
node --check src/content.js
node --check src/defaults.js
node --check src/force-paste.js
node --check src/options.js
node --check src/popup.js
```

也可以用 Chrome 直接加载扩展目录进行人工测试。

## 隐私

- 扩展需要 `clipboardRead` 权限读取剪贴板文本。
- 剪贴板内容只会写入当前页面，不会上传到任何服务器。
- 本项目没有远程请求、统计代码或第三方 SDK。

## 已知限制

- 浏览器不允许扩展制造 `isTrusted === true` 的真实键盘事件。
- 不能注入 `chrome://`、浏览器商店、部分受保护页面。
- 跨域 iframe 是否可用取决于浏览器扩展权限和页面限制。
- 如果网站专门检测可信键盘事件、输入节奏或风控行为，无法保证绕过。

## License

[MIT](LICENSE)
