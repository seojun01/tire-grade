import contextlib
import glob
import io
import json
import os
import sys
import tempfile
import unittest

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
from build import build, load_raw  # noqa: E402
from match import display_name, match_all, parse_spec  # noqa: E402

RAW = os.path.join(ROOT, 'raw', 'snapshot-2026-12-28')  # raw/는 매주 바뀌므로 고정본을 쓴다


def slurp(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def read(out):
    return {n: json.loads(slurp(os.path.join(out, n + '.json')))
            for n in ('tires', 'meta', 'questions', 'shops', 'unmatched')}


def text_of(out):
    return ''.join(slurp(f) for f in glob.glob(os.path.join(out, '*.json')))


def row(model, spec, wet='2', fuel='3', maker='넥센타이어'):
    return {'DATA_REG_DT': '2026-12-08 12:00:51', 'WET_FURA_EXEMP_POWER_GRD': wet, 'RTAT_REGIS_GRD': fuel,
            'TIRE_SPEC': spec, 'ENTE_NM': maker, 'MODEL_PATT_TERM': model, 'PROD_NM': maker, 'TIRE_KIND': '승용차'}


def result(week, question, names, text='비밀 답변 원문'):
    return {'week_start': week, 'question': {'slug': question, 'text': question + '?'},
            'responses': [{'response_text': text,
                           'entities': [{'id': n, 'slug': 's-' + n, 'name': n} for n in names]}]}


class Parse(unittest.TestCase):
    def test_parse_spec(self):
        self.assertEqual(parse_spec('235/65R17 104H(19192)'),
                         {'size': '235/65R17', 'load': '104', 'speed': 'H', 'code': '19192'})
        self.assertEqual(parse_spec('225/45ZR17 91W(2284552)')['size'], '225/45R17')
        self.assertEqual(parse_spec('215/55 R17 94V(2386472)')['size'], '215/55R17')
        self.assertIsNone(parse_spec('규격 없음'))

    def test_parse_spec_variants(self):
        self.assertEqual(parse_spec('265/35ZR20 (95Y)'), {'size': '265/35R20', 'load': '95', 'speed': 'Y', 'code': ''})
        self.assertEqual(parse_spec('245/35R19 99(Y)(823V)')['code'], '823V')
        self.assertEqual(parse_spec('235/65R16C 121/119R(15241)')['load'], '121/119')
        self.assertEqual(parse_spec('295/80R22.5 152/148M')['size'], '295/80R22.5')
        self.assertEqual(parse_spec('295/30ZR  MO1  20 101Y')['size'], '295/30R20')
        self.assertEqual(parse_spec('265/40ZR MO121 105Y')['size'], '265/40R21')

    def test_parse_spec_codes(self):
        def code(tail):
            return parse_spec('235/55R19 101H' + tail)['code']
        for tail, want in [('(2302152(평택))', '2302152'), ('(2170102(곡성))', '2170102'),
                           ('(2167632[곡])', '2167632'), ('(1037498)(RFT)', '1037498'), ('( 1032883)', '1032883'),
                           ('(17570)', '17570'), ('(1F103)', '1F103'), ('(712T)', '712T'), ('(241141)', '241141'),
                           ('(W893)', 'W893'), ('(158871_GOE)', '158871_GOE'), ('(FTUJ01TX)', 'FTUJ01TX'),
                           ('(P7N1 K14C 0000)', 'P7N1 K14C 0000'),
                           ('(2230252,2365762,2365092)', '2230252,2365762,2365092'),
                           ('(1027790, 1025574(1025573))', '1027790, 1025574(1025573)')]:
            self.assertEqual(code(tail), want, tail)
        for tail in ['(101Y)', ' (Y)', '(해당없음)', '(RFT)', '(AOE)', '(OE)', '(AOE/RFT)', '(R01)', '(N0)', '(MO)',
                     '(AO)', '(XL)', '(VOL)', '(ENLITEN)', '(ENLITEN/MO)', '(* (BMW 마킹))']:
            self.assertEqual(code(tail), '', tail)


class Synthetic(unittest.TestCase):
    """raw/ 없이(CI) 도는 규칙 테스트."""

    def run_build(self, results, rows):
        with tempfile.TemporaryDirectory() as out:
            build(rows, results, [], out)
            return read(out), text_of(out)

    def test_merge_labels_new_and_unmatched(self):
        rows = [row('NPRIZ S', '205/55R16 91V(10001)', wet='1', fuel='4'),
                row('NPRIZS', '205/55R16 91V(10001)', wet='1', fuel='4'),  # 라벨 중복
                row('N PRIZ S', '205/55R16 91V(10002)', wet='4', fuel='2'),
                row('ROADIAN GTX', '235/65R17 104H(10003)')]
        results = [
            result('2026-12-20', 'q1', ['NPriz S', 'NPriz S', '없는 타이어']),
            result('2026-12-27', 'q1', ['엔프리즈 NPriz S', '로디안 GTX', '윈터 타이어X', '한국타이어']),
            result('2026-12-27', 'q-new', ['Michelin Pilot Sport 4'],
                   text='젖은 노면 제동력은 1등급, 에너지효율 2등급. 규격에 따라 등급이 다릅니다.'),
        ]
        data, text = self.run_build(results, rows + [row('PILOTSPORT4S', '225/40R19 93Y', maker='미쉐린타이어')])
        s, gtx = data['tires']
        self.assertEqual((s['name'], s['slug'], s['aliases'], s['mentions4w']),
                         ('넥센타이어 엔프리즈 S', 's-NPriz S', ['NPriz S', '엔프리즈 NPriz S'], 3))
        self.assertEqual(s['questions'], ['q1'])
        self.assertEqual([(l['code'], l['wet'], l['fuel']) for l in s['labels']], [('10001', 1, 4), ('10002', 4, 2)])
        self.assertEqual((s['newThisWeek'], gtx['newThisWeek']), (False, True))
        self.assertEqual({u['name']: u['reason'] for u in data['unmatched']},
                         {'없는 타이어': 'none', '윈터 타이어X': 'winter', 'Michelin Pilot Sport 4': 'none'})
        stats = data['meta']['stats']
        self.assertEqual((stats['families'], stats['splitFamilies'], stats['sizes'], stats['splitSizes']), (2, 1, 2, 1))
        self.assertEqual((stats['fuelGoodWetBad'], stats['wetGoodFuelBad']), (1, 1))
        self.assertEqual(stats['commonSizes'][0], {'size': '205/55R16', 'top': 20, 'missing': 1})
        self.assertEqual((data['meta']['weekStart'], data['meta']['weeks'], data['meta']['kecoDate']),
                         ('2026-12-27', ['2026-12-20', '2026-12-27'], '2026-12-08'))
        q = next(q for q in data['questions'] if q['slug'] == 'q-new')
        self.assertEqual((q['answers'], q['wetWord'], q['wetGrade'], q['fuelGrade'], q['sizeVaries']), (1, 1, 1, 1, 1))
        self.assertEqual(data['shops'], [])
        self.assertNotIn('response_text', text)
        self.assertNotIn('비밀 답변', text)
        self.assertNotIn('규격에 따라', text)

    def test_counts_rows_with_unreadable_size(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            data, _ = self.run_build([result('2026-12-27', 'q1', ['NPriz S', '엔프리즈 NPriz S'])],
                                     [row('NPRIZ S', '규격 없음'), row('NPRIZ S', '205/55R16 91V')])
        self.assertEqual(len(data['tires'][0]['labels']), 1)
        self.assertIn('1행', err.getvalue())

    def test_drops_rows_with_grades_outside_1_to_4(self):
        err = io.StringIO()
        rows = [row('NPRIZ S', '205/55R16 91V'), row('NPRIZ S', '205/55R16 94V', wet='5'),
                row('NPRIZ S', '225/45R17 91W', fuel='0'), row('NPRIZ S', '225/45R18 91W', wet=''),
                row('NPRIZ S', '225/45R19 91W', fuel=None), row('ROADIAN GTX', '235/65R17 104H', wet='5')]
        with contextlib.redirect_stderr(err):
            data, _ = self.run_build([result('2026-12-27', 'q1', ['NPriz S', '로디안 GTX'])], rows)
        self.assertEqual([(t['name'], [(l['load'], l['wet'], l['fuel']) for l in t['labels']]) for t in data['tires']],
                         [('넥센타이어 엔프리즈 S', [('91', 2, 3)])])
        self.assertEqual([(u['name'], u['reason']) for u in data['unmatched']], [('로디안 GTX', 'none')])
        self.assertIn('등급이 1~4가 아니어서 뺀 공단 자료: 5행', err.getvalue())

    def test_new_question_is_not_new_tire_and_window_is_4_weeks(self):
        weeks = ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20']
        results = [result(w, 'q1', ['NPriz S']) for w in weeks]
        results += [result('2026-12-27', 'q1', ['NPriz S']), result('2026-12-27', 'q-new', ['로디안 GTX']),
                    {'error': 'not found', 'code': 404}]
        data, _ = self.run_build(results, [row('NPRIZ S', '205/55R16 91V'), row('ROADIAN GTX', '235/65R17 104H')])
        self.assertEqual(data['meta']['weeks'], weeks[1:] + ['2026-12-27'])
        self.assertEqual({t['name']: (t['mentions4w'], t['newThisWeek']) for t in data['tires']},
                         {'넥센타이어 엔프리즈 S': (4, False), '넥센타이어 로디안 GTX': (1, False)})


@unittest.skipUnless(os.path.isdir(RAW), '고정본 없음')
class SavedData(unittest.TestCase):
    """2026-12-28 고정본 기준."""

    @classmethod
    def setUpClass(cls):
        rows, results = load_raw(RAW)
        cls.matched = match_all(rows, results)
        cls.answers = [r['response_text'] for d in results for r in d.get('responses', [])]
        with tempfile.TemporaryDirectory() as out:
            build(rows, results, [], out)
            cls.data = read(out)
            cls.text = text_of(out)
            cls.bytes = sum(os.path.getsize(f) for f in glob.glob(os.path.join(out, '*.json')))

    def keco_models(self, name):
        return [r['MODEL_PATT_TERM'] for m in self.matched if m['name'] == name for r in m['rows']]

    def test_saved_data(self):
        stats = self.data['meta']['stats']
        self.assertEqual((stats['families'], stats['splitFamilies']), (90, 41))
        self.assertEqual((stats['sizes'], stats['splitSizes']), (3557, 351))
        gtx = next(t for t in self.data['tires'] if t['name'] == '넥센타이어 로디안 GTX')
        self.assertEqual({l['wet'] for l in gtx['labels'] if l['size'] == '235/65R17'}, {2, 3, 4})

    def test_every_matched_row_parses(self):
        self.assertEqual([r['TIRE_SPEC'] for m in self.matched for r in m['rows'] if not parse_spec(r['TIRE_SPEC'])], [])

    def test_no_false_match(self):
        self.assertNotIn('Goodyear Vector All Season 4', [m['name'] for m in self.matched if m['rows']])
        models = self.keco_models('Michelin Pilot Sport 4 SUV')
        self.assertTrue(models)
        self.assertTrue(all('PILOT SPORT 4 SUV' in m for m in models))

    def test_questions(self):
        q = self.data['questions']
        self.assertEqual(len(q), 7)
        self.assertNotIn('car-wheel-brands', [x['slug'] for x in q])
        self.assertEqual(tuple(sum(x[k] for x in q) for k in ('answers', 'wetWord', 'wetGrade', 'fuelGrade', 'sizeVaries')),
                         (150, 61, 6, 7, 0))

    def test_slugs_and_size(self):
        slugs = [t['slug'] for t in self.data['tires']]
        self.assertEqual(len(slugs), len(set(slugs)))
        self.assertLessEqual(self.bytes, 3_000_000)

    def test_no_raw_answers(self):
        self.assertNotIn('response_text', self.text)
        # 따옴표와 줄바꿈은 JSON에서 이스케이프되므로 같은 꼴로 비교한다
        self.assertFalse([a for a in self.answers if json.dumps(a[:30], ensure_ascii=False)[1:-1] in self.text])


class DisplayName(unittest.TestCase):
    def test_korean_maker_first_and_model_code_kept(self):
        for name, maker, shown in (
                ('Hankook iON evo AS', '한국', '한국타이어 아이온 에보 AS'), ('금호 크루젠 (HP51)', '금호', '금호타이어 크루젠 HP51'),
                ('파일럿 스포츠 5 (Pilot Sport 5)', '미쉐린', '미쉐린 파일럿 스포츠 5'), ('BFGoodrich KO2', '미쉐린', 'BFGoodrich KO2'),
                ('콘티넨탈 - 컴포트콘택트 CC7', '콘티넨탈', '콘티넨탈 컴포트콘택트 CC7'), ('넥센타이어 로디안 GTX', '넥센', '넥센타이어 로디안 GTX')):
            self.assertEqual(display_name(name, maker), shown)

if __name__ == '__main__':
    unittest.main()
