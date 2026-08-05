# -*- coding: utf-8 -*-
"""
键语星球 - 打字练习内容生成（中文拼音版）
按难度等级 L1~L5 生成适合中国小学生（一至三年级）的拼音练习文本，确定性（固定种子）保证每次进入同一关卡文本一致。

设计：
  - 敲击目标是「去声调的拼音字母」（键盘能直接敲出），汉字与带调拼音仅作对照展示（cards）。
  - L1 入门(森林星球): 单字拼音（声母/韵母），覆盖全键盘字母，巩固拼音基础
  - L2 初级(海洋星球): 双字词语拼音（家人/动物/水果/自然）
  - L3 中级(太空星球): 多音节词语拼音
  - L4 高级(糖果星球): 短句拼音（汉字 + 带调拼音对照）
  - L5 大师(魔法星球): 段落拼音
  - 规则统一为：自动空格、不区分大小写、无标点（对低龄更友好，不卡空格与标点）。
"""
import random

# 五大星球定义（顺序即解锁顺序）
PLANETS = [
    {"id": "forest",   "name": "森林星球", "level": "L1", "difficulty": 1, "theme": "#34C759", "desc": "拼音字母与基准键"},
    {"id": "ocean",    "name": "海洋星球", "level": "L2", "difficulty": 2, "theme": "#4A90E2", "desc": "双字词语拼音"},
    {"id": "space",    "name": "太空星球", "level": "L3", "difficulty": 3, "theme": "#5856D6", "desc": "多音节词语拼音"},
    {"id": "candy",    "name": "糖果星球", "level": "L4", "difficulty": 4, "theme": "#FF9500", "desc": "短句拼音"},
    {"id": "magic",    "name": "魔法星球", "level": "L5", "difficulty": 5, "theme": "#AF52DE", "desc": "段落拼音"},
]

# 各等级达标 WPM
TARGET_WPM = {1: 6, 2: 12, 3: 21, 4: 30, 5: 42}
# 单关字符量范围（按去调拼音字母计）
CHAR_RANGE = {1: (20, 30), 2: (40, 60), 3: (80, 120), 4: (150, 200), 5: (250, 350)}
# 单局时长上限（秒）
LEVEL_TIME_LIMIT = {1: 180, 2: 180, 3: 300, 4: 300, 5: 300}

# 单字池 L1：{hz:汉字, py:去调拼音(敲击), tone:带调拼音(展示)}，覆盖全键盘字母
WORDS_L1 = [
    {"hz": "啊", "py": "a",  "tone": "ā"},
    {"hz": "哦", "py": "o",  "tone": "ō"},
    {"hz": "鹅", "py": "e",  "tone": "é"},
    {"hz": "一", "py": "yi", "tone": "yī"},
    {"hz": "屋", "py": "wu", "tone": "wū"},
    {"hz": "鱼", "py": "yu", "tone": "yú"},
    {"hz": "八", "py": "ba", "tone": "bā"},
    {"hz": "坡", "py": "po", "tone": "pō"},
    {"hz": "妈", "py": "ma", "tone": "mā"},
    {"hz": "发", "py": "fa", "tone": "fā"},
    {"hz": "大", "py": "da", "tone": "dà"},
    {"hz": "他", "py": "ta", "tone": "tā"},
    {"hz": "拿", "py": "na", "tone": "ná"},
    {"hz": "拉", "py": "la", "tone": "lā"},
    {"hz": "哥", "py": "ge", "tone": "gē"},
    {"hz": "可", "py": "ke", "tone": "kě"},
    {"hz": "喝", "py": "he", "tone": "hē"},
    {"hz": "鸡", "py": "ji", "tone": "jī"},
    {"hz": "七", "py": "qi", "tone": "qī"},
    {"hz": "西", "py": "xi", "tone": "xī"},
    {"hz": "知", "py": "zhi", "tone": "zhī"},
    {"hz": "吃", "py": "chi", "tone": "chī"},
    {"hz": "狮", "py": "shi", "tone": "shī"},
    {"hz": "日", "py": "ri", "tone": "rì"},
    {"hz": "字", "py": "zi", "tone": "zì"},
    {"hz": "次", "py": "ci", "tone": "cì"},
    {"hz": "丝", "py": "si", "tone": "sī"},
]

