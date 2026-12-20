# Chrome Web Store listing (draft)

## Name
Dot Lens

## Summary (max 132 chars)
- EN: Dock Dot reply threads beside the chat, show typing in the sidebar, and group Activity by status. Unofficial.
- KO: Dot 답장창을 대화 옆에 두고, 입력 중 표시를 사이드바로 모으고, Activity를 상태별로 묶어 봅니다. 비공식.

## Description (EN)
Dot Lens makes ChatGPT Dot easier to use on a wide screen. It is an unofficial extension and is not affiliated with or endorsed by OpenAI.

- Reply panel beside the chat: drag the handle or use arrow keys to resize; double-click to reset. Your width is remembered.
- Write in the main chat while a thread stays open ("여기에 메시지 쓰기" / "여기에 답장 쓰기").
- Typing indicator as a small bubble next to the Dot name in the sidebar, so the chat no longer jumps when Dot is typing.
- Smooth animations when the panel opens, closes or is resized (respects "reduce motion").
- Follows new messages when you are already at the bottom; stays put when you scroll up.
- Activity grouped into "needs your reply", "in progress" and "done".
- Everything runs locally in your browser. It only runs on https://chatgpt.com/dots/*.

## Description (KO)
Dot Lens는 넓은 화면에서 ChatGPT Dot을 더 편하게 쓰게 해주는 비공식 확장 프로그램입니다. OpenAI와 무관하며 OpenAI의 승인을 받지 않았습니다.

- 답장창을 대화 옆에 배치하고, 손잡이 드래그나 방향키로 너비를 조절합니다. 더블클릭하면 기본값으로 돌아가며 너비는 기억됩니다.
- 스레드를 연 채로 메인 대화에 새 메시지를 쓸 수 있습니다.
- 입력 중 표시를 사이드바 Dot 이름 옆의 말풍선으로 모아, 대화가 밀리지 않습니다.
- 답장창을 열고 닫거나 크기를 바꿀 때 부드럽게 움직입니다(동작 줄이기 설정 존중).
- 맨 아래를 보고 있으면 새 메시지를 끝까지 따라가고, 위로 올리면 위치를 유지합니다.
- Activity를 "내 답변 필요", "진행 중", "완료"로 묶어 보여줍니다.
- 모든 처리는 브라우저 안에서만 이루어지며 https://chatgpt.com/dots/* 에서만 동작합니다.

## Single purpose
Improve the layout and usability of the ChatGPT Dot web interface (https://chatgpt.com/dots/*).

## Permission justifications
- `storage`: saves the user's panel width and two on/off options locally.
- `scripting` + `activeTab`: lets the toolbar button turn the extension on or off in the current Dot tab.
- Host access `https://chatgpt.com/dots/*` (content script): needed to rearrange the Dot page.
- No remote code. No data collection or transmission.

## Privacy policy
Dot Lens does not collect, store on any server, sell or transmit any personal data, chat content or browsing information. It runs entirely in your browser on https://chatgpt.com/dots/*. Settings (panel width and two options) are saved locally with chrome.storage and never leave your device. Dot Lens is not affiliated with OpenAI.

개인정보처리방침: Dot Lens는 개인 정보, 대화 내용, 방문 기록을 수집·전송·판매하지 않습니다. 모든 처리는 브라우저 안에서만 이루어지며, 설정(답장창 너비와 옵션 두 개)은 chrome.storage에 기기 내부로만 저장됩니다. OpenAI와 무관합니다.

## Screenshots needed (1280x800)
1. Reply panel beside the chat, text blurred
2. Typing bubble in the sidebar
3. Activity grouped by status
4. Options page
