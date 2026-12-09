# 数据看板 App 方案（Capacitor 原生壳 + PWA）

> App 工程目录：`E:\qgTest_ClaudeCode\mysql-aoMen6HeCai-product-app`
> Web 工程目录：`E:\qgTest_ClaudeCode\mysql-aoMen6HeCai-product`
> 当前服务地址：`http://47.109.81.202:3000`

## 1. 目录划分

```text
mysql-aoMen6HeCai-product/              Web / Next.js（保持原样）
├─ app/                                 页面与接口
├─ public/                              Web 静态资源
│  ├─ icons/                            PWA 图标
│  ├─ sw.js                             PWA Service Worker
│  └─ offline.html                      PWA 离线页
├─ app/manifest.ts                      PWA 清单
└─ components/                          PWA 安装入口、Service Worker 注册

mysql-aoMen6HeCai-product-app/          App 工程（原生壳）
├─ android/                             Android 原生工程
├─ assets/                              原生图标源图
├─ capacitor-www/                       未配置服务器时的占位页
├─ capacitor.config.js                  服务器地址 / 包名 / 原生配置
├─ package.json                         Capacitor 依赖与命令
└─ APP_PACKAGING_GUIDE.md               本文档
```

说明：

- PWA 文件必须留在 Web 工程里，因为它们是浏览器/Next.js 的静态资源；不能搬到 App 工程。
- App 工程只放 Capacitor、Android/iOS 原生工程和打包配置，和网页代码分开维护。
- 两边独立执行 `npm install`，互不依赖。

## 2. 总体架构

```text
手机 App（Capacitor WebView）
        │ 加载 http://47.109.81.202:3000
        ▼
http://47.109.81.202:3000  ──►  Next.js :3000  ──►  MySQL
        ▲
        │ 同一地址也供手机浏览器使用
手机浏览器
```

关键点：

- App 不打包页面 HTML，直接加载已部署的 Next.js 站点，接口、登录 Cookie、权限全部复用。
- 页面更新不需要重新发 APK；服务器更新后重新打开 App 即可。
- 只有改图标、包名、原生插件时才需要重新打安装包。
- 当前是 HTTP，Android 已开启明文流量；iOS 需要额外配置 ATS（见第 5 节）。
- HTTP 公网 IP **不是安全上下文**，PWA 的 Service Worker / 安装提示不会生效；当前阶段建议优先用 Capacitor APK。
- 后续换成 HTTPS 域名后，PWA 和原生 App 可以同时使用。

## 3. PWA（Web 工程）

| 能力 | 文件 |
|---|---|
| Web App Manifest、名称/图标/快捷方式 | `app/manifest.ts` |
| iOS 添加到主屏幕、状态栏、主题色 | `app/layout.tsx` |
| PWA 图标 | `public/icons/*`、`public/favicon.ico` |
| Service Worker（只缓存静态资源） | `public/sw.js` |
| 离线页面 | `public/offline.html` |
| 生产环境注册 Service Worker | `components/PWARegister.tsx` |
| Android/桌面安装入口、iOS 添加步骤 | `components/InstallAppButton.tsx` |
| 手机安全区适配 | `app/dash.css` |

安全策略：

- `/api/` 请求不缓存，避免不同账号读到其他人的数据；
- 登录后的 HTML 不缓存；
- 只缓存 `/_next/static/`、`/icons/`、字体图片等静态资源；
- Service Worker 只在 `NODE_ENV=production` 注册。

### 当前 HTTP 环境说明

`http://47.109.81.202:3000` 属于非安全上下文：

- Chrome 不会触发 `beforeinstallprompt`；
- Service Worker 无法注册；
- PWA 安装图标不会出现。

PWA 代码保留，等以后配置 HTTPS 域名后自动生效。若只是内部使用，直接安装 Capacitor APK 即可。

### PWA 验证（有 HTTPS 时）

```powershell
cd E:\qgTest_ClaudeCode\mysql-aoMen6HeCai-product
npm run build
npm start
```

Chrome DevTools → Application → Manifest / Service Workers；手机 Safari 使用「分享 → 添加到主屏幕」。

> 修改 `public/sw.js` 的缓存策略后，把 `CACHE = 'dashboard-static-v1'` 的版本号加一。

## 4. Android 打包

App 工程已生成并配置：

