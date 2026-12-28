# 타이어 등급 비교 (작업 이름)

AI가 추천한 타이어를 내 규격으로 비교하는 모바일 웹입니다. 만드는 중입니다.

데이터 출처: GenRank.com, 한국에너지공단

## 빌드와 테스트

테스트가 `dist/`를 읽으므로 빌드를 먼저 합니다.

```sh
npm run build && npm test
```

페이지 주소와 공유 그림의 도메인은 `SITE_URL`, 없으면 Vercel이 주는 `VERCEL_PROJECT_PRODUCTION_URL`, 둘 다 없으면 `http://localhost:4321`을 씁니다.
공유 그림의 글꼴은 [Google Fonts의 Gowun Batang Bold](https://github.com/google/fonts/tree/main/ofl/gowunbatang)에서 한글과 라틴 글자만 남긴 것입니다(`src/assets/fonts`, SIL OFL 1.1).

## 데이터 갱신

GitHub Actions(`refresh.yml`)가 매주 월요일 09:00(한국 시간)에 데이터를 새로 받습니다. 저장소 비밀값 `GENRANK_API_KEY`와 `DATA_GO_KR_KEY`가 필요합니다.
직접 돌리려면 `.env.example`을 `.env`로 복사해 키를 채우고 아래 명령을 실행합니다. 15분쯤 걸리고, 공단 API 532쪽과 GenRank API 76건을 부릅니다(2026-12-28 기준).

```sh
set -a; . ./.env; set +a
python3 pipeline/build.py --fetch
```

라벨 수나 지역 수가 이전의 95%보다 적으면 `src/data`를 바꾸지 않고 멈춥니다.

차종별 규격(`src/data/cars.json`)은 자동으로 갱신되지 않습니다. 현대·기아 공식 취급설명서의 타이어 표를 보고 손으로 고치고, `source`에 그 주소를 적습니다.
