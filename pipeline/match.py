"""GenRank 타이어 이름을 공단 모델명에 잇는 규칙과 규격 파서."""
import re

# GenRank 이름(소문자, 공백 제거) 규칙 :: 제조사 :: 공단 모델명(정규화) 규칙. 위에서부터 첫 일치.
RULES = [line.split(' :: ') for line in r'''
로디안gtxev :: 넥센 :: ROADIANGTXEV
로디안gtx :: 넥센 :: ROADIANGTX
슈프림ev|supremeev :: 넥센 :: NFERASUPREMEEV.*
슈프림s$ :: 넥센 :: NFERASUPREMES
슈프림suv :: 넥센 :: NFERASUPREMESUV
엔페라슈프림 :: 넥센 :: NFERASUPREME
npriz?s$ :: 넥센 :: NPRIZS
엔프리즈ah8 :: 넥센 :: NPRIZAH8
엔프리즈ah5 :: 넥센 :: NPRIZAH5
ru5 :: 넥센 :: NFERARU5
au7ev :: 넥센 :: NFERAAU7EV
au7 :: 넥센 :: NFERAAU7
au5 :: 넥센 :: NFERAAU5
(엔페라스포츠|nferasport)ev :: 넥센 :: NFERASPORTEV
프리머스as|primusas :: 넥센 :: NFERAPRIMUSAST1
cp521 :: 넥센 :: CP521
ta92$|마제스티x$ :: 금호 :: (MAJESTYXSOLUS)?TA92
ta91ev :: 금호 :: MAJESTY9.*EV.*TA91
마제스티9$|마제스티9솔루스ta91$ :: 금호 :: (MAJESTY9(SOLUS)?)?TA91
엣지 :: 금호 :: MAJESTYEDGESOLUSTA91\+
ta91suv :: 금호 :: MAJESTY9.*SUV.*TA91.*
ta51\+ :: 금호 :: SOLUSTA51\+
ta51$ :: 금호 :: (SOLUS)?TA51
ta21 :: 금호 :: (SOLUS)?TA21
ta31ev :: 금호 :: SOLUSEVTA31\+
ta31$ :: 금호 :: (SOLUS|SOLUSTA31)?TA31
hp71ev :: 금호 :: (CRUGENEVHP71(SUV)?|CRUGENHP71EV)
hp71 :: 금호 :: ([CG]RUGEN)?HP71
hp72|gtpro :: 금호 :: CRUGENGTPROHP72
hp51 :: 금호 :: (CRUGEN)?HP51
kl33 :: 금호 :: ([CG]RUGEN(PREMIUM)?)?KL33
ps72 :: 금호 :: ECSTASP(OR|RO)TPS72
vx51 :: 금호 :: ENNOVSUPERMILEVX51
va91|이노뷔프리미엄 :: 금호 :: ENNOVPREMIUMVA91
다이나프로hpxra44 :: 한국 :: .*RA44
다이나프로hpx :: 한국 :: DYNAPROHPXRA43
다이나프로hp3 :: 한국 :: DYNAPROHP3RA55
dynaprohp2|다이나프로hp2 :: 한국 :: DYNAPROHP2RA33
s2asx :: 한국 :: VENTUSS2ASXRH17
벤투스s2as :: 한국 :: VENTUSS2ASH462
벤투스(air|에어)s :: 한국 :: VENTUSAIRSH472
키너지stas :: 한국 :: KINERGYSTASH318
키너지ex :: 한국 :: KINERGYEXH308
kinergyxp :: 한국 :: KINERGYXPH446
ionevoassuv :: 한국 :: IONEVOASSUVIH01A
ionevoas :: 한국 :: IONEVOASI[HK]01A?
한국타이어ionevo$|^아이온에보$ :: 한국 :: IONEVOI[K]01A?
ionstassuv :: 한국 :: IONSTASSUVIH.*
ionstas :: 한국 :: IONSTASIH(61A?|71)
플렉스클라이밋suv :: 한국 :: IONFLEXCLIMATESUV.*
flexclimate :: 한국 :: IONFLEXCLIMATEIL01
s1evo3ev :: 한국 :: VENTUSS1EVO3EVK127E
노블2 :: 한국 :: VENTUSS1NOBLE2H452B?
^ventusevo$ :: 한국 :: VENTUSEVOK137A?
라우펜sfitas :: 한국 :: SFITASLH01
한국타이어icept?evo3|한국타이어i\*ceptevo3 :: 한국 :: WINTERICEPTEVO3W330
에보3x :: 한국 :: WINTERICEPTEVO3XW330A
^아이온아이셉트$|아이온아이셉트iw01 :: 한국 :: IONICEPTIW01
투어as :: 미쉐린 :: PRIMACYTOURAS
프라이머시as :: 미쉐린 :: PRIMACYAS
프라이머시suv\+ :: 미쉐린 :: PRIMACYSUV\+
프라이머시suv :: 미쉐린 :: PRIMACYSUV
프라이머시5suv :: 미쉐린 :: PRIMACY5SUV
프라이머시5에너지|primacy5energy :: 미쉐린 :: PRIMACY5ENERGY
프라이머시5$ :: 미쉐린 :: PRIMACY5
프라이머시4\+ :: 미쉐린 :: PRIMACY4\+
e-?프라이머시 :: 미쉐린 :: EPRIMACY
파일럿스포츠ev :: 미쉐린 :: PILOTSPORTEV
pilotsport4s$|파일럿스포츠4s$ :: 미쉐린 :: (MICHELIN)?PILOTSPORT4S
(파일럿스포츠|pilotsport)4suv :: 미쉐린 :: PILOTSPORT4SUV
파일럿스포츠5|^ps5$ :: 미쉐린 :: PILOTSPORT5
pilotsports5 :: 미쉐린 :: PILOTSPORTS5
파일럿스포츠올시즌4|pilotsportallseason4$ :: 미쉐린 :: PILOTSPORTALLSEASON4
에너지세이버as :: 미쉐린 :: ENERGYSAVERAS
래티튜드스포츠3 :: 미쉐린 :: LATITUDESPORT3
dws06 :: 콘티넨탈 :: EXTREMECONTACTDWS06PLUS
크로스컨?콘?택트rx :: 콘티넨탈 :: CROSSCONTACTRX
lx스포츠 :: 콘티넨탈 :: (CONTI)?CROSSCONTACTLXSPORT
lx25 :: 콘티넨탈 :: .*LX25
ecocontact6 :: 콘티넨탈 :: ECOCONTACT6
premiumcontact7 :: 콘티넨탈 :: PREMIUMCONTACT7
콘택트6 ?$|콘택트6$ :: 콘티넨탈 :: PREMIUMCONTACT6
mc7 :: 콘티넨탈 :: MAXCONTACTMC7
프로콘택트tx :: 콘티넨탈 :: PROCONTACTTX
procontactrx :: 콘티넨탈 :: PROCONTACTRX
cc7|컴포트컨택트7 :: 콘티넨탈 :: COMFORTCONTACTCC7
스포츠콘택트7 :: 콘티넨탈 :: SPORTCONTACT7
uc6ev|울트라콘택트6ev :: 콘티넨탈 :: ULTRACONTACTUC6EV
uc6 :: 콘티넨탈 :: ULTRACONTACTUC6
sf2 :: 피렐리 :: CINTURATOALLSEASONSF2
sf3 :: 피렐리 :: CINTURATOALLSEASONSF3
스콜피온버디 :: 피렐리 :: SCORPIONVERDE
pzeror :: 피렐리 :: PZEROR
pzeroelect :: 피렐리 :: PZEROELECT.*
p7asplus3 :: 피렐리 :: P7ASPLUS3
quiettrack :: 브리지스톤 :: TURANZAQUIETTRACK
potenzasport :: 브리지스톤 :: POTENZASPORT
피네스 :: 굿이어 :: ASSURANCEFINESSE
맥스가드suv :: 굿이어 :: ASSURANCEMAXGUARDSUV
electricdrivegt :: 굿이어 :: ELECTRICDRIVEGT
ko2 :: 미쉐린 :: ALLTERRAINTAKO2
슈퍼레인지x :: GREENTRAC :: SUPERANGEX
티콘 :: 사일룬 :: ATREZZOTCON
데스티네이션le3 :: 파이어 :: DESTINATIONLE3
'''.strip().split('\n')]

