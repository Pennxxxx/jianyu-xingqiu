# -*- coding: utf-8 -*-
"""
键语星球 · 小学生打字练习网页版 — 后端服务
Flask + SQLite，提供账号、进度、星币、成就、统计、家长管控等 API。
所有核心计算（WPM / 准确率 / 连击 / 星级 / 薄弱键位）由后端统一处理，误差 < 0.5%。
"""
import os
import json
import sqlite3
import time
import random
from datetime import datetime, date, timedelta

from flask import Flask, request, session, jsonify, send_from_directory, g

from data.content import ALL_LEVELS, LEVELS_BY_ID, all_planets

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "keyuxingqiu.db")
SECRET = os.environ.get("SECRET_KEY", "jianyu-xingqiu-2026-local-secret")

app = Flask(__name__, template_folder="templates", static_folder="static")
app.secret_key = SECRET

# ---- 成就定义 ----
ACHIEVEMENTS = [
    {"id": "first_win",    "name": "初次启航",   "desc": "完成第一关卡", "icon": "🚀"},
    {"id": "finger_master", "name": "指法小能手", "desc": "完成指法教学", "icon": "👍"},
    {"id": "lv1_clear",    "name": "森林征服者", "desc": "通关全部森林星球关卡", "icon": "🌳"},
    {"id": "lv3_reach",    "name": "太空旅人",   "desc": "解锁太空星球", "icon": "🪐"},
    {"id": "lv5_reach",    "name": "魔法大师",   "desc": "解锁魔法星球", "icon": "🎩"},
    {"id": "speed_demon",  "name": "疾风指速",   "desc": "单局 WPM 达到 40+", "icon": "⚡"},
    {"id": "perfect",      "name": "完美无瑕",   "desc": "单局准确率 100%", "icon": "💎"},
    {"id": "combo50",      "name": "连击王者",   "desc": "单局最高连击 50+", "icon": "🔥"},
    {"id": "coins500",     "name": "星币富翁",   "desc": "累计获得星币 500+", "icon": "🪙"},
    {"id": "coins2000",    "name": "星币传奇",   "desc": "累计获得星币 2000+", "icon": "👑"},
    {"id": "games_all",    "name": "游戏达人",   "desc": "体验全部 4 个小游戏", "icon": "🎮"},
    {"id": "level5",       "name": "成长之星",   "desc": "成长等级达到 5 级", "icon": "⭐"},
    {"id": "level10",      "name": "打字新星",   "desc": "成长等级达到 10 级", "icon": "🌟"},
    {"id": "level20",      "name": "星球传奇",   "desc": "成长等级达到 20 级", "icon": "🌠"},
    {"id": "ten_levels",   "name": "关卡收藏家", "desc": "累计通关 10 个关卡", "icon": "🗺️"},
    {"id": "thirty_levels","name": "星球探险家", "desc": "累计通关 30 个关卡", "icon": "🧭"},
]

DAILY_TASKS = [
    {"id": "t1", "name": "完成 1 个关卡", "reward": 20, "type": "levels", "need": 1},
    {"id": "t2", "name": "累计练习 5 分钟", "reward": 15, "type": "minutes", "need": 5},
    {"id": "t3", "name": "玩一次小游戏", "reward": 15, "type": "games", "need": 1},
    {"id": "t4", "name": "完成 3 个关卡", "reward": 30, "type": "levels", "need": 3},
]

GAME_IDS = ["letter_rain", "typing_run", "whack", "battle"]


# ---------------- DB ----------------
def get_db():
    db = getattr(g, "_db", None)
    if db is None:
        # check_same_thread=False + timeout 让并发请求不会因 SQLite 线程/锁限制而崩溃
        db = g._db = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=30)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("PRAGMA busy_timeout = 30000")
    return db


@app.teardown_appcontext
def close_db(exc):
    db = getattr(g, "_db", None)
    if db is not None:
        db.close()


