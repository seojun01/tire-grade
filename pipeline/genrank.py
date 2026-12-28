"""GenRank 타이어 질문(최근 4주)과 지역별 타이어 매장(최신 주) 수집."""
import json
import os
import sys
import time
from collections import Counter
from datetime import date, timedelta
from urllib.parse import quote

from fetch import fetch

URL = 'https://www.genrank.com/api/v2'
QUESTIONS = ('all-weather-car-tires', 'car-tires-ko', 'tires-offer-value-price-ko', 'tires-winter-driving-ko',
             'vehicles-tires-best-general', 'vehicles-tires-best-general-2', 'vehicles-tires-best-general-3')
REGIONAL = 'services-auto-tires'


def get(path):
    """JSON을 돌려준다. 404(그 주에 없는 질문)는 None."""
    key = os.environ['GENRANK_API_KEY']
    for wait in (30, 60, 0):
        status, body = fetch(URL + path, key, f'Authorization: Bearer {key}')
        if status == 200:
            return json.loads(body)
        if status == 404:
            return None
        if status and status != 429 and status < 500:
            break
        time.sleep(wait)
    raise SystemExit(f'GenRank API 실패 {path}: {status} {body[:300]}')


def collect(get):
    calls = 0

    def call(path):
        nonlocal calls
        time.sleep(6.5)  # 하루 100건, 분당 10건 한도
        calls += 1
        if calls % 10 == 0:
            print(f'GenRank {calls}건째', file=sys.stderr, flush=True)
        return get(path)

    found = {}

    def add(slug, week=''):
        data = call(f'/questions/{slug}/results?language=ko{week}')
        if data:
            found[data['week_start'], slug] = data

    for slug in QUESTIONS:
        add(slug)
    if not found:
        raise SystemExit('GenRank 타이어 질문 결과가 하나도 없습니다')
    latest = max(week for week, _ in found)
    for back in (1, 2, 3):
        week = date.fromisoformat(latest) - timedelta(weeks=back)
        for slug in QUESTIONS:
            add(slug, f'&week={week}')

    regions = call('/regions?language=ko')
    if not regions:
        raise SystemExit('GenRank 지역 목록을 받지 못했습니다')
    # 타이어 질문이 먼저 새 주로 넘어갈 수 있어 한 주 늦은 지역까지는 남긴다
    oldest = str(date.fromisoformat(latest) - timedelta(weeks=1))
    shops = []
    for region in regions['regions']:
        if not any(leaf['key'] == REGIONAL and leaf['published'] for leaf in region['leaves']):
            continue
        slug = f'{REGIONAL}--{region["slug"]}'
        data = call(f'/questions/{quote(slug)}/results?language=ko')
        if not data or data['week_start'] < oldest:
            continue
        # 언급 수는 그 주에 그 매장을 말한 AI 답변의 수
        mentions = Counter(shop for r in data['responses'] for shop in {(e['name'], e['slug']) for e in r['entities']})
        shops.append({'region': region['slug'], 'regionName': region['name_ko'], 'questionSlug': slug,
                      'weekStart': data['week_start'],
                      'shops': [{'name': name, 'slug': shop, 'mentions': n}
                                for (name, shop), n in sorted(mentions.items(), key=lambda m: (-m[1], m[0]))]})
    return list(found.values()), shops
