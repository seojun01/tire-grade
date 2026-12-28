"""상가(상권)정보 API로 장착점의 위치를 찾는다. 같은 지역에서 이름이 같고 자리가 한 곳일 때만 인정한다."""
import json
import os
import re
import time
from urllib.parse import unquote, urlencode

from fetch import fetch

URL = 'https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInUpjong'
KINDS = ('G20201', 'G20202', 'S20301')  # 타이어 소매, 자동차 부품 소매, 자동차 정비소
PER_PAGE = 1000
RETRIES = 4
KEEP = ('bizesNm', 'brchNm', 'indsSclsCd', 'ctprvnNm', 'signguNm', 'adongNm', 'ldongNm', 'lon', 'lat')
GWANGJU = ('동구', '서구', '남구', '북구', '광산구')  # 자료에는 전남과 합쳐진 이름으로 들어 있다


def get(params):
    key = unquote(os.environ['DATA_GO_KR_KEY'])
    return fetch(f'{URL}?{urlencode({"serviceKey": key, "type": "json", **params})}', key)[1]


def collect(get):
    """전국의 타이어 가게와 정비소. 끝내 받지 못하면 ValueError를 낸다."""
    rows = {}
    for kind in KINDS:
        total, page = 1, 0
        while page * PER_PAGE < total:
            page += 1
            for attempt in range(RETRIES + 1):
                time.sleep(3 if attempt else 0.2)
                try:
                    body = json.loads(get({'divId': 'indsSclsCd', 'key': kind, 'numOfRows': PER_PAGE, 'pageNo': page}))['body']
                    total, found = int(body['totalCount']), {r['bizesId']: {k: r[k] for k in KEEP} for r in body['items']}
                    break
                except (ValueError, KeyError, TypeError):
                    pass
            else:
                raise ValueError(f'상가정보 API 실패 {kind} {page}쪽')
            rows.update(found)
    return list(rows.values())


def norm(name):
    name = re.sub(r'주식회사|\(.*?\)|㈜|[^0-9a-z가-힣]', '', name.lower())
    name = name.replace('t스테이션', '티스테이션')
    return re.sub(r'^(한국타이어|금호타이어|넥센타이어)(?=티스테이션|타이어프로|타이어테크)', '', name)


def inside(row, region):
    if region == '광주광역시':
        return row['ctprvnNm'] in (region, '전남광주통합특별시') and row['signguNm'] in GWANGJU
    return row['ctprvnNm'] == region or row['signguNm'].startswith(region)


def locate(name, region, rows):
    """rows는 그 지역의 (다듬은 이름, 행) 목록. 확실하지 않으면 None."""
    wanted = norm(name)
    if len(wanted) < 3:
        return None
    hits = [r for key, r in rows if key == wanted]
    if wanted.endswith('점'):
        if not hits:  # "티스테이션 수원오목천점"과 "티스테이션 오목천점"처럼 지역 이름만 다른 경우
            cities = [re.sub(r'(특별자치[도시]|광역시|시|구)$', '', part) for part in region.split()]

            def bare(key):
                for city in cities:
                    key = key.replace(city, '', 1)
                return key
            if len(bare(wanted)) > 4:
                hits = [r for key, r in rows if key.endswith('점') and bare(key) == bare(wanted)]
    elif any(key.startswith(wanted) and key != wanted for key, _ in rows):
        return None  # 지점 이름 없이 체인 이름만 말했다
    if len({(round(r['lat'], 3), round(r['lon'], 3)) for r in hits}) != 1:
        return None
    r = hits[0]
    area = r['signguNm'] + r['adongNm'] + r['ldongNm']
    if any(town not in area for note in re.findall(r'\((.*?)\)', name) for town in re.findall(r'[가-힣]+(?:동|읍|면|구)\b', note)):
        return None  # "춘천타이어 (퇴계동)"인데 찾은 곳은 다른 동네다
    return {'lat': round(r['lat'], 5), 'lon': round(r['lon'], 5), 'dong': r['ldongNm'] or r['adongNm']}


def match(shops, stores):
    places = {}
    for region in shops:
        rows = [(norm(r['bizesNm'] + r['brchNm']), r) for r in stores if inside(r, region['regionName'])]
        found = {s['name']: locate(s['name'], region['regionName'], rows) for s in region['shops']}
        places[region['region']] = {name: place for name, place in found.items() if place}
    return places
