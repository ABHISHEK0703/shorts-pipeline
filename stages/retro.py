"""The learning step, run after every video. Turns what happened into knowledge the next video starts from.

Reads   episodes/<slug>/qa.json            auto metrics + manual check results
        episodes/<slug>/feedback.jsonl     every creator correction, logged as it happens (pipeline.py feedback)
        episodes/<slug>/render_stats.json  speed + glitch rate
        episodes/<slug>/perf.json          optional: YouTube/IG numbers added later (pipeline.py perf)
Updates kb/lessons.jsonl   merge or add lessons; count recurrence across episodes
        kb/checks.json     every lesson becomes a check (manual, or auto when measurable); detector threshold tuning
        kb/stats.json      running averages -> better time estimates
        kb/episodes.jsonl  one row per episode (metrics, feedback rounds, perf)
Writes  kb/LESSONS.md, kb/PREFLIGHT.md (read before the next video), kb/INSIGHTS.md (what performs),
        kb/SKILL_UPDATES.md (recurring lessons not yet in the skill), kb/CHANGELOG.md"""
import datetime, difflib, json, os, re, sys

ROOT = __file__.rsplit('/', 2)[0]
KB = f'{ROOT}/kb'


def jl(path):
    return [json.loads(l) for l in open(path) if l.strip()] if os.path.exists(path) else []


def wjl(path, rows):
    with open(path, 'w') as f:
        for r in rows: f.write(json.dumps(r) + '\n')


def slugify(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:40]


STOP = set('the a an and or of to in on with was were is are when while for at by as it its his her their they he she that this from be not no'.split())


# words people use interchangeably in feedback; extend as new phrasings show up
SYN = {w: k for k, ws in {
    'sit': 'sat sitting seated sits seat seats chair stool bench crate',
    'vanish': 'vanished vanishes disappear disappeared disappears missing gone invisible',
    'leg': 'legs knee knees feet foot',
    'arm': 'arms hand hands',
    'outline': 'outlines outlined stroke border',
    'moustache': 'mustache moustaches mustaches beard cap hat glasses',
    'hook': 'opening intro start beginning',
    'glitch': 'glitches broken garbage black frames flicker flickers',
    'caption': 'captions subtitles subtitle text',
}.items() for w in ws.split()} | {k: k for k in ('sit', 'vanish', 'leg', 'arm', 'outline', 'moustache', 'hook', 'glitch', 'caption')}


def similar(a, b):
    """Text match + content-word overlap; feedback rarely repeats wording, but it repeats the nouns."""
    a, b = (a or '').lower(), (b or '').lower()
    if not a.strip() or not b.strip(): return 0.0
    norm = lambda w: SYN.get(w, w)
    wa = {norm(w) for w in re.findall(r'[a-z]+', a) if w not in STOP and len(w) > 2}
    wb = {norm(w) for w in re.findall(r'[a-z]+', b) if w not in STOP and len(w) > 2}
    stem = lambda ws: {w[:5] for w in ws}
    jac = len(stem(wa) & stem(wb)) / max(1, len(stem(wa) | stem(wb)))
    sa, sb = stem(wa), stem(wb)
    common = len(sa & sb)
    overlap = common / max(1, min(len(sa), len(sb))) if common >= 3 else 0.0   # short feedback vs a long lesson
    return max(difflib.SequenceMatcher(None, a, b).ratio(), jac * 1.6, overlap * 0.85)


def match(lessons, checks, item):
    """Best existing lesson for an incoming item: compares symptom, fix and the eye-check text."""
    def chk(L):
        return next((m['text'] for m in checks['manual'] if m['id'] == L.get('check')), '')
    best, score = None, 0.0
    for L in lessons:
        sc = max(similar(L['symptom'], item['symptom']), 0.9 * similar(L['fix'], item.get('fix', '')), 0.95 * similar(chk(L), item.get('check') or ''))
        if sc > score: best, score = L, sc
    return best if score > 0.6 else None


