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
MAX_FAILED = 2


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


class PageError(Exception):
    pass


def read_page(params, get):
    for attempt in range(RETRIES + 1):
        time.sleep(5 if attempt else 0.5)
        body = get(params)
        try:  # 제한 오류는 totalCount가 없는 XML로 온다
            data = json.loads(body)
            return int(data['response']['body']['totalCount']), list(items(data))
        except (ValueError, KeyError, TypeError):
            pass
    raise PageError(f'공단 API 실패 {params}: {body[:300]}')


def read_query(query, get):
    got, total, page = {}, 1, 0
    while page * PER_PAGE < total:
        page += 1
        total, found = read_page({'pageNo': page, 'numOfRows': PER_PAGE, 'apiType': 'json', **query}, get)
        got.update((json.dumps(r, sort_keys=True), r) for r in found)  # 큰 결과는 같은 쪽을 되풀이해 준다
    if len(got) < total:  # 다시 받아도 같은 행이 빠지고 원본에 똑같은 행도 있어, 알리기만 한다
        print(f'공단 행 부족 {query} {len(got)}/{total}', file=sys.stderr, flush=True)
    return got


def collect(queries, get):
    """실패한 검색은 나머지를 다 받은 뒤 한 번 더 시도한다. 그래도 안 되면 빠진 채로 돌려주지 않고 ValueError를 낸다."""
    rows, failed = {}, []
    for n, query in enumerate(queries, 1):
        try:
            rows.update(read_query(query, get))
        except PageError as e:
            print(e, file=sys.stderr, flush=True)
            failed.append(query)
            if len(failed) > MAX_FAILED:  # 한도 초과나 전체 장애다
                raise ValueError(str(e))
        if n % 20 == 0 or n == len(queries):
            print(f'공단 {n}/{len(queries)} 검색어, {len(rows)}행', file=sys.stderr, flush=True)
    for query in failed:
        try:
            rows.update(read_query(query, get))
        except PageError as e:
            raise ValueError(str(e))
    return list(rows.values())
