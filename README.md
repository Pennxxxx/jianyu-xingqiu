# 键语星球 · 小学生电脑打字练习（网页版）

基于 PRD V2.0（Python 版）开发的 BS 架构小学生打字练习软件。
后端 Flask + SQLite，前端 HTML5/CSS3/原生 JS，Apple iOS 风格 UI，纯网页免安装。

## 功能概览
- 启动引导、年级匹配、五步指法教学（完成后发放「指法小能手」徽章 +100 星币）
- 星球首页：5 大主题星球（森林/海洋/太空/糖果/魔法），30 个关卡，线性解锁，星级评价
- 核心冒险闯关：逐字符正向校验、错误温和提示不扣分、连击、WPM/准确率/星级/薄弱键位统计
- 虚拟键盘十指指法分区高亮（F/J 凸起定位）
- 趣味游戏中心：字母雨、打字跑酷、打地鼠、本地双人对战（3 局 2 胜）
- 激励体系：星币、20 级成长、16+ 成就徽章
- 学习报告：7 天趋势图、键位错误热力图、针对性建议
- 家长中心：两位数加法算术验证准入、每日时长限制、护眼提醒、纯净模式、周报、进度重置
- 防沉迷：连续练习 15 分钟自动护眼休息 1 分钟；每日时长到达上限锁定练习
- 设置：显示（字号/指法提示/极简动画/明暗主题）、音效（音量分项错误：按键/提示/背景）
- 全局快捷键：Esc 返回、空格暂停/继续、回车确认、Tab 重玩、F11 全屏

## 本地运行

### 方式一：一键启动（macOS / Linux）
```bash
cd app
bash ../start.sh
# 然后浏览器打开 http://localhost:5000
```

### 方式二：手动运行
```bash
cd app
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python app.py
# 浏览器打开 http://localhost:5000
```

### Windows 一键启动
双击 `start.bat`（会自动创建虚拟环境并安装依赖）。

## 技术说明
- 所有核心计算（WPM、准确率、连击、星级、薄弱键位）由后端统一处理，防刷校验
- 进度、星币、成就、设置、家长配置持久化于 SQLite（`app/keyuxingqiu.db`）
- 刷新页面自动保留当前账号与进度（Flask 会话 Cookie）
- 打字判定严格遵循 PRD：L1/L2 全小写、空格自动匹配；L3+ 区分大小写与标点；L5 盲打

## 目录结构
```
app/
  app.py                后端服务 + 全部 API + SQLite
  data/content.py       按难度等级生成的打字文本（确定性）
  templates/index.html  前端页面骨架与全局浮层
  static/css/style.css  Apple 风格样式系统
  static/js/            audio / keyboard / engine / games / app
```

> 纯绿色网页：无广告、无弹窗、无第三方跳转，仅存储练习必要数据。

## 部署到公网（GitHub + Render，免费）

> GitHub 本身只能托管**静态网页**，跑不了 Flask 后端。标准做法：代码推到 GitHub，再连免费 Python 主机 **Render** 从仓库拉取并运行，得到一个公网网址（如 `jianyu.onrender.com`）。

1. 把代码推到 GitHub（本仓库已配好 `.gitignore`，**不会**上传本地数据库 `app/keyuxingqiu.db`、工作记忆、截图等）：
   ```bash
   git remote add origin https://github.com/你的账号/键语星球.git
   git branch -M main
   git push -u origin main
   ```
2. 打开 https://render.com → 注册/登录（可用 GitHub 授权）→ **New > Web Service** → 关联你的 GitHub 仓库。
3. 关键配置（Render 通常会自动识别 `runtime.txt` / `Procfile`，核对一下）：
   - **Runtime**：Python 3.11
   - **Build Command**：`pip install -r requirements.txt`
   - **Start Command**：`gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 1 --threads 4`（即仓库里的 `Procfile`，Render 自动读取）
   - **环境变量（可选）**：`SECRET_KEY` 设一个随机字符串（不填则用默认值，仅影响会话签名）
4. 点击 **Create Web Service**，约 1–2 分钟部署完成，获得 `https://xxxx.onrender.com`。

**注意事项**
- 部署后数据库是**全新空库**（孩子在本地练的记录不会同步上去）；首次访问自行建号即可。
- Render 免费版的磁盘是**临时**的：每次重新部署或长时间无人访问后被休眠再唤醒，练习数据可能被重置。若需数据长期保存，可在 Render 里挂一个 **Disk**（付费）或改用 Railway/Fly.io 等支持持久卷的主机。
- `wsgi.py` 负责把 `app/` 加入 Python 路径，使 gunicorn 能稳定导入；本地仍可直接 `python app.py` 运行，两者互不冲突。