def run(ep):
    slug = os.path.basename(ep.rstrip('/'))
    changes = []
    lessons = jl(f'{KB}/lessons.jsonl')
    checks = json.load(open(f'{KB}/checks.json'))
    stats = json.load(open(f'{KB}/stats.json'))
    qa = json.load(open(f'{ep}/qa.json')) if os.path.exists(f'{ep}/qa.json') else {'metrics': {}, 'auto': [], 'manual': []}
    fb = jl(f'{ep}/feedback.jsonl')

    # 1. creator feedback + failed checks -> lessons
    incoming = list(fb)
    for a in qa.get('auto', []):
        if a['ok'] is False:
            owner = next((L for L in lessons if L.get('check') == 'auto:' + a['id']), None)
            if owner:
                if slug not in owner['seen']: owner['seen'].append(slug)
                changes.append(f'auto check "{a["id"]}" failed ({a["value"]}); counted against lesson "{owner["id"]}"')
            else:
                incoming.append({'area': 'qa', 'symptom': f'Auto check "{a["id"]}" failed ({a["value"]}): {a["why"]}', 'cause': '', 'fix': '', 'check': None, 'source': 'QA'})
    for m in qa.get('manual', []):
        if m.get('ok') is False:
            incoming.append({'area': 'qa', 'symptom': f'Eye check failed: {m["text"]}', 'cause': m.get('note', ''), 'fix': m.get('fix', ''), 'check': m['text'], 'source': 'QA'})
    for item in incoming:
        best = match(lessons, checks, item)
        if best:
            if slug not in best['seen']:
                best['seen'].append(slug); changes.append(f'lesson "{best["id"]}" recurred (now {len(best["seen"])} episodes)')
            if item.get('fix') and item['fix'].lower() not in best['fix'].lower() and similar(item['fix'], best['fix']) < 0.6:
                best['fix'] += f' | {item["fix"]}'; changes.append(f'lesson "{best["id"]}": added fix')
            L = best
        else:
            L = {'id': item.get('id') or slugify(' '.join(item['symptom'].split()[:6])), 'area': item.get('area', 'general'), 'symptom': item['symptom'], 'cause': item.get('cause', ''),
                 'fix': item.get('fix', ''), 'check': None, 'seen': [slug], 'source': item.get('source', 'creator feedback')}
            lessons.append(L); changes.append(f'new lesson "{L["id"]}" ({L["area"]})')
        # 2. lesson -> check
        if item.get('auto'):
            a = item['auto']
            if not any(c['id'] == a['id'] for c in checks['auto']):
                checks['auto'].append(a); changes.append(f'new auto check "{a["id"]}"')
            L['check'] = 'auto:' + a['id']
        elif item.get('check') and not (L.get('check') or '').startswith('auto:'):
            hit = next((m for m in checks['manual'] if similar(m['text'], item['check']) > 0.7), None)
            if hit:
                if L['id'] not in hit['from']: hit['from'].append(L['id'])
                L['check'] = hit['id']
            else:
                cid = slugify(item['check'])
                checks['manual'].append({'id': cid, 'text': item['check'], 'from': [L['id']]}); L['check'] = cid
                changes.append(f'new eye check "{item["check"]}"')
        if 'glitch' in item['symptom'].lower() and item.get('source') != 'QA' and item.get('missed_by_detector'):
            checks['glitch_threshold'] = max(8, checks['glitch_threshold'] - 2)
            changes.append(f'glitch detector made stricter (threshold {checks["glitch_threshold"]})')

    # 3. learned estimates (running averages)
    rs = json.load(open(f'{ep}/render_stats.json')) if os.path.exists(f'{ep}/render_stats.json') else None
    if rs and not rs.get('partial') and slug not in stats.setdefault('counted', []):
        stats['counted'].append(slug)
        n = stats['episodes']
        for k in ('render_sec_per_frame', 'glitch_rate', 'fixpass_sec_per_frame'):
            stats[k] = round((stats[k] * n + rs[k]) / (n + 1), 3)
        stats['episodes'] = n + 1
        changes.append(f'render estimates updated from {n + 1} episodes')

    # 4. episode log
    eps = jl(f'{KB}/episodes.jsonl')
    row = next((e for e in eps if e['slug'] == slug), None)
    if row is None: row = {'slug': slug}; eps.append(row)
    meta = json.load(open(f'{ep}/meta.json')) if os.path.exists(f'{ep}/meta.json') else {}
    row.update({k: v for k, v in meta.items()})
    row.update({k: qa['metrics'].get(k) for k in ('duration_s', 'words', 'wpm', 'mocker_first_s', 'lufs') if k in qa['metrics']})
    row['feedback_items'] = len(fb)
    row['retro_date'] = datetime.date.today().isoformat()
    if os.path.exists(f'{ep}/perf.json'): row['perf'] = json.load(open(f'{ep}/perf.json'))

    wjl(f'{KB}/lessons.jsonl', lessons)
    json.dump(checks, open(f'{KB}/checks.json', 'w'), indent=1)
    json.dump(stats, open(f'{KB}/stats.json', 'w'), indent=1)
    wjl(f'{KB}/episodes.jsonl', eps)
    write_docs(lessons, checks, stats, eps)
    with open(f'{KB}/CHANGELOG.md', 'a') as f:
        f.write(f'\n## {datetime.date.today().isoformat()} · retro {slug}\n' + ''.join(f'- {c}\n' for c in changes or ['no new lessons']))
    return {'changes': changes, 'lessons': len(lessons), 'manual_checks': len(checks['manual']), 'auto_checks': len(checks['auto'])}


