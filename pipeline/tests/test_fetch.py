import contextlib
import gzip
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import build  # noqa: E402
import genrank  # noqa: E402
import keco  # noqa: E402
from build import guard  # noqa: E402

LIMITED = ('<OpenAPI_ServiceResponse><cmmMsgHeader><returnAuthMsg>'
           'LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR</returnAuthMsg></cmmMsgHeader></OpenAPI_ServiceResponse>')


def tires(labels):
    return [{'labels': [{}] * (labels - 10)}, {'labels': [{}] * 10}]


def keco_body(total, codes):
    items = [{'TIRE_SPEC': f'205/55R16 91V({c})', 'MODEL_PATT_TERM': 'HP71'} for c in codes]
    return json.dumps({'response': {'body': {'totalCount': str(total), 'items': {'item': items}}}})


def curl_says(body, status=200):
    return mock.patch('subprocess.run', return_value=subprocess.CompletedProcess([], 0, f'{body}\n{status}', ''))


def answers(slug, week, *entities):
    return {'week_start': week, 'question': {'slug': slug, 'text': '?'},
            'responses': [{'response_text': '원문', 'entities': [{'id': n, 'slug': 's-' + n, 'name': n} for n in names]}
                          for names in entities]}


class Fetch(unittest.TestCase):
    def setUp(self):
        sleep = mock.patch('time.sleep')
        self.sleep = sleep.start()
        self.addCleanup(sleep.stop)
        self.err = io.StringIO()
        quiet = contextlib.redirect_stderr(self.err)
        quiet.__enter__()
        self.addCleanup(quiet.__exit__, None, None, None)

    def test_guard_stops_on_shrink(self):
        with self.assertRaises(SystemExit):
            guard(tires(labels=100), tires(labels=94))
        guard(tires(labels=100), tires(labels=95))

    def test_guard_stops_when_regions_shrink(self):
        same = tires(labels=100)
        with self.assertRaises(SystemExit):
            guard(same, same, [{}] * 47, [{}] * 44)
        guard(same, same, [{}] * 47, [{}] * 45)

    def run_main(self, fetch, codes, regions, keco_down=False):
        """저장된 라벨 2개·지역 2곳에서 시작해 main을 돌리고 (멈췄는가, 전 파일들, 뒤 파일들)을 준다."""
        with tempfile.TemporaryDirectory() as root:
            raw, out = os.path.join(root, 'raw'), os.path.join(root, 'src', 'data')
            os.makedirs(os.path.join(raw, 'genrank'))
            os.makedirs(out)

            def rows(codes):
                return [{'DATA_REG_DT': '2026-12-08', 'WET_FURA_EXEMP_POWER_GRD': '2', 'RTAT_REGIS_GRD': '3',
                         'TIRE_SPEC': f'205/55R16 91V({c})', 'MODEL_PATT_TERM': 'NPRIZ S', 'PROD_NM': '넥센타이어'}
                        for c in codes]
            results, shops = [answers('q1', '2026-12-27', ['NPriz S'])], [{'region': n} for n in range(regions)]
            build.build(rows([10001, 10002]), results, [{'region': 0}, {'region': 1}], out)

            def files():
                return {n: open(os.path.join(out, n), encoding='utf-8').read() for n in os.listdir(out) if not n.endswith('.gz')}
            before, stopped = files(), False
            if keco_down == 'saved':
                with gzip.open(os.path.join(out, build.SAVED_KECO), 'wt', encoding='utf-8') as f:
                    json.dump(rows(codes), f)
            if not fetch:  # 실패한 수집이 raw/에 남긴 자료
                for name, data in (('keco_rows', rows(codes)), ('shops', shops), ('genrank/2026-12-27.q1', results[0])):
                    with open(os.path.join(raw, name + '.json'), 'w', encoding='utf-8') as f:
                        json.dump(data, f)
            with mock.patch.dict(os.environ, {'DATA_GO_KR_KEY': 'K', 'GENRANK_API_KEY': 'K'}), \
                    mock.patch('keco.collect', **({'side_effect': ValueError('공단 API 실패')} if keco_down else {'return_value': rows(codes)})), \
                    mock.patch('genrank.collect', return_value=(results, shops)), \
                    mock.patch('places.collect', side_effect=ValueError('상가정보 없음')), \
                    contextlib.redirect_stdout(io.StringIO()):
                try:
                    build.main(fetch, root)
                except SystemExit:
                    stopped = True
            return stopped, before, files()

    def test_failing_guard_leaves_data_unchanged(self):
        for fetch in (True, False):
            for codes, regions in (([10001], 2), ([10001, 10002], 1)):
                with self.subTest(fetch=fetch, codes=codes, regions=regions):
                    stopped, before, after = self.run_main(fetch, codes, regions)
                    self.assertTrue(stopped)
                    self.assertEqual(before, after)

    def test_passing_guard_updates_data(self):
        stopped, before, after = self.run_main(True, [10001, 10002, 10003], 3)
        self.assertFalse(stopped)
        self.assertIn('10003', after['tires.json'])
        self.assertEqual(len(json.loads(after['shops.json'])), 3)

    def test_keco_down_uses_saved_rows(self):
        stopped, _, after = self.run_main(True, [10001, 10002, 10003], 3, keco_down='saved')
        self.assertFalse(stopped)
        self.assertIn('10003', after['tires.json'])  # 저장해 둔 라벨
        self.assertTrue(json.loads(after['meta.json'])['kecoSaved'])  # 화면이 알릴 수 있게
        self.assertEqual(len(json.loads(after['shops.json'])), 3)  # 새로 받은 GenRank 답변

    def test_keco_down_without_saved_rows_stops(self):
        stopped, before, after = self.run_main(True, [10001, 10002], 2, keco_down=True)
        self.assertTrue(stopped)
        self.assertEqual(before, after)

    def test_keco_dedupes_repeated_pages(self):
        get = mock.Mock(return_value=keco_body(200, range(100)))
        self.assertEqual(len(keco.collect([{'q2': 'HP71'}], get)), 100)
        self.assertEqual([c.args[0]['pageNo'] for c in get.call_args_list], [1, 2])
        self.assertIn("{'q2': 'HP71'} 100/200", self.err.getvalue())  # 끝내 모자라면 알리기만 한다

    def test_keco_retries_rate_limit(self):
        get = mock.Mock(side_effect=[LIMITED, keco_body(18, range(18))])
        self.assertEqual(len(keco.collect([{'q2': 'HP71'}], get)), 18)
        self.sleep.assert_called_with(5)

    def test_keco_retries_failed_query_after_the_rest(self):
        seen = []

        def get(params):
            seen.append(params['q2'])
            return LIMITED if params['q2'] == 'A' and 'B' not in seen else keco_body(1, [0 if params['q2'] == 'A' else 1])
        self.assertEqual(len(keco.collect([{'q2': 'A'}, {'q2': 'B'}], get)), 2)
        self.assertEqual(seen, ['A'] * 6 + ['B', 'A'])

    def test_keco_stops_early_when_everything_fails(self):
        get = mock.Mock(return_value=LIMITED)
        with self.assertRaises(ValueError):
            keco.collect([{'q2': str(i)} for i in range(20)], get)
        self.assertEqual(get.call_count, 3 * 6)

    def test_keco_gives_up_after_second_round(self):
        get = mock.Mock(return_value=LIMITED)
        with self.assertRaises(ValueError) as e:
            keco.collect([{'q2': 'HP71'}], get)
        self.assertEqual(get.call_count, 12)
        self.assertIn('LIMITED_NUMBER', str(e.exception))

    def test_error_hides_key(self):
        with mock.patch.dict(os.environ, {'DATA_GO_KR_KEY': 'SECRET%2Bx', 'GENRANK_API_KEY': 'SECRET'}):
            with curl_says('bad key SECRET%2Bx SECRET+x') as run, self.assertRaises(ValueError) as e:
                keco.collect([{'q2': 'HP71'}], keco.get)
            self.assertNotIn('SECRET', str(e.exception))
            self.assertNotIn('SECRET', str(run.call_args.args))  # 명령줄이 아니라 표준 입력으로 준다
            self.assertIn('serviceKey=SECRET%2Bx&', run.call_args.kwargs['input'])
            with curl_says('bad key SECRET', 401), self.assertRaises(SystemExit) as e:
                genrank.get('/regions')
            self.assertNotIn('SECRET', str(e.exception))

    def test_genrank_get_status(self):
        with mock.patch.dict(os.environ, {'GENRANK_API_KEY': 'SECRET'}):
            with curl_says('{"code":"WEEK_NOT_MEASURED"}', 404):
                self.assertIsNone(genrank.get('/x'))
            with curl_says('{"a":1}'):
                self.assertEqual(genrank.get('/x'), {'a': 1})

    def test_genrank_collects_weeks_and_regions(self):
        def region(slug, key='services-auto-tires', published=True):
            return {'slug': slug, 'name_ko': slug + '시', 'leaves': [{'key': key, 'published': published}]}
        first, late = genrank.QUESTIONS[:2]
        pages = {
            f'/questions/{first}/results?language=ko': answers(first, '2026-12-27', ['가']),
            f'/questions/{first}/results?language=ko&week=2026-12-20': answers(first, '2026-12-20', ['가']),
            # 이번 주에 재지 않은 질문은 최신이 지난주다. 두 번 세면 안 된다
            f'/questions/{late}/results?language=ko': answers(late, '2026-12-20', ['나']),
            f'/questions/{late}/results?language=ko&week=2026-12-20': answers(late, '2026-12-20', ['나']),
            '/regions?language=ko': {'regions': [region('busan'), region('late'), region('old'), region('gone'),
                                                 region('hidden', published=False), region('cafe', 'places-cafes')]},
            '/questions/services-auto-tires--busan/results?language=ko':
                answers('services-auto-tires--busan', '2026-12-27', ['가게', '정비소', '가게'], ['정비소']),
            '/questions/services-auto-tires--late/results?language=ko':  # 한 주 늦은 지역은 제 주를 달고 남는다
                answers('services-auto-tires--late', '2026-12-20', ['가게']),
            '/questions/services-auto-tires--old/results?language=ko':
                answers('services-auto-tires--old', '2026-12-13', ['가게']),
        }
        get = mock.Mock(side_effect=pages.get)
        results, shops = genrank.collect(get)
        self.assertEqual(sorted((d['week_start'], d['question']['slug']) for d in results),
                         sorted([('2026-12-27', first), ('2026-12-20', first), ('2026-12-20', late)]))
        late_shop = {'region': 'late', 'regionName': 'late시', 'questionSlug': 'services-auto-tires--late',
                     'weekStart': '2026-12-20', 'shops': [{'name': '가게', 'slug': 's-가게', 'mentions': 1}]}
        self.assertEqual(shops, [{
            'region': 'busan', 'regionName': 'busan시', 'questionSlug': 'services-auto-tires--busan',
            'weekStart': '2026-12-27', 'shops': [{'name': '정비소', 'slug': 's-정비소', 'mentions': 2},
                                                 {'name': '가게', 'slug': 's-가게', 'mentions': 1}]}, late_shop])
        self.assertEqual(get.call_count, 7 * 4 + 1 + 4)
        self.assertEqual(self.sleep.call_args_list, [mock.call(6.5)] * get.call_count)

    def test_genrank_stops_without_region_list(self):
        first = genrank.QUESTIONS[0]
        pages = {f'/questions/{first}/results?language=ko': answers(first, '2026-12-27', ['가'])}
        with self.assertRaises(SystemExit):
            genrank.collect(pages.get)


if __name__ == '__main__':
    unittest.main()
