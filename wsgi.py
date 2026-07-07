# 部署入口：把 app/ 加入 sys.path，使 gunicorn 能稳定导入 app:app
# 用法（见 Procfile）：gunicorn wsgi:app --bind 0.0.0.0:$PORT
import os
import sys

APP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "app")
if APP_DIR not in sys.path:
    sys.path.insert(0, APP_DIR)

from app import app as application  # noqa: E402

# gunicorn 通过 wsgi:app 找到实例
app = application