- 包名：`com.aomen6hecai.dashboard`
- App 名称：`数据看板`
- 默认服务器：`http://47.109.81.202:3000`
- `cleartext: true`，Android Manifest 已开启明文流量
- 已生成自适应图标、启动图

### 4.1 环境要求

- Android Studio（最新稳定版）
- Android SDK Platform 37、Build-Tools
- JDK 21（Capacitor 9 / Gradle 要求）
- 手机开启开发者模式 / USB 调试

### 4.2 安装依赖并同步

```powershell
cd E:\qgTest_ClaudeCode\mysql-aoMen6HeCai-product-app
npm install
npm run sync:android
npm run open:android
```

如果服务器地址变了（比如以后换成 HTTPS 域名）：

```powershell
$env:CAP_SERVER_URL="https://你的域名"
npm run sync:android
```

地址在 `capacitor.config.js` 中读取；不设置时默认使用 `http://47.109.81.202:3000`。

### 4.3 构建 APK

Android Studio 中等待 Gradle Sync，连接手机后 Run ▶。

或命令行：

```powershell
cd E:\qgTest_ClaudeCode\mysql-aoMen6HeCai-product-app\android
.\gradlew assembleDebug
```

产物：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

正式分发前配置签名：

```powershell
keytool -genkeypair -v -keystore dashboard-release.jks -alias dashboard -keyalg RSA -keysize 2048 -validity 10000
```

然后在 Android Studio → Build → Generate Signed Bundle / APK 中构建 release 包。

## 5. iOS 打包

iOS 原生工程需要在 macOS 上生成和编译：

```bash
cd /path/to/mysql-aoMen6HeCai-product-app
npm install
npm run add:ios
npm run assets:ios
npm run sync:ios
npm run open:ios
```

由于当前服务器是 HTTP，iOS 还需要在 `ios/App/App/Info.plist` 加 ATS 例外：

```xml
<key>NSAppTransportSecurity</key>
<dict>
  <key>NSAllowsArbitraryLoads</key>
  <true/>
</dict>
```

换成 HTTPS 后应删掉该配置。Xcode 中设置 Team / Bundle Identifier 后可安装到真机，内部分发可用 TestFlight。

## 6. 服务器与网络

当前直接访问：

```text
http://47.109.81.202:3000
```

确保：

- 手机网络能访问该 IP 和 3000 端口；
- 云服务器安全组 / 防火墙放行 3000；
- MySQL 只允许本机或内网访问，不要暴露公网；
- 若后续加 Nginx，建议升级为 HTTPS：

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    ssl_certificate     /path/fullchain.pem;
    ssl_certificate_key /path/privkey.pem;

    client_max_body_size 50m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

## 7. 后续可选增强

1. **导出文件下载**：加 `@capacitor/filesystem` + `@capacitor/share`，解决 WebView 对 `<a download>` 支持不稳定；
2. **消息推送**：`@capacitor/push-notifications` + FCM/APNs；
3. **生物识别登录**：Capacitor Preferences + 指纹/面容；
4. **离线只读摘要**：只缓存首页非敏感统计；
5. **底部导航**：首页 / 开奖 / 关注 / 我的；
6. **上架应用商店**：远程 WebView 可能审核不通过，必要时改 React Native 原生页面。

## 8. 常见问题

**Q：为什么 PWA 安装按钮在 HTTP 地址上不出现？**
A：Service Worker 和安装能力要求 HTTPS（或 localhost）。当前请使用 Capacitor APK；后续配置 HTTPS 域名后 PWA 自动可用。

**Q：App 打开是占位页？**
A：检查 App 工程是否执行过 `npm run sync:android`，以及手机能否直接打开 `http://47.109.81.202:3000`。

**Q：登录后又跳回登录页？**
A：确认 App 加载的地址和登录接口同源；HTTP 下 Cookie 不带 Secure，通常可用。若以后换 HTTPS，反代要传 `X-Forwarded-Proto https`。

**Q：更新页面后 App 还是旧内容？**
A：正常情况下重新打开即可；若以后启用 PWA Service Worker，升级 `public/sw.js` 的 `CACHE` 版本号并重新部署。

**Q：能上架应用商店吗？**
A：当前是远程 WebView 壳，商店审核可能认为功能不足或违规动态加载。内部使用建议直接分发 APK / TestFlight。
