# 타이어 등급 비교 (작업 이름)

AI가 추천한 타이어를 내 규격으로 비교하는 모바일 웹입니다. 만드는 중입니다.

데이터 출처: GenRank.com, 한국에너지공단

## 데이터 갱신

GitHub Actions(`refresh.yml`)가 매주 월요일 09:00(한국 시간)에 데이터를 새로 받습니다. 저장소 비밀값 `GENRANK_API_KEY`와 `DATA_GO_KR_KEY`가 필요합니다.
직접 돌리려면 `.env.example`을 `.env`로 복사해 키를 채우고 아래 명령을 실행합니다. 15분쯤 걸리고, 공단 API 532쪽과 GenRank API 76건을 부릅니다(2026-12-28 기준).

```sh
set -a; . ./.env; set +a
python3 pipeline/build.py --fetch
```

라벨 수나 지역 수가 이전의 95%보다 적으면 `src/data`를 바꾸지 않고 멈춥니다.
