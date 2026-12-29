"""저장된 GenRank 응답과 공단 자료로 src/data/*.json 을 만든다. 답변 원문은 세기만 하고 쓰지 않는다."""
import glob
import gzip
import json
import os
import re
import shutil
import sys
import tempfile

import genrank
import keco
import places
from match import display_name, match_all, parse_spec, tire_results

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
COMMON_SIZES = ('205/55R16', '225/55R17', '235/55R19')
TOP = 20
ANSWER_TERMS = {
    'wetWord': r'젖은 ?노면|웨트 ?그립',
    'wetGrade': r'(젖은 ?노면|웨트 ?그립)[^\n.]{0,25}[1-5] ?등급',
    'fuelGrade': r'(에너지 ?(소비)?효율|회전 ?저항|연비)[^\n.]{0,15}[1-5] ?등급',
    'sizeVaries': r'(규격|사이즈|인치)(에 따라|마다|별로)[^\n.]{0,20}등급[^\n.]{0,10}(다르|다를|다릅|달라|상이)',
}


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def load_raw(raw):
    return (load(os.path.join(raw, 'keco_rows.json')),
            [load(p) for p in sorted(glob.glob(os.path.join(raw, 'genrank', '*.json')))])


def grades_of(row):
    grades = row['WET_FURA_EXEMP_POWER_GRD'], row['RTAT_REGIS_GRD']
    return tuple(map(int, grades)) if set(grades) <= {'1', '2', '3', '4'} else None


def labels_of(rows):
    labels = set()
    for r in rows:
        spec, grades = parse_spec(r['TIRE_SPEC']), grades_of(r)
        if spec and grades:
            labels.add((*spec.values(), *grades))
    return [dict(zip(('size', 'load', 'speed', 'code', 'wet', 'fuel'), v)) for v in sorted(labels)]


def build_tires(entries, latest, old_questions):
    families = {}
    for e in sorted(entries, key=lambda e: (-len(e['seen']), e['name'])):
        if e['rows']:
            families.setdefault((e['maker'], e['rule']), []).append(e)  # 첫 항목이 대표 이름

    tires = []
    for members in families.values():
        head = members[0]
        name = display_name(head['name'], head['maker'])
        seen = [s for e in members for s in e['seen']]
        # 질문 자체가 이번 주에 생겼으면 비교할 수 없으므로 새 타이어로 치지 않는다
        new = all(week == latest for week, _ in seen) and any(q in old_questions for _, q in seen)
        tires.append({
            'slug': head['slug'], 'name': name,
            'aliases': sorted({e['name'] for e in members} - {name}),
            'mentions4w': len(seen), 'newThisWeek': new,
            'questions': sorted({q for _, q in seen}),
            'labels': labels_of(head['rows']),
        })
    return sorted(tires, key=lambda t: (-t['mentions4w'], t['name']))


def build_stats(tires):
    sizes = split = 0
    split_families = 0
    for t in tires:
        wet = {}
        for label in t['labels']:
            wet.setdefault(label['size'], set()).add(label['wet'])
        n = sum(len(v) > 1 for v in wet.values())
        sizes += len(wet)
        split += n
        split_families += n > 0
    labels = [label for t in tires for label in t['labels']]
    return {
        'families': len(tires), 'splitFamilies': split_families, 'sizes': sizes, 'splitSizes': split,
        'commonSizes': [{'size': s, 'top': TOP,
                         'missing': sum(all(x['size'] != s for x in t['labels']) for t in tires[:TOP])}
                        for s in COMMON_SIZES],
        'fuelGoodWetBad': sum(x['fuel'] <= 2 and x['wet'] == 4 for x in labels),
        'wetGoodFuelBad': sum(x['wet'] <= 2 and x['fuel'] == 4 for x in labels),
    }


def build_questions(results):
    questions = {}
    for d in results:
        slug = d['question']['slug']
        q = questions.setdefault(slug, {'slug': slug, 'text': '', 'answers': 0, **dict.fromkeys(ANSWER_TERMS, 0)})
        q['text'] = d['question']['text']
        for response in d['responses']:
            q['answers'] += 1
            for key, pattern in ANSWER_TERMS.items():
                q[key] += bool(re.search(pattern, response['response_text']))
    return sorted(questions.values(), key=lambda q: q['slug'])


