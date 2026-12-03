"""Check a script against kb/script_rules.json before spending time on voice and render. Rules grow through the retro."""
import json, re, sys

ROOT = __file__.rsplit('/', 2)[0]


def run(ep):
    R = json.load(open(f'{ROOT}/kb/script_rules.json'))
    S = json.load(open(f'{ep}/script.json'))
    issues, text = [], re.sub(r'<[^>]*>', '', ' '.join(l['text'] for l in S))
    if '<' in ' '.join(l['text'] for l in S): issues.append('script still has <placeholders>')
    words = len(text.split())
    if not R['words'][0] <= words <= R['words'][1]: issues.append(f'{words} words (target {R["words"][0]}-{R["words"][1]})')
    if len(S[0]['text'].split()) > R['hook_max_words']: issues.append(f'hook is {len(S[0]["text"].split())} words (max {R["hook_max_words"]})')
    if S[0]['speaker'] != 'narrator': issues.append('hook must be narration')
    for phrase in R['must_have']:
        if phrase.lower() not in text.lower(): issues.append(f'missing beat phrase "{phrase}"')
    for l in S:
        lim = R.get(f'{l["speaker"]}_line_max_words')
        if lim and len(l['text'].split()) > lim: issues.append(f'{l["id"]}: {l["speaker"]} line has {len(l["text"].split())} words (max {lim})')
    if not any(l['speaker'] == 'mocker' for l in S): issues.append('no mocker line')
    nums = re.findall(r'\b\d[\d,.]*\b', text)
    if len(nums) > R['max_exact_numbers']: issues.append(f'{len(nums)} exact numbers (max {R["max_exact_numbers"]}): {nums}')
    caps = {w.strip('.,?!"') for w in re.findall(r'(?<![.!?]\s)(?<!^)\b[A-Z][a-z]+\b', text)} - {'You', 'But', 'Well', 'The', 'Now', 'And', 'So', 'He', 'She', 'They', 'Those', 'Not', 'Because', 'Sure', 'Want', 'More', 'Engines', 'A', 'It', 'If'}
    for b in R.get('banned_phrases', []):
        if b.lower() in text.lower(): issues.append(f'banned phrase: "{b}"')
    return {'words': words, 'issues': issues, 'proper_nouns_to_check': sorted(caps)}


if __name__ == '__main__':
    print(json.dumps(run(sys.argv[1]), indent=1))