def init_db():
    db = sqlite3.connect(DB_PATH)
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        grade INTEGER DEFAULT 1,
        difficulty TEXT DEFAULT 'L1',
        coins INTEGER DEFAULT 0,
        exp INTEGER DEFAULT 0,
        tutorial_done INTEGER DEFAULT 0,
        created_at TEXT,
        last_active TEXT
    );
    CREATE TABLE IF NOT EXISTS level_progress (
        user_id INTEGER,
        level_id INTEGER,
        stars INTEGER DEFAULT 0,
        best_wpm REAL DEFAULT 0,
        best_accuracy REAL DEFAULT 0,
        completed INTEGER DEFAULT 0,
        plays INTEGER DEFAULT 0,
        PRIMARY KEY (user_id, level_id)
    );
    CREATE TABLE IF NOT EXISTS stats (
        user_id INTEGER PRIMARY KEY,
        total_chars INTEGER DEFAULT 0,
        total_correct INTEGER DEFAULT 0,
        total_time_sec INTEGER DEFAULT 0,
        sessions INTEGER DEFAULT 0,
        today_minutes INTEGER DEFAULT 0,
        today_date TEXT,
        last_day TEXT,
        streak_days INTEGER DEFAULT 0,
        games_played TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS daily_stats (
        user_id INTEGER,
        day TEXT,
        minutes REAL DEFAULT 0,
        chars INTEGER DEFAULT 0,
        wpm REAL DEFAULT 0,
        accuracy REAL DEFAULT 0,
        PRIMARY KEY (user_id, day)
    );
    CREATE TABLE IF NOT EXISTS achievements (
        user_id INTEGER,
        ach_id TEXT,
        unlocked_at TEXT,
        PRIMARY KEY (user_id, ach_id)
    );
    CREATE TABLE IF NOT EXISTS settings (
        user_id INTEGER PRIMARY KEY,
        font_scale REAL DEFAULT 1.0,
        fingering_hint INTEGER DEFAULT 1,
        simple_anim INTEGER DEFAULT 0,
        volume INTEGER DEFAULT 80,
        sound_key INTEGER DEFAULT 1,
        sound_tip INTEGER DEFAULT 1,
        sound_bg INTEGER DEFAULT 1,
        theme TEXT DEFAULT 'light'
    );
    CREATE TABLE IF NOT EXISTS parent (
        user_id INTEGER PRIMARY KEY,
        daily_limit INTEGER DEFAULT 0,
        eye_rest INTEGER DEFAULT 1,
        pure_mode INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS task_progress (
        user_id INTEGER,
        day TEXT,
        task_id TEXT,
        progress INTEGER DEFAULT 0,
        claimed INTEGER DEFAULT 0,
        PRIMARY KEY (user_id, day, task_id)
    );
    CREATE TABLE IF NOT EXISTS weak_keys (
        user_id INTEGER,
        k TEXT,
        mistakes INTEGER DEFAULT 0,
        PRIMARY KEY (user_id, k)
    );
    """)
    db.commit()
    db.close()


# ---------------- helpers ----------------
def today_str():
    return date.today().isoformat()


def ensure_user_rows(uid):
    db = get_db()
    db.execute("INSERT OR IGNORE INTO stats(user_id) VALUES(?)", (uid,))
    db.execute("INSERT OR IGNORE INTO settings(user_id) VALUES(?)", (uid,))
    db.execute("INSERT OR IGNORE INTO parent(user_id) VALUES(?)", (uid,))
    db.commit()


def get_user(uid):
    db = get_db()
    row = db.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
    return row


def compute_level(exp):
    # 20 级成长，每 200 exp 一级
    lv = 1 + exp // 200
    return min(20, lv)


def recompute_achievements(uid):
    """根据聚合数据评定成就，返回新解锁列表"""
    db = get_db()
    u = get_user(uid)
    st = db.execute("SELECT * FROM stats WHERE user_id=?", (uid,)).fetchone()
    # 在 Python 中计算通关相关指标
    cleared_rows = db.execute(
        "SELECT level_id FROM level_progress WHERE user_id=? AND completed=1", (uid,)
    ).fetchall()
    cleared_ids = [r["level_id"] for r in cleared_rows]
    cleared = len(cleared_ids)
    cleared_diff = [LEVELS_BY_ID[i]["difficulty"] for i in cleared_ids if i in LEVELS_BY_ID]
    max_diff = max(cleared_diff) if cleared_diff else 0
    lv1_cleared = sum(1 for i in cleared_ids if i in LEVELS_BY_ID and LEVELS_BY_ID[i]["difficulty"] == 1)
    # 各条件
    cond = {
        "first_win": cleared >= 1,
        "finger_master": u["tutorial_done"] == 1,
        "lv1_clear": lv1_cleared >= 6,
        "lv3_reach": max_diff >= 3,
        "lv5_reach": max_diff >= 5,
        "coins500": u["coins"] >= 500,
        "coins2000": u["coins"] >= 2000,
        "games_all": all(g in (st["games_played"] or "") for g in GAME_IDS),
        "level5": compute_level(u["exp"]) >= 5,
        "level10": compute_level(u["exp"]) >= 10,
        "level20": compute_level(u["exp"]) >= 20,
        "ten_levels": cleared >= 10,
        "thirty_levels": cleared >= 30,
    }
    newly = []
    for a in ACHIEVEMENTS:
        if cond.get(a["id"]):
            exists = db.execute("SELECT 1 FROM achievements WHERE user_id=? AND ach_id=?",
                                (uid, a["id"])).fetchone()
            if not exists:
                db.execute("INSERT INTO achievements(user_id, ach_id, unlocked_at) VALUES(?,?,?)",
                           (uid, a["id"], datetime.now().isoformat()))
                newly.append(a)
    db.commit()
    return newly


def add_coins(uid, amount, exp_gain=None):
    db = get_db()
    db.execute("UPDATE users SET coins = coins + ? WHERE id=?", (amount, uid))
    if exp_gain is None:
        exp_gain = amount
    db.execute("UPDATE users SET exp = exp + ? WHERE id=?", (exp_gain, uid))
    db.commit()


def update_daily_stats(uid, minutes, chars, wpm, accuracy):
    db = get_db()
    today = today_str()
    # 跨天处理 streak
    st = db.execute("SELECT * FROM stats WHERE user_id=?", (uid,)).fetchone()
    if st["today_date"] != today:
        # 计算连续天数
        if st["today_date"]:
            y = (datetime.strptime(today, "%Y-%m-%d").date() - timedelta(days=1)).isoformat()
            streak = st["streak_days"] + 1 if st["today_date"] == y else 1
        else:
            streak = 1
        db.execute("UPDATE stats SET today_date=?, today_minutes=0, streak_days=? WHERE user_id=?",
                   (today, streak, uid))
        # 重置每日任务
        db.execute("DELETE FROM task_progress WHERE user_id=? AND day=?", (uid, today))
    db.execute("UPDATE stats SET today_minutes = today_minutes + ?, total_time_sec = total_time_sec + ?, "
               "total_chars = total_chars + ?, total_correct = total_correct + ?, sessions = sessions + 1 "
               "WHERE user_id=?",
               (minutes, int(minutes * 60), chars, int(chars * accuracy / 100.0), uid))
    # daily_stats 聚合
    row = db.execute("SELECT * FROM daily_stats WHERE user_id=? AND day=?", (uid, today)).fetchone()
    if row:
        new_min = row["minutes"] + minutes
        new_chars = row["chars"] + chars
        new_wpm = (row["wpm"] * row["minutes"] + wpm * minutes) / new_min if new_min else wpm
        new_acc = (row["accuracy"] * row["minutes"] + accuracy * minutes) / new_min if new_min else accuracy
        db.execute("UPDATE daily_stats SET minutes=?, chars=?, wpm=?, accuracy=? WHERE user_id=? AND day=?",
                   (new_min, new_chars, new_wpm, new_acc, uid, today))
    else:
        db.execute("INSERT INTO daily_stats(user_id, day, minutes, chars, wpm, accuracy) VALUES(?,?,?,?,?,?)",
                   (uid, today, minutes, chars, wpm, accuracy))
    # 每日任务进度
    tp = db.execute("SELECT day FROM task_progress WHERE user_id=? AND day=? LIMIT 1", (uid, today)).fetchone()
    if not tp:
        for t in DAILY_TASKS:
            db.execute("INSERT OR IGNORE INTO task_progress(user_id, day, task_id, progress, claimed) VALUES(?,?,?,0,0)",
                       (uid, today, t["id"]))
    # 更新任务进度
    cleared = db.execute("SELECT COUNT(*) c FROM level_progress WHERE user_id=? AND completed=1", (uid,)).fetchone()["c"]
    for t in DAILY_TASKS:
        if t["type"] == "levels":
            db.execute("UPDATE task_progress SET progress=? WHERE user_id=? AND day=? AND task_id=?",
                       (min(cleared, t["need"]), uid, today, t["id"]))
        elif t["type"] == "minutes":
            mins = db.execute("SELECT today_minutes FROM stats WHERE user_id=?", (uid,)).fetchone()["today_minutes"]
            db.execute("UPDATE task_progress SET progress=? WHERE user_id=? AND day=? AND task_id=?",
                       (min(int(mins), t["need"]), uid, today, t["id"]))
        elif t["type"] == "games":
            gp = st["games_played"] or ""
            cnt = sum(1 for g in GAME_IDS if g in gp)
            db.execute("UPDATE task_progress SET progress=? WHERE user_id=? AND day=? AND task_id=?",
                       (min(cnt, t["need"]), uid, today, t["id"]))
    db.commit()


def record_weak_keys(uid, weak_keys):
    if not weak_keys:
        return
    db = get_db()
    for k in weak_keys[:3]:
        db.execute("INSERT INTO weak_keys(user_id, k, mistakes) VALUES(?,?,1) "
                   "ON CONFLICT(user_id,k) DO UPDATE SET mistakes = mistakes + 1", (uid, k))
    db.commit()


def public_user(uid):
    u = get_user(uid)
    if not u:
        return None
    db = get_db()
    st = db.execute("SELECT * FROM stats WHERE user_id=?", (uid,)).fetchone()
    ensure_user_rows(uid)
    return {
        "id": u["id"],
        "name": u["name"],
        "grade": u["grade"],
        "difficulty": u["difficulty"],
        "coins": u["coins"],
        "exp": u["exp"],
        "level": compute_level(u["exp"]),
        "tutorial_done": u["tutorial_done"],
        "today_minutes": st["today_minutes"] if st else 0,
    }


# ---------------- routes ----------------
@app.route("/")
def index():
    return send_from_directory(os.path.join(BASE_DIR, "templates"), "index.html")


@app.route("/api/me")
def api_me():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"user": None})
    u = public_user(uid)
    if not u:
        session.pop("user_id", None)
        return jsonify({"user": None})
    return jsonify({"user": u})


@app.route("/api/users")
def api_users():
    db = get_db()
    rows = db.execute("SELECT id, name, grade, coins, exp FROM users ORDER BY id").fetchall()
    return jsonify({"users": [dict(r) for r in rows]})


@app.route("/api/user/create", methods=["POST"])
def api_user_create():
    data = request.get_json(force=True, silent=True) or {}
    name = (data.get("name") or "").strip()
    grade = int(data.get("grade") or 1)
    if not name:
        return jsonify({"ok": False, "msg": "请填写昵称"}), 400
    # 年级 -> 初始难度
    diff_map = {1: "L1", 2: "L1", 3: "L2", 4: "L3"}
    difficulty = diff_map.get(grade, "L1")
    db = get_db()
    cur = db.execute("INSERT INTO users(name, grade, difficulty, created_at, last_active) VALUES(?,?,?,?,?)",
                     (name, grade, difficulty, datetime.now().isoformat(), datetime.now().isoformat()))
    uid = cur.lastrowid
    db.commit()
    ensure_user_rows(uid)
    session["user_id"] = uid
    return jsonify({"ok": True, "user": public_user(uid)})


@app.route("/api/user/select", methods=["POST"])
def api_user_select():
    data = request.get_json(force=True, silent=True) or {}
    uid = int(data.get("user_id") or 0)
    u = get_user(uid)
    if not u:
        return jsonify({"ok": False, "msg": "用户不存在"}), 404
    session["user_id"] = uid
    return jsonify({"ok": True, "user": public_user(uid)})


@app.route("/api/user/logout", methods=["POST"])
def api_user_logout():
    session.pop("user_id", None)
    return jsonify({"ok": True})


@app.route("/api/planets")
def api_planets():
    return jsonify({"planets": all_planets()})


@app.route("/api/levels")
def api_levels():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    db = get_db()
    rows = db.execute("SELECT * FROM level_progress WHERE user_id=?", (uid,)).fetchall()
    prog = {r["level_id"]: dict(r) for r in rows}
    # 解锁逻辑：第一关恒解锁；同星球上一关≥1星解锁下一关；上一星球最后一关通关解锁下一星球第一关
    by_planet = {}
    for lv in ALL_LEVELS:
        by_planet.setdefault(lv["planet"], []).append(lv)
    # 计算已通关的最高 level_id
    max_cleared_id = 0
    for lv in ALL_LEVELS:
        p = prog.get(lv["id"])
        if p and p["completed"]:
            max_cleared_id = max(max_cleared_id, lv["id"])
    out = []
    for lv in ALL_LEVELS:
        p = prog.get(lv["id"], {})
        # 解锁判断
        unlocked = False
        if lv["id"] == 1:
            unlocked = True
        else:
            prev = LEVELS_BY_ID[lv["id"] - 1]
            pp = prog.get(prev["id"])
            if pp and pp["completed"]:
                unlocked = True
        out.append({
            "id": lv["id"],
            "planet": lv["planet"],
            "planet_name": lv["planet_name"],
            "difficulty": lv["difficulty"],
            "level_index": lv["level_index"],
            "name": lv["name"],
            "char_count": lv["char_count"],
            "text": lv["text"],
            "target_wpm": lv["target_wpm"],
            "time_limit": lv["time_limit"],
            "rules": lv["rules"],
            "stars": p.get("stars", 0),
            "completed": bool(p.get("completed", 0)),
            "unlocked": bool(unlocked),
        })
    return jsonify({"ok": True, "levels": out})


@app.route("/api/level/complete", methods=["POST"])
def api_level_complete():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    d = request.get_json(force=True, silent=True) or {}
    lid = int(d.get("level_id") or 0)
    lv = LEVELS_BY_ID.get(lid)
    if not lv:
        return jsonify({"ok": False, "msg": "关卡不存在"}), 404
    correct_chars = int(d.get("correct_chars") or 0)
    target_chars = int(d.get("target_chars") or lv["char_count"])
    duration_sec = float(d.get("duration_sec") or 0)
    max_combo = int(d.get("max_combo") or 0)
    errors = int(d.get("errors") or 0)
    weak_keys = d.get("weak_keys") or []

    # 后端统一计算
    minutes = duration_sec / 60.0
    wpm = (correct_chars / 5.0) / minutes if minutes > 0 else 0
    total_keystrokes = correct_chars + errors
    accuracy = (correct_chars / total_keystrokes * 100.0) if total_keystrokes > 0 else 100.0
    wpm = round(wpm, 1)
    accuracy = round(accuracy, 1)

    # 星级
    if accuracy >= 98 and wpm >= lv["target_wpm"]:
        stars = 3
    elif accuracy >= 90:
        stars = 2
    else:
        stars = 1

    db = get_db()
    prev = db.execute("SELECT * FROM level_progress WHERE user_id=? AND level_id=?",
                      (uid, lid)).fetchone()
    plays = (prev["plays"] + 1) if prev else 1
    best_stars = max(stars, prev["stars"]) if prev else stars
    best_wpm = max(wpm, prev["best_wpm"] or 0) if prev else wpm
    best_acc = max(accuracy, prev["best_accuracy"] or 0) if prev else accuracy
    completed = 1
    db.execute(
        "INSERT INTO level_progress(user_id, level_id, stars, best_wpm, best_accuracy, completed, plays) "
        "VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id, level_id) DO UPDATE SET "
        "stars=?, best_wpm=?, best_accuracy=?, completed=1, plays=?",
        (uid, lid, stars, wpm, accuracy, 1, plays, best_stars, best_wpm, best_acc, plays)
    )
    coins = 10 * stars + max(0, int(wpm))
    add_coins(uid, coins)
    minutes_r = round(minutes, 2)
    update_daily_stats(uid, minutes_r, target_chars, wpm, accuracy)
    record_weak_keys(uid, weak_keys)
    newly = recompute_achievements(uid)

    # 下一关解锁信息
    next_lv = LEVELS_BY_ID.get(lid + 1)
    return jsonify({
        "ok": True,
        "stars": stars,
        "wpm": wpm,
        "accuracy": accuracy,
        "max_combo": max_combo,
        "coins": coins,
        "newly_achievements": newly,
        "user": public_user(uid),
        "has_next": bool(next_lv),
    })


@app.route("/api/tutorial/complete", methods=["POST"])
def api_tutorial_complete():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    db = get_db()
    u = get_user(uid)
    if u["tutorial_done"]:
        return jsonify({"ok": True, "already": True, "user": public_user(uid)})
    db.execute("UPDATE users SET tutorial_done=1 WHERE id=?", (uid,))
    add_coins(uid, 100)
    db.commit()
    newly = recompute_achievements(uid)
    return jsonify({"ok": True, "coins": 100, "newly_achievements": newly, "user": public_user(uid)})


@app.route("/api/stats")
def api_stats():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    db = get_db()
    st = db.execute("SELECT * FROM stats WHERE user_id=?", (uid,)).fetchone()
    # 7天 / 30天趋势
    today = date.today()
    trend7, trend30 = [], []
    for i in range(29, -1, -1):
        day = (today - timedelta(days=i)).isoformat()
        row = db.execute("SELECT * FROM daily_stats WHERE user_id=? AND day=?", (uid, day)).fetchone()
        point = {"day": day, "minutes": row["minutes"] if row else 0,
                 "chars": row["chars"] if row else 0,
                 "wpm": round(row["wpm"], 1) if row and row["wpm"] else 0,
                 "accuracy": round(row["accuracy"], 1) if row and row["accuracy"] else 0}
        (trend7 if i < 7 else trend30).append(point)
    # 键位热力图（错误最多前若干）
    wk = db.execute("SELECT k, mistakes FROM weak_keys WHERE user_id=? ORDER BY mistakes DESC",
                    (uid,)).fetchall()
    heatmap = [{"k": r["k"], "mistakes": r["mistakes"]} for r in wk]
    cleared = db.execute("SELECT COUNT(*) c FROM level_progress WHERE user_id=? AND completed=1", (uid,)).fetchone()["c"]
    avg_wpm = round(st["total_chars"] / 5.0 / (st["total_time_sec"] / 60.0), 1) if st["total_time_sec"] else 0
    avg_acc = round(st["total_correct"] / st["total_chars"] * 100.0, 1) if st["total_chars"] else 0
    # 建议
    suggestions = []
    if heatmap:
        top = heatmap[0]["k"]
        suggestions.append(f"多练习键位「{top}」，它是你目前最容易出错的键。")
    if avg_acc < 90:
        suggestions.append("整体准确率还有提升空间，慢一点、准一点比快更重要。")
    if not suggestions:
        suggestions.append("保持得很好！继续每天练习，指法会越来越稳。")
    return jsonify({
        "ok": True,
        "summary": {
            "total_chars": st["total_chars"],
            "total_time_min": round(st["total_time_sec"] / 60.0, 1),
            "avg_wpm": avg_wpm,
            "avg_accuracy": avg_acc,
            "cleared": cleared,
            "sessions": st["sessions"],
            "streak_days": st["streak_days"],
        },
        "trend7": trend7,
        "trend30": trend30,
        "heatmap": heatmap,
        "suggestions": suggestions,
    })


@app.route("/api/achievements")
def api_achievements():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    db = get_db()
    rows = db.execute("SELECT ach_id FROM achievements WHERE user_id=?", (uid,)).fetchall()
    got = {r["ach_id"] for r in rows}
    out = []
    for a in ACHIEVEMENTS:
        out.append({**a, "unlocked": a["id"] in got})
    return jsonify({"ok": True, "achievements": out, "count": len(got)})


@app.route("/api/settings", methods=["GET", "POST"])
def api_settings():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    db = get_db()
    if request.method == "POST":
        d = request.get_json(force=True, silent=True) or {}
        fields = ["font_scale", "fingering_hint", "simple_anim", "volume",
                  "sound_key", "sound_tip", "sound_bg", "theme"]
        sets, vals = [], []
        for f in fields:
            if f in d:
                sets.append(f"{f}=?")
                vals.append(d[f])
        if sets:
            db.execute(f"UPDATE settings SET {','.join(sets)} WHERE user_id=?", vals + [uid])
            db.commit()
    row = db.execute("SELECT * FROM settings WHERE user_id=?", (uid,)).fetchone()
    return jsonify({"ok": True, "settings": dict(row)})


@app.route("/api/parent/challenge")
def api_parent_challenge():
    a = random.randint(11, 49)
    b = random.randint(11, 49)
    session["parent_challenge"] = {"a": a, "b": b, "at": time.time()}
    return jsonify({"a": a, "b": b})


@app.route("/api/parent/verify", methods=["POST"])
def api_parent_verify():
    d = request.get_json(force=True, silent=True) or {}
    ch = session.get("parent_challenge")
    if not ch:
        return jsonify({"ok": False, "msg": "请先获取验证"})
    if time.time() - ch.get("at", 0) > 120:
        return jsonify({"ok": False, "msg": "验证已过期，请重试"})
    ans = int(d.get("answer") or -1)
    if ans == ch["a"] + ch["b"]:
        session["parent_verified"] = time.time()
        return jsonify({"ok": True})
    return jsonify({"ok": False, "msg": "答案不正确"})


def parent_verified():
    t = session.get("parent_verified")
    return t and (time.time() - t < 600)


@app.route("/api/parent", methods=["GET", "POST"])
def api_parent():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    if not parent_verified():
        return jsonify({"ok": True, "parent": None, "need_verify": True})
    db = get_db()
    if request.method == "POST":
        d = request.get_json(force=True, silent=True) or {}
        fields = ["daily_limit", "eye_rest", "pure_mode"]
        sets, vals = [], []
        for f in fields:
            if f in d:
                sets.append(f"{f}=?")
                vals.append(d[f])
        if sets:
            db.execute(f"UPDATE parent SET {','.join(sets)} WHERE user_id=?", vals + [uid])
            db.commit()
    row = db.execute("SELECT * FROM parent WHERE user_id=?", (uid,)).fetchone()
    return jsonify({"ok": True, "parent": dict(row)})


@app.route("/api/parent/reset", methods=["POST"])
def api_parent_reset():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    if not parent_verified():
        return jsonify({"ok": False, "msg": "未通过家长验证"}), 403
    db = get_db()
    db.execute("DELETE FROM level_progress WHERE user_id=?", (uid,))
    db.execute("UPDATE stats SET total_chars=0,total_correct=0,total_time_sec=0,sessions=0,today_minutes=0,streak_days=0,games_played='' WHERE user_id=?", (uid,))
    db.execute("DELETE FROM achievements WHERE user_id=?", (uid,))
    db.execute("DELETE FROM daily_stats WHERE user_id=?", (uid,))
    db.execute("DELETE FROM weak_keys WHERE user_id=?", (uid,))
    db.execute("DELETE FROM task_progress WHERE user_id=?", (uid,))
    db.execute("UPDATE users SET coins=0, exp=0, tutorial_done=0 WHERE id=?", (uid,))
    db.commit()
    return jsonify({"ok": True, "user": public_user(uid)})


@app.route("/api/tasks")
def api_tasks():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    db = get_db()
    today = today_str()
    rows = db.execute("SELECT * FROM task_progress WHERE user_id=? AND day=?", (uid, today)).fetchall()
    prog = {r["task_id"]: dict(r) for r in rows}
    out = []
    for t in DAILY_TASKS:
        p = prog.get(t["id"], {})
        done = (p.get("progress", 0) or 0) >= t["need"]
        out.append({**t, "progress": p.get("progress", 0) or 0,
                    "done": bool(done), "claimed": bool(p.get("claimed", 0))})
    return jsonify({"ok": True, "tasks": out})


@app.route("/api/task/claim", methods=["POST"])
def api_task_claim():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    d = request.get_json(force=True, silent=True) or {}
    tid = d.get("task_id")
    db = get_db()
    today = today_str()
    row = db.execute("SELECT * FROM task_progress WHERE user_id=? AND day=? AND task_id=?",
                     (uid, today, tid)).fetchone()
    if not row:
        return jsonify({"ok": False, "msg": "任务不存在"}), 404
    if row["claimed"]:
        return jsonify({"ok": False, "msg": "已领取"})
    if (row["progress"] or 0) < next(t["need"] for t in DAILY_TASKS if t["id"] == tid):
        return jsonify({"ok": False, "msg": "未完成"})
    reward = next(t["reward"] for t in DAILY_TASKS if t["id"] == tid)
    db.execute("UPDATE task_progress SET claimed=1 WHERE user_id=? AND day=? AND task_id=?",
               (uid, today, tid))
    add_coins(uid, reward)
    db.commit()
    return jsonify({"ok": True, "coins": reward, "user": public_user(uid)})


@app.route("/api/game/complete", methods=["POST"])
def api_game_complete():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    d = request.get_json(force=True, silent=True) or {}
    game = d.get("game")
    score = int(d.get("score") or 0)
    minutes = float(d.get("minutes") or 0)
    # 记录玩过的游戏
    db = get_db()
    st = db.execute("SELECT games_played FROM stats WHERE user_id=?", (uid,)).fetchone()
    played = st["games_played"] or ""
    if game not in played:
        played = (played + "," + game) if played else game
        db.execute("UPDATE stats SET games_played=? WHERE user_id=?", (played, uid))
    # 星币奖励：按分数换算
    coins = max(5, score // 20)
    add_coins(uid, coins)
    if minutes > 0:
        update_daily_stats(uid, round(minutes, 2), int(score / 2), 0, 100)
    db.commit()
    newly = recompute_achievements(uid)
    return jsonify({"ok": True, "coins": coins, "newly_achievements": newly, "user": public_user(uid)})


@app.route("/api/report/weekly")
def api_report_weekly():
    uid = session.get("user_id")
    if not uid:
        return jsonify({"ok": False, "msg": "未登录"}), 401
    s = api_stats().get_json()
    sm = s["summary"]
    lines = [
        f"本周孩子累计练习 {sm['total_time_min']} 分钟，完成 {sm['cleared']} 个关卡。",
        f"平均打字速度 {sm['avg_wpm']} WPM，平均准确率 {sm['avg_accuracy']}%。",
        f"已连续练习 {sm['streak_days']} 天，继续保持好习惯！",
    ]
    if s["heatmap"]:
        lines.append(f"最需要注意的键位是：{', '.join(h['k'] for h in s['heatmap'][:3])}。")
    return jsonify({"ok": True, "report": "\n".join(lines)})


# 全局快捷键约定的静态资源
@app.route("/api/health")
def api_health():
    return jsonify({"ok": True, "time": datetime.now().isoformat()})


# 部署（gunicorn）时导入模块即建表，避免首次请求因缺表而 500
init_db()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
