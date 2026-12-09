// 原生壳加载已部署的 Next.js 站点，页面/接口/登录态完全复用 Web 版本。
// 默认使用当前 HTTP 服务；后续换成 HTTPS 域名时，可通过 CAP_SERVER_URL 覆盖：
//   PowerShell: $env:CAP_SERVER_URL="https://dashboard.example.com"; npm run sync
const RAW_URL = (process.env.CAP_SERVER_URL || 'http://47.109.81.202:3000').trim();
const APP_URL = RAW_URL.replace(/\/+$/, '');
const appHost = new URL(APP_URL).host;
const secure = APP_URL.startsWith('https://');

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: 'com.aomen6hecai.dashboard',
  appName: '数据看板',
  webDir: 'capacitor-www',
  backgroundColor: '#f4f6f9',
  server: {
    url: APP_URL,
    cleartext: !secure, // 当前部署为 HTTP，Android 需要允许明文流量；换 HTTPS 后自动关闭
    androidScheme: 'https',
    allowNavigation: [appHost, new URL(APP_URL).hostname],
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'automatic',
  },
};

module.exports = config;
