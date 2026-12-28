# 个人工作大屏 · NocoBase Workstation

在一页查看 **工作总览、项目推进、资料管理、成果复盘**。点选一个项目，四个区域一起筛选。勾选任务时，项目进度和工作统计会同时更新。

[下载单文件交互预览](https://github.com/GaryLV168/AI-Workspace/raw/refs/heads/main/NocoBase-Workstation/index.html) · [查看大图](docs/dashboard.png) · [首次安装](#首次安装) · [日常使用与备份](使用说明.md)

![个人工作大屏的四个区域，使用示例项目和示例文件](docs/dashboard.png)

## 先看完整大屏

GitHub 的文件浏览页展示源码。上方是实际界面的截图。要操作大屏，请下载本目录的 [index.html](index.html)，用浏览器打开。若 GitHub 显示代码，点击右上角 **Download raw file**，保存后双击。单文件包含样式、图表、脚本和示例数据，离线即可使用。

- 点击「产品迭代优化」，查看对应任务、里程碑、项目文件和成果。再点一次取消筛选。
- 选择「资料管理」里的「按标签」或「按文件夹」，再试试侧栏的日历和笔记。
- 横屏宽度达到 1130 像素时四区并排。手机或窄窗口顶部有四个分区入口，可以直接跳转。
- **预览模式**使用示例数据。重置或刷新后改动会清空。要保存自己的数据，请安装正式版。

## 首次安装

正式版适用于 Windows x64。需要已安装 Node.js 和 npm，以及带命令行工具的 PostgreSQL 18。首次安装需要联网。脚本会安装独立的 Node.js 22.24.0、Yarn 1.22.22 和 NocoBase 2.2.66。

1. 通过 GitHub 的 **Code → Download ZIP** 下载仓库并解压，或执行下面的命令只检出工作台目录。
2. 确认 PostgreSQL 18 的 `bin` 目录在系统 PATH 中，或设置环境变量 `WORKSTATION_PG_BIN`。安装器也会检查默认安装路径。
3. 在解压后的 **NocoBase-Workstation** 目录双击 **首次安装.cmd**。安装器需要本机端口 13080、13081 和 15432 空闲。请勿在已有工作台的数据目录中执行首次安装。
4. 完成后打开 [工作大屏](http://127.0.0.1:13080/)，用 `owner` 和本机生成的 `private/首次登录.txt` 中的密码登录。以后双击 **启动工作台.cmd** 即可。

```powershell
git clone --depth 1 --filter=blob:none --sparse https://github.com/GaryLV168/AI-Workspace.git
Set-Location AI-Workspace
git sparse-checkout set NocoBase-Workstation
Set-Location NocoBase-Workstation
.\首次安装.cmd
```

已安装的电脑可直接打开 [本机工作台](http://127.0.0.1:13080/) 或 [NocoBase 中文后台](http://127.0.0.1:13081/admin/)。后台与工作台使用同一账号，内嵌页可能需要独立登录。正式库初始化为空，登录页提供单独的示例模式。

## 项目内容

| 目录或文件 | 用途 |
| --- | --- |
| `index.html` | 下载后直接打开的独立四区预览 |
| `public/` | 正式版与离线版共用的界面、图表、编辑表单和交互逻辑 |
| `bootstrap/`、`install.ps1` | 生成正式版应用、锁定依赖版本和安装步骤 |
| `init-local.cjs`、`pg-bin.cjs` | 定位 PostgreSQL 程序，初始化独立数据库和随机凭据 |
| `runtime.cjs`、`portal.cjs` | 启动 NocoBase 并为本机工作台提供 API 和附件访问 |
| `schema.cjs` | 创建项目、任务、资料、成果、笔记五张表，以及中文菜单和内嵌总览 |
| `start.ps1`、`stop.ps1`、`backup.cjs` | 启动、停止、数据库及附件备份 |

应用只监听本机。仓库不包含任何用户的密码、数据库、附件、日志或备份。第三方运行时和依赖在安装时按锁文件获取。已有数据请按[使用说明](使用说明.md)单独备份。

## 更新和验证预览

修改 `public/` 后在本目录运行 `node build-preview.cjs`，再运行 `node build-preview.cjs --check` 核对单文件和源码是否一致。可选浏览器测试需要 Playwright 及 Chromium，可用 `CHROME_PATH` 指定本机 Chrome。

```powershell
node tests/preview.cjs
node tests/preview.cjs --capture
```

第二条命令还会用示例数据刷新本页截图。