def write_docs(lessons, checks, stats, eps):
    ranked = sorted(lessons, key=lambda L: (-len(L['seen']), L['area']))
    md = ['# Lessons (ranked by how often they recur)\n', '| Lesson | Area | Episodes | Symptom | Fix |', '| --- | --- | --- | --- | --- |']
    md += [f'| {L["id"]} | {L["area"]} | {len(L["seen"])} | {L["symptom"]} | {L["fix"]} |' for L in ranked]
    open(f'{KB}/LESSONS.md', 'w').write('\n'.join(md) + '\n')

    hard = [L for L in ranked if len(L['seen']) >= 2 or L.get('source') == 'creator feedback']
    est_frames = 66 * 30
    pf = ['# Pre-flight: read before starting the next video\n',
          f'Built from {len(eps)} episode(s) and {len(lessons)} lessons. Re-generated by every retro.\n',
          '## Hard rules (the creator flagged these, or they recurred)\n']
    pf += [f'- **{L["id"]}**: {L["fix"]}  _(was: {L["symptom"]})_' for L in hard]
    pf += ['\n## Eye checks before sending (each came from a real mistake)\n'] + [f'- [ ] {m["text"]}' for m in checks['manual']]
    pf += ['\n## Automatic checks\n'] + [f'- {c["id"]}: {c["metric"]} {c["op"]} {c["value"]} ({c["why"]})' for c in checks['auto']]
    pf += ['\n## Learned estimates\n',
           f'- Full render of a 66 s video: about {round(est_frames * stats["render_sec_per_frame"] / 60)} min',
           f'- Expect about {round(stats["glitch_rate"] * 100)} % broken frames; fix pass about {round(est_frames * stats["glitch_rate"] * stats["fixpass_sec_per_frame"] / 60)} min',
           f'- Glitch detector threshold: {checks["glitch_threshold"]}']
    open(f'{KB}/PREFLIGHT.md', 'w').write('\n'.join(pf) + '\n')

    perf = [e for e in eps if e.get('perf')]
    ins = ['# What performs\n']
    if len(perf) < 2:
        ins.append(f'Need performance numbers on at least 2 episodes (have {len(perf)}). Add them with `python pipeline.py perf <slug> views=... avg_view_pct=... retained_3s_pct=...`.')
    else:
        key = 'avg_view_pct' if all('avg_view_pct' in e['perf'] for e in perf) else 'views'
        perf.sort(key=lambda e: -e['perf'].get(key, 0))
        ins += [f'Ranked by {key}.\n', '| Episode | Hook style | Duration s | wpm | Mocker at s | ' + key + ' |', '| --- | --- | --- | --- | --- | --- |']
        ins += [f'| {e["slug"]} | {e.get("hook_style", "")} | {e.get("duration_s")} | {e.get("wpm")} | {e.get("mocker_first_s")} | {e["perf"].get(key)} |' for e in perf]
        top, rest = perf[: max(1, len(perf) // 2)], perf[max(1, len(perf) // 2):]
        for f in ('duration_s', 'wpm', 'mocker_first_s'):
            a = [e.get(f) for e in top if e.get(f)]; b = [e.get(f) for e in rest if e.get(f)]
            if a and b: ins.append(f'- Top half averages {f} = {round(sum(a) / len(a), 1)} vs {round(sum(b) / len(b), 1)} for the rest.')
    open(f'{KB}/INSIGHTS.md', 'w').write('\n'.join(ins) + '\n')

    promo = [L for L in ranked if len(L['seen']) >= 2 and not L.get('in_skill')]
    su = ['# Skill updates waiting\n', 'Lessons that recurred in 2+ episodes and are not yet in the skill. Claude proposes these as a skill edit, then marks them `in_skill`.\n']
    su += [f'- {L["id"]}: {L["fix"]}' for L in promo] or ['- none']
    open(f'{KB}/SKILL_UPDATES.md', 'w').write('\n'.join(su) + '\n')


if __name__ == '__main__':
    print(json.dumps(run(sys.argv[1]), indent=1))
