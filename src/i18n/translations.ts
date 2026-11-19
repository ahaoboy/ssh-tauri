// ── UI translation dictionaries (English is the reference dictionary) ────

export const en = {
  appTitle: "SSH Client",

  // ── Login form ───────────────────────────────────────────────
  savedConfigs: "Saved Configurations",
  newConfig: "+ New config",
  noSavedConfigs: "No saved configs",
  configName: "Config Name",
  configNamePlaceholder: "my-server",
  host: "Host",
  hostPlaceholder: "192.168.1.1",
  port: "Port",
  username: "Username",
  usernamePlaceholder: "root",
  authentication: "Authentication",
  authPassword: "Password",
  authPrivateKey: "Private Key",
  passwordLabel: "Password",
  privateKeyLabel: "Private Key",
  privateKeyPlaceholder: "-----BEGIN OPENSSH PRIVATE KEY-----\n…",
  identityFileHint: "Key file detected: {path}. Paste its contents below to use it.",
  commandLabel: "Command (optional)",
  commandPlaceholder: "e.g. htop",
  connect: "Connect",
  cancel: "Cancel",
  saveConfig: "Save configuration",
  deleteConfig: "Delete configuration",
  showPassword: "Show password",
  hidePassword: "Hide password",
  switchLanguage: "Switch language",
  pasteFromClipboard: "Paste",
  pasteHint: "Paste an ssh command to auto-fill the form",
  pasteSuccess: "Filled from clipboard",
  pasteKeyLoaded: "Filled from clipboard and loaded the key file",
  pasteNoMatch: "No SSH connection info found in the clipboard",
  pasteFailed: "Could not read the clipboard",
  mobileTimeoutHint:
    'Android 17+: allow the "Nearby devices" (local network) permission for SSH, then retry.',

  // ── Terminal ─────────────────────────────────────────────────
  copied: "Copied!",
  copyConnection: "{connection} — click to copy",
  toggleToolbar: "Toggle keyboard toolbar",
  toggleOrientation: "Toggle orientation",
  disconnect: "Disconnect",

  // ── Config dialog ────────────────────────────────────────────
  configDialogEmpty: "No saved configurations yet.",
  configDialogEmptyHint: "Fill in the connection form and click Save.",
  close: "Close",
  authKeyShort: "Key",
  confirmDeleteHint: "Click again to confirm deletion.",
} as const;

export type TranslationKey = keyof typeof en;

export const zh: Record<TranslationKey, string> = {
  appTitle: "SSH 客户端",

  savedConfigs: "已保存的配置",
  newConfig: "+ 新建配置",
  noSavedConfigs: "暂无已保存的配置",
  configName: "配置名称",
  configNamePlaceholder: "我的服务器",
  host: "主机",
  hostPlaceholder: "192.168.1.1",
  port: "端口",
  username: "用户名",
  usernamePlaceholder: "root",
  authentication: "认证方式",
  authPassword: "密码",
  authPrivateKey: "私钥",
  passwordLabel: "密码",
  privateKeyLabel: "私钥",
  privateKeyPlaceholder: "-----BEGIN OPENSSH PRIVATE KEY-----\n…",
  identityFileHint: "检测到密钥文件：{path}。请将密钥内容粘贴到下方。",
  commandLabel: "远程命令（可选）",
  commandPlaceholder: "例如 htop",
  connect: "连接",
  cancel: "取消",
  saveConfig: "保存配置",
  deleteConfig: "删除配置",
  showPassword: "显示密码",
  hidePassword: "隐藏密码",
  switchLanguage: "切换语言",
  pasteFromClipboard: "粘贴",
  pasteHint: "粘贴 ssh 命令，自动填充表单",
  pasteSuccess: "已从剪贴板填充",
  pasteKeyLoaded: "已从剪贴板填充，并读取了密钥文件",
  pasteNoMatch: "剪贴板中未找到 SSH 连接信息",
  pasteFailed: "无法读取剪贴板",
  mobileTimeoutHint: "Android 17+：请允许应用使用“附近设备”（本地网络）权限后重试。",

  copied: "已复制！",
  copyConnection: "{connection} — 点击复制",
  toggleToolbar: "切换键盘工具栏",
  toggleOrientation: "切换屏幕方向",
  disconnect: "断开连接",

  configDialogEmpty: "暂无已保存的配置。",
  configDialogEmptyHint: "填写连接信息后点击“保存”。",
  close: "关闭",
  authKeyShort: "密钥",
  confirmDeleteHint: "再次点击以确认删除。",
};

export const dictionaries = { en, zh } as const;
