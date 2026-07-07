#!/bin/bash
# 键语星球 · 一键启动（macOS / Linux）
set -e
cd "$(dirname "$0")/app"
if [ ! -d .venv ]; then
  echo "创建虚拟环境..."
  python3 -m venv .venv
fi
source .venv/bin/activate
echo "安装依赖..."
pip install -q -r requirements.txt
echo "启动服务（http://localhost:5000）..."
python app.py
