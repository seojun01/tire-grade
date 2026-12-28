"""한국에너지공단 타이어 효율 등급 API 수집."""
import json
import os
import sys
import time
from urllib.parse import unquote, urlencode

from fetch import fetch

URL = 'https://apis.data.go.kr/B553530/TIRE/TIRE_01_LIST'
PER_PAGE = 100
RETRIES = 5
PASSES = 3


def get(params):
    key = unquote(os.environ['DATA_GO_KR_KEY'])  # 포털은 이미 인코딩된 키도 준다
    return fetch(f'{URL}?{urlencode({"serviceKey": key, **params})}', key)[1]


def items(data):
    """결과가 0건이나 1건이면 items의 꼴이 달라지므로 깊이와 상관없이 행을 찾는다."""
    if isinstance(data, dict) and 'TIRE_SPEC' in data:
        yield data
    elif isinstance(data, (dict, list)):
        for value in data.values() if isinstance(data, dict) else data:
            yield from items(value)


def read_page(params, get):
    for attempt in range(RETRIES + 1):
        time.sleep(5 if attempt else 0.5)
        body = get(params)
        try:  # 제한 오류는 totalCount가 없는 XML로 온다
            data = json.loads(body)
            return int(data['response']['body']['totalCount']), list(items(data))
        except (ValueError, KeyError, TypeError):
            pass
    raise SystemExit(f'공단 API 실패 {params}: {body[:300]}')


def collect(queries, get):
    rows, calls = {}, 0
    for n, query in enumerate(queries, 1):
        got = {}
        for _ in range(PASSES):  # 큰 결과는 같은 쪽을 되풀이하며 일부 행을 빠뜨려, 모자라면 다시 받아 합친다
            total, page = 1, 0
            while page * PER_PAGE < total:
                page += 1
                total, found = read_page({'pageNo': page, 'numOfRows': PER_PAGE, 'apiType': 'json', **query}, get)
                calls += 1
                got.update((json.dumps(r, sort_keys=True), r) for r in found)
            if len(got) >= total:
                break
        else:  # 원본에 똑같은 행이 있기도 해서 멈추지는 않는다
            print(f'공단 행 부족 {query} {len(got)}/{total}', file=sys.stderr, flush=True)
        rows.update(got)
        if n % 20 == 0 or n == len(queries):
            print(f'공단 {n}/{len(queries)} 검색어, {calls}쪽, {len(rows)}행', file=sys.stderr, flush=True)
    return list(rows.values())
