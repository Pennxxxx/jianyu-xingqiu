# -*- coding: utf-8 -*-
"""
键语星球 - 打字练习内容生成
按难度等级 L1~L5 生成可练习文本，确定性（固定种子）保证每次进入同一关卡文本一致。
规则：
  L1 入门(森林星球): 单/双字母组合，全小写，无标点，空格自动匹配（无需手动输入空格）
  L2 初级(海洋星球): 3-4 字母基础单词，全小写，空格自动匹配
  L3 中级(太空星球): 5-8 字母单词、简单词组，首字母大写+基础标点，必须精准匹配
  L4 高级(糖果星球): 短句、基础句型、简单标点，区分大小写与标点，需手动输入空格
  L5 大师(魔法星球): 短篇段落、完整句型、大小写+标点，100% 匹配原文
"""
import random

# 五大星球定义（顺序即解锁顺序）
PLANETS = [
    {"id": "forest",   "name": "森林星球", "level": "L1", "difficulty": 1, "theme": "#34C759", "desc": "认识键盘与基准键"},
    {"id": "ocean",    "name": "海洋星球", "level": "L2", "difficulty": 2, "theme": "#4A90E2", "desc": "基础单词练习"},
    {"id": "space",    "name": "太空星球", "level": "L3", "difficulty": 3, "theme": "#5856D6", "desc": "词组与句型"},
    {"id": "candy",    "name": "糖果星球", "level": "L4", "difficulty": 4, "theme": "#FF9500", "desc": "短句与标点"},
    {"id": "magic",    "name": "魔法星球", "level": "L5", "difficulty": 5, "theme": "#AF52DE", "desc": "段落盲打挑战"},
]

# 各等级达标 WPM
TARGET_WPM = {1: 6, 2: 12, 3: 21, 4: 30, 5: 42}
# 单关字符量范围
CHAR_RANGE = {1: (20, 30), 2: (40, 60), 3: (80, 120), 4: (150, 200), 5: (250, 350)}
# 单局时长上限（秒）
LEVEL_TIME_LIMIT = {1: 180, 2: 180, 3: 300, 4: 300, 5: 300}

LETTERS_HOME = ["a", "s", "d", "f", "j", "k", "l", ";"]
LETTERS_TOP = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"]
LETTERS_BOT = ["z", "x", "c", "v", "b", "n", "m"]

WORDS_L2 = ["cat", "dog", "sun", "run", "big", "red", "box", "pen", "cup", "bed",
            "bag", "map", "key", "fox", "pig", "bug", "ant", "owl", "bee", "cow",
            "hen", "frog", "duck", "fish", "star", "moon", "tree", "leaf", "ball", "cake"]

WORDS_L3 = ["apple", "banana", "orange", "purple", "planet", "rocket", "school",
            "garden", "yellow", "window", "flower", "monkey", "tiger", "rabbit",
            "pencil", "circle", "square", "dragon", "castle", "forest", "summer",
            "winter", "candy", "music", "dream", "light", "cloud", "happy"]

PHRASES_L4 = [
    "The cat sits on the red mat.",
    "We go to school every day.",
    "A small dog runs in the park.",
    "My friend has a blue book.",
    "The sun is warm and bright.",
    "Birds sing songs in the tree.",
    "I like to read funny stories.",
    "The fish swim in the water.",
    "He opens the green window.",
    "They play games after class.",
    "The moon looks like a white ball.",
    "She writes with a yellow pen.",
]

PARAGRAPHS_L5 = [
    ("The little rabbit loves to eat fresh carrots in the morning. "
     "Every day, it hops to the garden and says hello to the bees. "
     "When the wind blows, the flowers dance and the leaves whisper a soft song."),
    ("Tom and his sister built a small boat with paper and wood. "
     "They put it in the river and watched it float away. "
     "A friendly duck followed the boat, quacking happily all the way to the bridge."),
    ("In the quiet library, children read books about stars and planets. "
     "The teacher smiled and said, \"Learning is a wonderful adventure!\" "
     "Soon, everyone wanted to become a brave explorer of the sky."),
    ("Our class planted ten trees near the school gate last spring. "
     "Now the trees are tall, and the birds make their nests among the green leaves. "
     "We water them every week and feel proud of our small forest."),
]


