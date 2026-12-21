# 시니어 라이프 뉴스 · 민성기 연구소장 Mac

macOS에 Node.js 22 이상과 Codex CLI를 준비한다. 관리자 비밀번호는 Mac에 전달하지 않는다.

1. node SeniorLife-Director.mjs install 을 실행한다. CLI가 PATH에 없으면 마지막에 codex 실행 파일의 절대 경로를 인수로 추가한다.
2. 관리자가 https://seniorlifenews.co.kr/admin 의 기사 관리 센터 위 브라우저 없는 기사 API 연결에서 연결 요청 확인을 누른다. Mac의 24시간 한정 ID와 전용 권한을 대조하고 해당 ID를 입력한 뒤 연구소장 전용 연결 승인을 누른다. 만료 시 install을 재실행한다.
3. node SeniorLife-Director.mjs status 로 확인한다. Codex 재시작 후 senior-life-director의 news_categories와 lab_list를 호출한다. 기존 senior-life-news와 혼동하지 않는다.
4. 공개 가능한 파일만 ~/SeniorLife-Upload 에 복사한다. 파일명만 넘긴다. news_upload는 JPG/PNG/WebP, lab_pdf는 PDF를 공개 저장소에 올린다. 각 10MiB까지 지원한다. 초안 시점에도 첨부 URL은 공개다.
5. 뉴스는 news_search → news_draft → news_images → news_read → news_publish 순서로 진행한다. 수정은 news_edit와 news_images, 삭제는 news_archive, 복원은 news_restore이다. 최신 content_hash를 expected_hash로 쓰며 발행 지시가 있을 때만 공개한다. news_delete는 보관한 글의 주소 확인과 별도 삭제 권한이 필요하다. 원본 미디어는 보존한다.
6. 연구소는 lab_list → lab_save → lab_read → lab_publish 순서로 진행한다. section은 research, insight, home, about, contact이다. slug는 전 섹션에서 고유하다. 본문은 빈 줄로 문단을 나누고 ## 로 소제목을 쓴다. 대표 사진은 hero, 본문 사진은 images 배열과 after로 위치를 정한다. PDF는 pdf 필드에 URL을 넣는다. 수정은 lab_save에 최신 revision과 변경할 fields만 전송한다. images는 전체 배열을 교체한다. 공개 글 수정은 confirm_live가 필요하다. lab_archive, lab_restore, lab_delete는 보관, 초안 복원, 영구 삭제다. 삭제된 주소는 재사용하지 않는다.
7. 검수 기록에는 사실, 인용, 문체, 제목, 저작권, 검색 정보, 사진, 민감한 조언에 대한 실제 점검 근거를 적는다. 허위 출처나 인터뷰를 만들지 않는다. 등록 후 공개 주소와 작성자, 사진, PDF를 확인한다. 배너·알림은 notice_list, notice_save, notice_delete를 사용한다.
8. 연결 해제는 관리자 화면에서 한다. 영구 삭제 권한은 기본 꺼짐이다. 새로 만든 전용 연결은 같은 승인 관리자 소유 자동화 기사, 연구소 게시물, 뉴스 홈 알림·배너를 관리한다. 기존 기사 작성자는 보존한다. 비공개 자료나 관리자 계정 정보는 공유하지 않는다.

설치 경로는 ~/Library/Application Support/SeniorLifeDirector, 인증은 macOS 키체인 kr.co.seniorlifenews.director.v3을 사용한다. API는 /api/automation/pair, /status 및 /lab 경로이며 MCP는 /mcp로 연결한다. 직접 API 호출 시에도 전용 승인 토큰이 필요하다. 연구소 데이터는 D1 lab_entries에 첫 요청 시 생성되며 기존 고정 자료는 shared/lab-seed.js에서 가져온다. R2 첨부 파일은 게시물 보관·삭제와 별개다.