WINTER = r'윈터|winter|알핀|alpin|x-?ice|x-아이스|아이스|스노|snow|hakka|blizzak|블리작|viking|바이킹|윈가드|winguard|아이셉트|i\*?cept|소토제로|크로스 ?클라이밋|crossclimate|cc3|포시즌|4시즌|4seasons|all season 4 *$|올시즌콘택트|콘티시즌|웨더|weather|4s|vector|flexclimate|플렉스클라이밋|sf[23]|dm-v2|iz2a|all season sf|nokian'
# 모델이 아닌 이름(제조사·시리즈·매장)
SERIES = r'시리즈|계열|^(한국타이어|금호타이어|넥센타이어|금호|콘티넨탈|미쉐린 타이어|pirelli|브리지스톤|costco|t-station|타이어픽|타이어프로|공임나라|코스트코 타이어 센터|렌트리|마이클|마일클|primacy|k-silent|하빌리드|프로콘택트|n프리즈|사일런\(sailun\)|아이온\(ion\)|한국타이어 아이온|한국타이어 라우펜 \(laufenn\)|금호타이어 ennov \(이노뷔\)|이노뷔 .*|마제스티 ev|한국타이어 모하비.*|한국 벤투스 s1|콘티넨탈 스포츠 콘택트|요코하마 지오랜더)$'

