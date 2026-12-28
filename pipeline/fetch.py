"""두 수집기가 함께 쓰는 HTTP 요청. 파이썬 urllib은 맥에서 인증서 검증에 실패해 curl을 쓴다."""
import subprocess
from urllib.parse import quote_plus


def fetch(url, key, header=''):
    """(상태 코드, 본문)을 돌려준다. 연결에 실패하면 상태는 0이다. 본문에 키가 되돌아와도 지운다."""
    # 키가 프로세스 목록에 보이지 않게 표준 입력으로 준다. -q는 ~/.curlrc를 무시한다
    config = f'url = "{url}"\n' + (f'header = "{header}"\n' if header else '')
    done = subprocess.run(['curl', '-q', '-sS', '--connect-timeout', '10', '-m', '40', '-w', '\n%{http_code}', '-K', '-'],
                          input=config, capture_output=True, encoding='utf-8', errors='replace')
    body, _, status = done.stdout.rpartition('\n')
    if done.returncode:
        status, body = 0, done.stderr
    return int(status), body.replace(key, '***').replace(quote_plus(key), '***')
