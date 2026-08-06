#!/bin/bash
# 键语星球 · 纯前端版本地启动器（双击运行）
cd /Users/penn/AIwork/DAZIwangye
echo "键语星球 纯前端版启动中..."
echo "请在浏览器打开: http://localhost:5090/pure/index.html"
echo "（关闭此窗口即停止服务）"
sleep 1
open "http://localhost:5090/pure/index.html"
python3 -m http.server 5090
