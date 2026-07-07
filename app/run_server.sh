#!/bin/bash
# 键语星球 —— 带自动重启的服务守护脚本
# 用法: bash run_server.sh   (建议在本机终端长期运行；AI 也可代为拉起)
cd "$(dirname "$0")"
PY=/Users/PENN/.workbuddy/binaries/python/envs/default/bin/python
LOG=/tmp/keyuxingqiu_server.log
echo "[$(date)] watchdog started, log -> $LOG"
while true; do
  echo "[$(date)] starting server on :5000" >> "$LOG"
  "$PY" app.py >> "$LOG" 2>&1
  code=$?
  echo "[$(date)] server exited (code=$code), restart in 2s" >> "$LOG"
  sleep 2
done