def build(rows, results, shops, out_dir, keco_saved=False):
    results = tire_results(results)
    weeks = sorted({d['week_start'] for d in results})[-4:]
    results = sorted((d for d in results if d['week_start'] in weeks), key=lambda d: d['week_start'])
    latest = weeks[-1]

    entries = match_all(rows, results)
    unreadable = {id(r) for e in entries for r in e['rows'] if not parse_spec(r['TIRE_SPEC'])}
    if unreadable:
        print(f'규격을 읽지 못해 뺀 공단 자료: {len(unreadable)}행', file=sys.stderr)
    ungraded = {id(r) for e in entries for r in e['rows'] if not grades_of(r)}
    if ungraded:
        print(f'등급이 1~4가 아니어서 뺀 공단 자료: {len(ungraded)}행', file=sys.stderr)
    for e in entries:
        if e['rows'] and not labels_of(e['rows']):  # 보여줄 등급이 하나도 없는 타이어
            e.update(rows=[], status='none')
    tires = build_tires(entries, latest, {d['question']['slug'] for d in results if d['week_start'] != latest})
    meta = {'weekStart': latest, 'weeks': weeks, 'kecoDate': max(r['DATA_REG_DT'] for r in rows)[:10],
            'stats': build_stats(tires), 'kecoSaved': keco_saved}
    unmatched = sorted(({'name': e['name'], 'slug': e['slug'], 'mentions4w': len(e['seen']), 'reason': e['status']}
                        for e in entries if e['status'] in ('winter', 'none')),
                       key=lambda u: (-u['mentions4w'], u['name']))

    os.makedirs(out_dir, exist_ok=True)
    for name, data in (('tires', tires), ('meta', meta), ('questions', build_questions(results)),
                       ('shops', shops), ('unmatched', unmatched)):
        with open(os.path.join(out_dir, name + '.json'), 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
    return meta


def guard(old_tires, new_tires, old_shops=(), new_shops=()):
    labels = [sum(len(t['labels']) for t in tires) for tires in (old_tires, new_tires)]
    for name, old, new in (('라벨', *labels), ('지역', len(old_shops), len(new_shops))):
        print(f'{name} 수 {old} -> {new}', file=sys.stderr)
        if new * 100 < old * 95:
            raise SystemExit(f'{name} 수가 이전의 95%보다 적어 멈춥니다: {old} -> {new}')


SAVED_KECO = 'keco_rows.json.gz'  # 마지막으로 끝까지 받은 공단 자료


def collect_raw(raw, out):
    def save(name, data):
        with open(os.path.join(raw, name), 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False)

    for name in ('DATA_GO_KR_KEY', 'GENRANK_API_KEY'):  # 몇 분 받은 뒤에 실패하지 않게 먼저 본다
        if not os.environ.get(name):
            raise SystemExit(f'환경 변수 {name}이(가) 없습니다')
    os.makedirs(os.path.join(raw, 'genrank'), exist_ok=True)
    keco_saved = False
    try:
        rows = keco.collect(load(os.path.join(os.path.dirname(__file__), 'queries.json')), keco.get)
    except ValueError as e:  # GitHub에서는 공단 서버에 연결되지 않는 날이 있다. AI 답변은 그래도 갱신한다
        saved = os.path.join(out, SAVED_KECO)
        if not os.path.exists(saved):
            raise SystemExit(str(e))
        print(f'{e}\n저장해 둔 공단 자료를 씁니다', file=sys.stderr)
        with gzip.open(saved, 'rt', encoding='utf-8') as f:
            rows = json.load(f)
        keco_saved = True
    save('keco_rows.json', rows)
    results, shops = genrank.collect(genrank.get)
    for d in results:
        save(os.path.join('genrank', f"{d['week_start']}.{d['question']['slug']}.json"), d)
    save('shops.json', shops)
    try:
        save('stores.json', places.collect(places.get))
    except ValueError as e:  # 위치는 없어도 되므로 이전 places.json을 그대로 쓴다
        print(e, file=sys.stderr)
    return keco_saved


def main(fetch, root=ROOT):
    """raw/로 src/data를 다시 만든다. fetch면 먼저 새로 받는다. 라벨이나 지역이 줄었으면 src/data를 그대로 두고 멈춘다."""
    raw, out = os.path.join(root, 'raw'), os.path.join(root, 'src', 'data')
    keco_saved = collect_raw(raw, out) if fetch else False
    shops = os.path.join(raw, 'shops.json')
    stores = os.path.join(raw, 'stores.json')
    with tempfile.TemporaryDirectory() as new:
        meta = build(*load_raw(raw), load(shops) if os.path.exists(shops) else [], new, keco_saved)
        guard(*(load(os.path.join(d, name + '.json')) for name in ('tires', 'shops') for d in (out, new)))
        if os.path.exists(stores):
            with open(os.path.join(new, 'places.json'), 'w', encoding='utf-8') as f:
                json.dump(places.match(load(os.path.join(new, 'shops.json')), load(stores)), f, ensure_ascii=False, separators=(',', ':'))
                f.write('\n')
        with open(os.path.join(new, SAVED_KECO), 'wb') as f:  # mtime=0: 자료가 같으면 파일도 같다
            f.write(gzip.compress(json.dumps(load_raw(raw)[0], ensure_ascii=False, separators=(',', ':')).encode(), mtime=0))
        for name in os.listdir(new):
            shutil.copyfile(os.path.join(new, name), os.path.join(out, name))
    print(json.dumps(meta, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main('--fetch' in sys.argv[1:])
