import json
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import places


def store(name, branch='', lat=37.0, city='수원시 팔달구', province='경기도'):
    return {'bizesNm': name, 'brchNm': branch, 'indsSclsCd': 'G20201', 'ctprvnNm': province, 'signguNm': city,
            'adongNm': '', 'ldongNm': '인계동', 'lon': 127.0, 'lat': lat}


def found(name, *stores, region='수원시'):
    shops = [{'region': 'x', 'regionName': region, 'shops': [{'name': name}]}]
    return places.match(shops, stores)['x'].get(name)


class MatchTest(unittest.TestCase):
    def test_same_name(self):
        self.assertEqual(found('더타이어샵 인계점', store('더타이어샵', '인계점')), {'lat': 37.0, 'lon': 127.0, 'dong': '인계동'})
        self.assertTrue(found('티스테이션 인계점', store('한국타이어T스테이션인계점')))
        self.assertTrue(found('티스테이션 수원인계점', store('티스테이션', '인계점')))

    def test_unsure_is_left_out(self):
        self.assertIsNone(found('공임나라', store('공임나라'), store('공임나라인계점')))  # 어느 지점인지 모른다
        self.assertIsNone(found('진모터스', store('진모터스'), store('진모터스', lat=37.2)))  # 같은 이름이 두 곳
        self.assertIsNone(found('티스테이션 인계점', store('티스테이션', '매탄점')))
        self.assertIsNone(found('티스테이션 인계점', store('티스테이션', '인계점', city='부천시')))

    def test_town_in_brackets(self):
        self.assertTrue(found('우리타이어 (인계동)', store('우리타이어')))
        self.assertIsNone(found('우리타이어 (매탄동)', store('우리타이어')))

    def test_merged_gwangju(self):
        merged = '전남광주통합특별시'
        self.assertTrue(found('타이어프로 송정점', store('타이어프로송정점', city='광산구', province=merged), region='광주광역시'))
        self.assertIsNone(found('타이어프로 송정점', store('타이어프로송정점', city='나주시', province=merged), region='광주광역시'))


class CollectTest(unittest.TestCase):
    @mock.patch('places.time.sleep')
    def test_pages_and_failure(self, _):
        def get(params):
            row = {**store('가게'), 'bizesId': f"{params['key']}{params['pageNo']}"}
            return json.dumps({'body': {'totalCount': 1500, 'items': [row]}})
        self.assertEqual(len(places.collect(get)), 6)
        with self.assertRaises(ValueError):
            places.collect(lambda params: '<xml/>')


if __name__ == '__main__':
    unittest.main()
