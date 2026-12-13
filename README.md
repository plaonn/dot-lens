# Dot Lens

설치 방법 (한 번만): Chrome에서 chrome://extensions를 열고 개발자 모드 → 압축해제된 확장 프로그램 로드에서 이 폴더를 선택합니다. 로그인된 Dot 웹 탭에서 확장 메뉴의 Dot Lens를 클릭하면 적용하고, 한 번 더 클릭하면 복원합니다. 원격 디버깅은 필요하지 않습니다.

개발 중에는 같은 폴더의 파일을 수정하고 chrome://extensions의 Dot Lens 새로고침 후 Dot 탭을 새로고침하면 됩니다. ZIP 재다운로드나 재설치는 필요 없습니다.

현재 상태순 Activity와 네이티브 답장 패널 도킹을 구현했습니다. 모의 Chrome 화면에서 기존 Activity 열기, 왼쪽 스크롤과 오른쪽 임시 입력, 창 너비 변화 및 복원을 확인했습니다. 실제 Dot 탭 적용은 아직 미검증입니다. Chrome 권한은 activeTab 및 scripting만 사용하며, 쿠키 접근, 서버 통신이나 대화 기록 저장은 없습니다.

단위 테스트: node --test model.test.cjs