SPEC = re.compile(r'(\d{3})\s*/\s*(\d{2,3})\s*Z?R?F?\s*[RF]?\s*(?:(?:MO1|MO|N0|K1)\s*)?'  # MO1·N0·K1: 완성차 전용 표시
                  r'(\d{2}(?:\.5)?)(?:\s*(?:C|XL|LT)(?![A-Z]))*'
                  r'\s*(?:\(?\s*(\d{2,3}(?:/\d+)?)\s*\(?([A-Z]))?')


def parse_spec(text):
    t = text.upper()
    m = SPEC.search(t)
    if not m:
        return None
    width, aspect, rim, load, speed = m.groups()
    return {'size': f'{width}/{aspect}R{rim}', 'load': load or '', 'speed': speed or '',
            'code': product_code(t[m.end():])}


def product_code(tail):
    '''규격 뒤 괄호 가운데 마지막 상품코드. 마킹(RFT, R01, N0 …), 하중·속도(101Y), 해당없음은 코드가 아니다.'''
    tail = re.sub(r'[(\[][^()\[\]]*[가-힣][^()\[\]]*[)\]]', '', tail)  # (평택), [곡], (해당없음)
    for group in reversed(re.findall(r'\(((?:[^()]|\([^()]*\))*)\)', tail)):
        group = group.strip()
        # 코드는 네 글자 이상에 숫자가 둘 이상
        if len(group) >= 4 and len(re.findall(r'\d', group)) >= 2 and not re.fullmatch(r'[1-9]\d{1,2}(/\d+)?Y', group):
            return group
    return ''


def tire_results(results):
    '''타이어 질문의 응답만. 404 본문과 휠 브랜드 질문은 뺀다.'''
    return [d for d in results if 'responses' in d and d['question']['slug'] != 'car-wheel-brands']


def model_key(s):
    return re.sub(r'[^0-9A-Z+]', '', (s or '').upper().replace('²', '2'))


