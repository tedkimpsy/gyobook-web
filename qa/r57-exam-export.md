# 시험지 구간·벡터 원고·보호 출력 검수

사용자 원고나 네이티브 실행 파일을 수정하지 않는다. 아래 재현은 저장소 루트에서 실행한다. 출력 폴더는 검사 전용으로 따로 지정한다.

```sh
mkdir -p proof
node qa/r57-interleaves.mjs proof/base.gyo
node qa/r57-corpus.mjs /path/to/pristine-Web-R0.4.56 proof/corpus.json
# 독립 포트에서 server.mjs 실행 후 (Chrome/Playwright/Python, Typst, PyMuPDF, numpy 설치)
python qa/r57-exam-gui.py http://127.0.0.1:8818 proof proof/base.gyo
python qa/r57-source.py http://127.0.0.1:8818 proof
python qa/r57-publication.py http://127.0.0.1:8818 proof
# Windows 전용, 실제 테스트 폴더에서 만들어 낸 배타적 잠금이며 하드웨어 테스트가 아님
python qa/r57-windows-cleanup.py proof
```

- 시험지 > 시험지 제목 및 설명 편집 > 현재 쪽 뒤에 추가에서 일반 설명 또는 교사용 안내 쪽을 넣는다. 중간 안내 쪽은 앞뒤 문항 구간을 분리하는 경계다. 편집/되돌리기/재열기 후에도 페이지의 역할은 유지된다. 학생용은 교사용 안내 쪽과 답안 역할을 포함하지 않으며, 정답지는 문항의 실제 쪽 번호를 가리킨다.
- 이 경로는 텍스트 안내 쪽을 지원한다. 그림·표나 검증되지 않은 문항 역할을 평문 안내로 처리하지 않는다. 예전 네이티브 단독 출력 도구는 새 복합 사례를 지원하지 않을 수 있다. 역할 분리가 검증된 웹 출력 경로를 사용한다.
- 벡터 원고는 .typ 안에서 텍스트와 경로를 각각 편집할 수 있다. 미지원 특수 메타데이터나 시험지 원본은 일반 원고로 열어 주지 않는다. `r57-corpus`의 판정 수와 실제 렌더링한 문서 수는 별도다.
- 300dpi 비교는 디지털 출력 검수이며 실물 인쇄 품질 판정이 아니다. QR/DRM 서비스가 아닌 PDF의 표준 열기 암호 및 권한을 확인한다. 테스트용 열기 암호를 저장하지 않는다.
