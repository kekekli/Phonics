import csv
import json
import re
import os

# 获取当前可用的音频文件列表（去除后缀和路径）
def get_available_sounds(audio_dir):
    sounds = []
    if os.path.exists(audio_dir):
        for f in os.listdir(audio_dir):
            if f.endswith('_isolation.mp3'):
                sounds.append(f.replace('_isolation.mp3', ''))
    return sounds

def parse_breakdown(breakdown_str, available_sounds):
    """
    解析微型语法： c(/k/)-a(/æ/)-t(/t/)
    支持格式：
    1. 字母(/音标/) -> 默认联动当前索引
    2. 字母(/音标/|1&3) -> 联动指定索引
    3. 字母 -> 静音，不发音
    """
    parts = breakdown_str.split('-')
    ui_blocks = []
    phonemes = []
    
    # 第一遍：先提取所有 ui_blocks，确定索引
    for part in parts:
        # 提取括号前的字母部分
        block_match = re.match(r'^([^\(\)]+)', part)
        if block_match:
            ui_blocks.append(block_match.group(1))
        else:
            # 处理像 Mr 这种只有音没有字母的极端情况（暂时用空字符串占位）
            ui_blocks.append("")

    # 第二遍：解析发音逻辑
    for current_index, part in enumerate(parts):
        # 匹配 /音标/ 部分和可选的 |索引 部分
        # 模式：字母(/音标/|索引)
        match = re.search(r'\((/[^/]+/).*?\)', part)
        if not match:
            continue
            
        phonetic_with_slashes = match.group(1)
        phonetic_pure = phonetic_with_slashes.strip('/')
        
        # 校验音频是否存在
        if phonetic_pure not in available_sounds:
            raise ValueError(f"错误：音标库中缺少文件 {phonetic_pure}_isolation.mp3 (源自: {part})")
            
        # 提取联动索引
        index_match = re.search(r'\|([\d&]+)', part)
        if index_match:
            block_indices = [int(idx) for idx in index_match.group(1).split('&')]
        else:
            block_indices = [current_index]
            
        phonemes.append({
            "phonetic": phonetic_with_slashes,
            "sound_url": f"{phonetic_pure}_isolation.mp3",
            "block_indices": block_indices
        })
            
    return ui_blocks, phonemes

def generate_js(input_csv, output_js, audio_dir):
    available_sounds = get_available_sounds(audio_dir)
    words_data = []
    
    with open(input_csv, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for i, row in enumerate(reader):
            word_text = row['word'].strip()
            if not word_text or word_text.startswith('#'): continue
                
            try:
                ui_blocks, phonemes = parse_breakdown(row['breakdown'].strip(), available_sounds)
                
                # 自动探测图片后缀，并生成云存储路径
                image_url = ""
                ENV_ID = "cloud1-9ge9jv6u7d5e2fde"
                for ext in ['.png', '.jpg', '.jpeg']:
                    if os.path.exists(os.path.join("miniprogram/assets/images", f"{word_text}{ext}")):
                        image_url = f"cloud://{ENV_ID}.storage/assets/images/{word_text}{ext}"
                        break
                
                word_obj = {
                    "rule_hall": row['rule_hall'].strip(),
                    "word_id": f"{word_text}_{i+1:03d}",
                    "word_text": word_text,
                    "translation": row['translation'].strip(),
                    "image_url": image_url, 
                    "ui_blocks": ui_blocks,
                    "phonemes": [
                        {
                            **p,
                            "sound_url": f"cloud://{ENV_ID}.storage/assets/audio/ipa/{p['sound_url']}"
                        } for p in phonemes
                    ],
                    "full_word_audio": f"cloud://{ENV_ID}.storage/assets/audio/words/{word_text}_full.mp3",
                    "sort_order": i + 1
                }
                words_data.append(word_obj)
            except Exception as e:
                print(f"❌ 处理单词 '{word_text}' 时出错: {e}")
                return # 发现错误停止生成，确保数据质量

    # 写入为 JS 模块
    js_content = f"module.exports = {json.dumps(words_data, ensure_ascii=False, indent=2)};"
    with open(output_js, mode='w', encoding='utf-8') as f:
        f.write(js_content)
        
    print(f"✅ 成功将 {len(words_data)} 个单词转换并保存至 {output_js}")

if __name__ == "__main__":
    # 执行生成
    generate_js("words_input.csv", "miniprogram/data/words.js", "ipa")