def _rng(seed):
    return random.Random(seed)


def _build_l1(rng, n):
    # 字母 + 双字母组合，空格自动匹配
    parts = []
    total = 0
    while total < n:
        k = rng.choice([1, 2])
        combo = "".join(rng.choice(LETTERS_HOME + LETTERS_TOP[:4] + LETTERS_BOT[:3]) for _ in range(k))
        parts.append(combo)
        total += k
        if total < n:
            parts.append(" ")
            total += 1
    text = "".join(parts)
    return text[:n]


def _build_l2(rng, n):
    parts = []
    total = 0
    while total < n:
        w = rng.choice(WORDS_L2)
        parts.append(w)
        total += len(w)
        if total < n:
            parts.append(" ")
            total += 1
    return (" ".join(parts))[:n]


def _build_l3(rng, n):
    parts = []
    total = 0
    while total < n:
        w = rng.choice(WORDS_L3)
        # 首字母大写 + 句末句号
        cap = w[0].upper() + w[1:]
        parts.append(cap)
        total += len(w)
        if total >= n:
            break
        parts.append(" ")
        total += 1
    text = " ".join(parts)
    if not text.endswith("."):
        text = text.rstrip() + "."
    return text[:n].rstrip() + ("." if not text.rstrip().endswith(".") else "")


def _build_l4(rng, n):
    parts = []
    total = 0
    while total < n:
        s = rng.choice(PHRASES_L4)
        parts.append(s)
        total += len(s)
        if total < n:
            parts.append(" ")
            total += 1
    return (" ".join(parts))[:n].rstrip()


def _build_l5(rng, n):
    p = rng.choice(PARAGRAPHS_L5)
    # 若段落短于 n，则重复拼接
    while len(p) < n:
        p = p + " " + rng.choice(PARAGRAPHS_L5)
    return p[:n].rstrip()


def build_levels():
    """生成全部关卡定义，返回 list[dict]"""
    levels = []
    lid = 0
    for pi, planet in enumerate(PLANETS):
        d = planet["difficulty"]
        lo, hi = CHAR_RANGE[d]
        target_wpm = TARGET_WPM[d]
        time_limit = LEVEL_TIME_LIMIT[d]
        for li in range(6):  # 每星球 6 关
            lid += 1
            rng = _rng(lid * 1000 + 7)
            # 关卡内字符量随关卡递增
            n = lo + int((hi - lo) * (li / 5.0))
            if d == 1:
                text = _build_l1(rng, n)
            elif d == 2:
                text = _build_l2(rng, n)
            elif d == 3:
                text = _build_l3(rng, n)
            elif d == 4:
                text = _build_l4(rng, n)
            else:
                text = _build_l5(rng, n)
            # 规则
            if d <= 2:
                rules = {"auto_space": True, "case_sensitive": False, "punctuation": False}
            elif d == 3:
                rules = {"auto_space": False, "case_sensitive": True, "punctuation": True}
            elif d == 4:
                rules = {"auto_space": False, "case_sensitive": True, "punctuation": True}
            else:
                rules = {"auto_space": False, "case_sensitive": True, "punctuation": True}
            levels.append({
                "id": lid,
                "planet": planet["id"],
                "planet_name": planet["name"],
                "difficulty": d,
                "level_index": li + 1,
                "name": f"{planet['name']} 第{li+1}关",
                "text": text,
                "char_count": len(text),
                "target_wpm": target_wpm,
                "time_limit": time_limit,
                "rules": rules,
            })
    return levels


# 模块加载即生成（确定性）
ALL_LEVELS = build_levels()
LEVELS_BY_ID = {lv["id"]: lv for lv in ALL_LEVELS}


def get_level(lid):
    return LEVELS_BY_ID.get(lid)


def levels_for_planet(planet_id):
    return [lv for lv in ALL_LEVELS if lv["planet"] == planet_id]


def all_planets():
    return PLANETS


if __name__ == "__main__":
    for lv in ALL_LEVELS[:3]:
        print(lv["id"], lv["name"], "| chars:", lv["char_count"], "| text:", repr(lv["text"][:40]))
    print("...")
    for lv in ALL_LEVELS[-2:]:
        print(lv["id"], lv["name"], "| chars:", lv["char_count"])
