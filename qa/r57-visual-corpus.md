# 편집 가능한 Typst 원고: 신규 허용 서식 전체 실출력 검수

원고 내보내기 지원 판정과 PDF 컴파일 결과를 구분한다. R0.4.56 원본 및 사용자 문서에 쓰지 않고 포트와 증거 폴더를 분리한다. 실행 환경은 Python 3+PyMuPDF·NumPy·Pillow·Playwright, Chrome, Typst, Node이며, 필요하면 GYO_CHROME/GYO_TYPST를 지정한다. 아래 세 디렉터리는 **서로 다른 빈 폴더에서 시작**한다. 이미 같은 소스에서 얻은 결과만 중단 후 재개할 수 있다.

```sh
mkdir -p proof/fast proof/http proof/ui
node qa/r57-corpus.mjs /path/to/pristine-Web-R0.4.56 proof/corpus.json
node qa/r57-vector-manifest.mjs proof/corpus.json proof/fast/manifest.json
cp proof/fast/manifest.json proof/http/manifest.json
python qa/r57-vector-batch.py http://127.0.0.1:8818 proof/fast proof/fast/manifest.json
python qa/r57-vector-corpus.py http://127.0.0.1:8818 proof/fast --existing
python qa/r57-edit-roundtrip.py proof/fast
python qa/r57-vector-sheets.py proof/fast
python qa/r57-vector-corpus.py http://127.0.0.1:8818 proof/http
python qa/r57-ui-publish-source.py http://127.0.0.1:8818 proof/ui
```

- fast: 브라우저의 실제 교재공방 원고 생성기와 Pretendard를 사용해 원고를 개별 생성하고, 실제 Typst로 컴파일한다. 이미지 서식은 동봉할 자산도 생성한다. 브라우저는 서식마다 다시 실행하지 않는다.
- http: 매 서식별 실제 서버에 요청하여 ZIP 무결성을 검사하고, 안에 들어간 document.typ와 native-proof.pdf를 검증한다. 같은 API로 생성된 원고가 이미 있는 경우 재사용하므로 fast와 폴더를 공유하지 않는다.
- 공통: 300dpi PNG, 쪽 수·물리 크기, 한글 원문(공백·유니코드 정규화 후), 원본 벡터 시작점의 PDF 좌표를 비교한다. 시작점 거리는 PDF 좌표를 읽어 mm로 변환한 실측치다. 획·글리프 단위의 픽셀 동일성이나 실물 인쇄 검증을 뜻하지 않는다.
- 출력 원고를 직접 수정하고 재컴파일하는 시험에는 세로·가로 도해, 레이더 차트형, 사진을 포함한 세로·가로 워크시트 등 다섯 문서를 사용한다. 콘택트시트는 300dpi 원본의 내용을 빠르게 찾는 도구이며 PNG와 PDF도 보존한다.
- 시험지 18종은 일반 편집 원고로 허용하지 않는다. 원본 PDF의 보호 설정·숨김 정답을 제거하는 기능이 아니다.