def name_forms(name):  # 괄호 안을 뺀 것, 포함한 것
    a = re.sub(r"[\s'’·\-]", '', name.lower())
    return [re.sub(r'\([^)]*\)', '', a), re.sub(r'[()]', '', a)]


MAKERS = {'한국': '한국타이어', '금호': '금호타이어', '넥센': '넥센타이어', 'GREENTRAC': '그린트랙', '파이어': '파이어스톤'}
MAKER_WORD = re.compile(r'^(한국타이어|한국|금호타이어|금호|넥센타이어|넥센|미쉐린|콘티넨탈|컨티넨탈|피렐리|브리지스톤|굿이어|사일룬|그린트랙|파이어스톤|'
                        r'hankook|kumho|nexen|michelin|continental|pirelli|bridgestone|goodyear|sailun|firestone)\s+[-\s]*', re.I)
# 영어로 온 모델명을 국내에서 쓰는 표기로 바꾼다
KOREAN = [(r'pilot sport', '파일럿 스포츠'), (r'primacy', '프라이머시'), (r'kinergy', '키너지'), (r'dynapro', '다이나프로'), (r'ventus', '벤투스'),
          (r'\bion\b', '아이온'), (r'\bevo(?=\d|\b)', '에보'), (r'flexclimate', '플렉스클라이밋'), (r'^i\*cept', '윈터 아이셉트'), (r'solus', '솔루스'),
          (r"n['’]?priz", '엔프리즈'), (r"n['’]fera", '엔페라'), (r'potenza sport', '포텐자 스포츠'), (r'quiettrack', '콰이어트트랙'),
          (r'ecocontact', '에코콘택트'), (r'procontact', '프로콘택트'), (r'컨택트', '콘택트'), (r'프로 콘택트', '프로콘택트'),
          (r'\benergy\b', '에너지'), (r'\bev\b', 'EV')]


def display_name(name, maker):
    '''화면에 쓰는 이름. 제조사를 한글로 앞에 붙이고, 괄호 속 영어 이름은 빼고 모델 코드(TA91)는 남긴다.'''
    if name.startswith('BFGoodrich'):  # 미쉐린이 만들지만 다른 브랜드다
        return name
    name = re.sub(r'\s*\(([^)]*)\)', lambda m: '' if re.search('[a-z]{2}', m[1]) else ' ' + m[1], name)
    name = MAKER_WORD.sub('', name)
    for pattern, korean in KOREAN:
        name = re.sub(pattern, korean, name, flags=re.I)
    return f'{MAKERS.get(maker, maker)} {name}'


def match_all(rows, results):
    '''GenRank entity마다 추천 기록(seen: (주, 질문))과 이어진 공단 행(rows)을 만든다.'''
    found = {}
    for d in sorted(tire_results(results), key=lambda d: d['week_start']):
        for response in d['responses']:
            for e in response['entities']:
                entry = found.setdefault(e['id'], {'seen': []})
                entry.update(name=e['name'], slug=e['slug'])  # 최신 주의 표기
                entry['seen'].append((d['week_start'], d['question']['slug']))

    keyed = [(model_key(r['MODEL_PATT_TERM']), r) for r in {tuple(sorted(r.items())): r for r in rows}.values()]
    for entry in found.values():
        name = entry['name'].lower()
        rule = next((r for r in RULES if any(re.search(r[0], x) for x in name_forms(name))), None)
        _, maker, pattern = rule or (None, None, None)
        # 파이어스톤은 공단 제조사명이 달라 모델명만 본다
        ms = [r for k, r in keyed
              if rule and (maker == '파이어' or maker in r['PROD_NM']) and re.fullmatch(pattern, k)]
        status = ('matched' if ms else 'series' if re.search(SERIES, name)
                  else 'winter' if re.search(WINTER, name) else 'none')
        entry.update(maker=maker, rule=pattern, rows=ms, status=status)
    return list(found.values())
