# ColabNote

로컬에서 실행하고 Colab 형식으로 공유하는 연구 노트 — 웹 프로토타입

연구실에서 분석 노트북을 지도교수님과 주고받을 때, 로컬 작업과 Colab 검토 사이의 단절을 줄이려는 앱입니다. Colab과 비슷한 셀 화면에서 Python을 실행하고, 표준 `.ipynb`로 저장한 뒤, 지도교수님이 Google Colab에서 다시 실행할 수 있는지 미리 점검합니다.

연세대학교 「생성형AI를이용한서비스UX디자인」 개인 앱 기획 과제를 Google AI Studio(Build)로 구현했습니다.

![시작 화면](docs/01_start.png)

## 기능
- **시작 화면**: 새 노트, `.ipynb` 열기, 예제 노트북, 최근 작업(브라우저 저장)
- **노트북 편집·실행**: 코드·텍스트 셀 추가·수정·이동·삭제. [Pyodide](https://pyodide.org)로 브라우저 안에서 Python(numpy·pandas·matplotlib)을 실행하고 표·그래프·오류를 셀 아래에 표시
- **.ipynb 저장**: nbformat 4.5 표준, 출력 포함 여부 선택
- **업로드 전 확인**: 개인정보·데이터 경로·패키지 버전 체크 3개를 모두 해야 진행. `.ipynb`를 내려받고 Colab 열기 안내
- **재실행 점검**: 로컬 절대 경로, `!pip` 설치, `google.colab` 임포트, 데이터 파일 읽기, GPU 사용을 검사해 셀 번호와 고칠 방법 표시

![편집과 실행](docs/04_editor_graph.png)
![업로드 전 확인](docs/06_upload_checked.png)

## 실행

온라인 데모: https://tig3rpassion.github.io/ColabNote/
```bash
npm install --legacy-peer-deps
npm run dev   # http://localhost:3000
```
API 키는 필요 없습니다. AI 기능은 초기 범위에서 제외했습니다. 예제 노트북은 `examples/`에 있습니다(가상 데이터 30명).

## 다음 버전
- 데스크톱 앱과 로컬 Jupyter 커널 연결
- Google 계정 연결과 Drive API 업로드(현재는 다운로드 후 Colab에 직접 올림)
- 오른쪽 사이드바 AI 채팅(ChatGPT·Claude 공식 연동 검토)

모든 노트북 데이터는 브라우저 localStorage에만 저장되며 서버로 전송되지 않습니다.
