import contextlib
import io
import json
import os
import subprocess
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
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
        quiet = contextlib.redirect_stderr(io.StringIO())
        quiet.__enter__()
        self.addCleanup(quiet.__exit__, None, None, None)

    def test_guard_stops_on_shrink(self):
        with self.assertRaises(SystemExit):
            guard(tires(labels=100), tires(labels=94))
        guard(tires(labels=100), tires(labels=95))

    def test_keco_dedupes_repeated_pages(self):
        get = mock.Mock(return_value=keco_body(200, range(100)))
        self.assertEqual(len(keco.collect([{'q2': 'HP71'}], get)), 100)
        self.assertEqual([c.args[0]['pageNo'] for c in get.call_args_list], [1, 2])

    def test_keco_retries_rate_limit(self):
        get = mock.Mock(side_effect=[LIMITED, keco_body(18, range(18))])
        self.assertEqual(len(keco.collect([{'q2': 'HP71'}], get)), 18)
        self.sleep.assert_called_with(5)

    def test_keco_gives_up_after_five_retries(self):
        get = mock.Mock(return_value=LIMITED)
        with self.assertRaises(SystemExit) as e:
            keco.collect([{'q2': 'HP71'}], get)
        self.assertEqual(get.call_count, 6)
        self.assertIn('LIMITED_NUMBER', str(e.exception))

    def test_error_hides_key(self):
        with mock.patch.dict(os.environ, {'DATA_GO_KR_KEY': 'SECRET%2Bx', 'GENRANK_API_KEY': 'SECRET'}):
            with curl_says('bad key SECRET%2Bx SECRET+x') as run, self.assertRaises(SystemExit) as e:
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
            '/regions?language=ko': {'regions': [region('busan'), region('old'), region('gone'),
                                                 region('hidden', published=False), region('cafe', 'places-cafes')]},
            '/questions/services-auto-tires--busan/results?language=ko':
                answers('services-auto-tires--busan', '2026-12-27', ['가게', '정비소'], ['정비소']),
            '/questions/services-auto-tires--old/results?language=ko':
                answers('services-auto-tires--old', '2026-12-20', ['가게']),
        }
        get = mock.Mock(side_effect=pages.get)
        results, shops = genrank.collect(get)
        self.assertEqual(sorted((d['week_start'], d['question']['slug']) for d in results),
                         sorted([('2026-12-27', first), ('2026-12-20', first), ('2026-12-20', late)]))
        self.assertEqual(shops, [{
            'region': 'busan', 'regionName': 'busan시', 'questionSlug': 'services-auto-tires--busan',
            'weekStart': '2026-12-27', 'shops': [{'name': '정비소', 'slug': 's-정비소', 'mentions': 2},
                                                 {'name': '가게', 'slug': 's-가게', 'mentions': 1}]}])
        self.assertEqual(get.call_count, 7 * 4 + 1 + 3)
        self.assertEqual(self.sleep.call_args_list, [mock.call(6.5)] * get.call_count)


if __name__ == '__main__':
    unittest.main()
