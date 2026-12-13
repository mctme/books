# books

이해원의 공부 서재 — GitHub Pages로 제공되는 인터랙티브 교과서 모음.

- `/` — 서재 홈 (`index.html`)
- `/theater/` — **StageBooks · 연극 교과서** (5권 · 10챕터 · 실험실 5개 · 코스 3개)
- `/film/` — **CineBooks · 영화 교과서** (4권 · 12챕터 · 실험실 6개 · 코스 4개)
- `/curriculum/theater/` — **🎭 연극사 · 이론 · 연기 커리큘럼** (5파트 · 21모듈 · 읽기 84항목)
- `/curriculum/film/` — **🎬 영화사 · 이론 · 연기 커리큘럼** (5파트 · 20모듈 · 감상 80항목)

각 교과서는 외부 CDN·웹폰트·이미지 없이 동작하는 단일 HTML 파일이며,
해시 라우팅(`#/book/...`, `#/lab/...`, `#/course/...`)으로 서가·챕터·실험실·코스를 이동한다.

커리큘럼은 데이터 주도 구조다. `curriculum/data/theater.js` · `curriculum/data/film.js`의
`parts → modules → readings` 배열만 고치면 `curriculum/render.js`가 페이지를 그대로 다시 그린다.
진행률은 과목별 키(`curriculum.theater.v1`, `curriculum.film.v1`)로 브라우저에만 저장된다.

새 주제를 추가할 때는 주제 폴더에 `index.html`을 두고 루트 `index.html`의 카드에 링크를 추가한다.