# 双字词语 L2（家人 / 动物 / 水果 / 自然）
WORDS_L2 = [
    {"hz": "爸爸", "py": "baba", "tone": "bà ba"},
    {"hz": "妈妈", "py": "mama", "tone": "mā ma"},
    {"hz": "哥哥", "py": "gege", "tone": "gē ge"},
    {"hz": "弟弟", "py": "didi", "tone": "dì di"},
    {"hz": "姐姐", "py": "jiejie", "tone": "jiě jie"},
    {"hz": "妹妹", "py": "meimei", "tone": "mèi mei"},
    {"hz": "奶奶", "py": "nainai", "tone": "nǎi nai"},
    {"hz": "爷爷", "py": "yeye", "tone": "yé ye"},
    {"hz": "小猫", "py": "xiaomao", "tone": "xiǎo māo"},
    {"hz": "小狗", "py": "xiaogou", "tone": "xiǎo gǒu"},
    {"hz": "小鸟", "py": "xiaoniao", "tone": "xiǎo niǎo"},
    {"hz": "小鱼", "py": "xiaoyu", "tone": "xiǎo yú"},
    {"hz": "大象", "py": "daxiang", "tone": "dà xiàng"},
    {"hz": "老虎", "py": "laohu", "tone": "lǎo hǔ"},
    {"hz": "兔子", "py": "tuzi", "tone": "tù zi"},
    {"hz": "鸭子", "py": "yazi", "tone": "yā zi"},
    {"hz": "苹果", "py": "pingguo", "tone": "píng guǒ"},
    {"hz": "香蕉", "py": "xiangjiao", "tone": "xiāng jiāo"},
    {"hz": "西瓜", "py": "xigua", "tone": "xī guā"},
    {"hz": "草莓", "py": "caomei", "tone": "cǎo méi"},
    {"hz": "葡萄", "py": "putao", "tone": "pú tao"},
    {"hz": "太阳", "py": "taiyang", "tone": "tài yáng"},
    {"hz": "月亮", "py": "yueliang", "tone": "yuè liang"},
    {"hz": "星星", "py": "xingxing", "tone": "xīng xing"},
    {"hz": "白云", "py": "baiyun", "tone": "bái yún"},
    {"hz": "红花", "py": "honghua", "tone": "hóng huā"},
    {"hz": "学校", "py": "xuexiao", "tone": "xué xiào"},
    {"hz": "老师", "py": "laoshi", "tone": "lǎo shī"},
    {"hz": "朋友", "py": "pengyou", "tone": "péng yǒu"},
    {"hz": "书本", "py": "shuben", "tone": "shū běn"},
    {"hz": "铅笔", "py": "qianbi", "tone": "qiān bǐ"},
]

# 多音节词语 L3（自然 / 物品 / 食物，避免 ü 相关字）
WORDS_L3 = [
    {"hz": "云朵", "py": "yunduo", "tone": "yún duǒ"},
    {"hz": "彩虹", "py": "caihong", "tone": "cǎi hóng"},
    {"hz": "春风", "py": "chunfeng", "tone": "chūn fēng"},
    {"hz": "花朵", "py": "huaduo", "tone": "huā duǒ"},
    {"hz": "树叶", "py": "shuye", "tone": "shù yè"},
    {"hz": "高山", "py": "gaoshan", "tone": "gāo shān"},
    {"hz": "小河", "py": "xiaohe", "tone": "xiǎo hé"},
    {"hz": "火车", "py": "huoche", "tone": "huǒ chē"},
    {"hz": "飞机", "py": "feiji", "tone": "fēi jī"},
    {"hz": "气球", "py": "qiqiu", "tone": "qì qiú"},
    {"hz": "风车", "py": "fengche", "tone": "fēng chē"},
    {"hz": "木马", "py": "muma", "tone": "mù mǎ"},
    {"hz": "风筝", "py": "fengzheng", "tone": "fēng zheng"},
    {"hz": "糖果", "py": "tangguo", "tone": "táng guǒ"},
    {"hz": "蛋糕", "py": "dangao", "tone": "dàn gāo"},
    {"hz": "牛奶", "py": "niunai", "tone": "niú nǎi"},
    {"hz": "米饭", "py": "mifan", "tone": "mǐ fàn"},
    {"hz": "青菜", "py": "qingcai", "tone": "qīng cài"},
    {"hz": "胡萝卜", "py": "huluobo", "tone": "hú luó bo"},
    {"hz": "大熊猫", "py": "daxiongmao", "tone": "dà xióng māo"},
    {"hz": "长颈鹿", "py": "changjinglu", "tone": "cháng jǐng lù"},
    {"hz": "草地", "py": "caodi", "tone": "cǎo dì"},
    {"hz": "小火车", "py": "xiaohuoche", "tone": "xiǎo huǒ chē"},
    {"hz": "红苹果", "py": "hongpingguo", "tone": "hóng píng guǒ"},
]

# 短句 L4：每行 "去调拼音 | 汉字 | 带调拼音"，汉字字数 = 拼音音节数 = 带调音节数
LINES_L4 = [
    "wo ai ma ma|我爱妈妈|wǒ ài mā ma",
    "chun tian lai le|春天来了|chūn tiān lái le",
    "xiao niao zai tian shang fei|小鸟在天上飞|xiǎo niǎo zài tiān shàng fēi",
    "hua er zhen mei li|花儿真美丽|huā er zhēn měi lì",
    "wo men shang xue qu|我们上学去|wǒ men shàng xué qù",
    "yue liang xiang xiao chuan|月亮像小船|yuè liang xiàng xiǎo chuán",
    "xing xing zha yan jing|星星眨眼睛|xīng xing zhǎ yǎn jing",
    "wo ai wo de jia|我爱我的家|wǒ ài wǒ de jiā",
    "tai yang gong gong xiao|太阳公公笑|tài yáng gōng gong xiào",
    "xiao yu shui zhong you|小鱼水中游|xiǎo yú shuǐ zhōng yóu",
]

# 段落 L5
LINES_L5 = [
    "chun tian lai le xiao niao zai shu shang chang ge|春天来了小鸟在树上唱歌|chūn tiān lái le xiǎo niǎo zài shù shàng chàng gē",
    "wan shang yue liang gua zai tian shang xing xing zha zhe yan jing|晚上月亮挂在天上星星眨着眼睛|wǎn shàng yuè liàng guà zài tiān shàng xīng xing zhǎ zhe yǎn jing",
    "wo men zai xue xiao li xue xi you xi|我们在学校里学习游戏|wǒ men zài xué xiào lǐ xué xí yóu xì",
    "xiao peng you men yi qi tiao wu chang ge|小朋友们一起跳舞唱歌|xiǎo péng yǒu men yī qǐ tiào wǔ chàng gē",
]


def parse_line(line):
    py, hz, tone = line.split("|")
    pys = py.split()
    hzs = list(hz)
    tones = tone.split()
    return [{"hz": hzs[i], "py": pys[i], "tone": tones[i]} for i in range(len(pys))]


def _build_words(rng, n, pool):
    """从词池随机选词，拼成约 n 个拼音字母的文本，返回 (text, cards)。"""
    parts = []
    total = 0
    while total < n:
        w = rng.choice(pool)
        if parts and total + len(w["py"]) + 1 > n:
            break
        parts.append(w)
        total += len(w["py"]) + 1
    text = " ".join(w["py"] for w in parts)
    cards = [{"hz": w["hz"], "tone": w["tone"]} for w in parts]
    return text, cards


def _build_lines(rng, n, lines):
    """从句子/段落池随机选，拼到约 n 个拼音字母；cards 每句/段一条（汉字+带调拼音整句）。"""
    chosen = []
    total = 0
    while total < n:
        line = rng.choice(lines)
        py = line.split("|")[0]
        if chosen and total + len(py) + 1 > n:
            break
        chosen.append(line)
        total += len(py) + 1
    text = " ".join(s.split("|")[0] for s in chosen)
    cards = [{"hz": s.split("|")[1], "tone": s.split("|")[2]} for s in chosen]
    return text, cards


def build_levels():
    """生成全部关卡定义，返回 list[dict]"""
    levels = []
    lid = 0
    for planet in PLANETS:
        d = planet["difficulty"]
        lo, hi = CHAR_RANGE[d]
        target_wpm = TARGET_WPM[d]
        time_limit = LEVEL_TIME_LIMIT[d]
        for li in range(6):  # 每星球 6 关
            lid += 1
            rng = random.Random(lid * 1000 + 7)
            # 关卡内字符量随关卡递增
            n = lo + int((hi - lo) * (li / 5.0))
            if d == 1:
                text, cards = _build_words(rng, n, WORDS_L1)
            elif d == 2:
                text, cards = _build_words(rng, n, WORDS_L2)
            elif d == 3:
                text, cards = _build_words(rng, n, WORDS_L3)
            elif d == 4:
                text, cards = _build_lines(rng, n, LINES_L4)
            else:
                text, cards = _build_lines(rng, n, LINES_L5)
            # 规则统一：低龄友好（自动空格、不区分大小写、无标点）
            rules = {"auto_space": True, "case_sensitive": False, "punctuation": False}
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
                "cards": cards,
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
        print(lv["id"], lv["name"], "| chars:", lv["char_count"], "| text:", repr(lv["text"][:48]))
        print("   cards:", "  ".join(f"{c['hz']}({c['tone']})" for c in lv["cards"][:6]))
    print("...")
    for lv in ALL_LEVELS[-2:]:
        print(lv["id"], lv["name"], "| chars:", lv["char_count"], "| text:", repr(lv["text"][:48]))
        print("   cards:", "  ".join(f"{c['hz']}({c['tone']})" for c in lv["cards"][:3]))
