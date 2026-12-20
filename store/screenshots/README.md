# Store screenshots with sample data

Real Dot pages show real names, messages and thread titles. `sample-dom.js` swaps all of
that for English sample data in the DOM, so the screenshots can be published.
Nothing is sent or saved. Reload the page to undo it.

The shots are 1280x800 (the store takes 1280x800 or 640x400, JPEG or 24-bit PNG, max 5,
shared by every language).

## Steps

1. Open a Dot thread on `https://chatgpt.com/dots/...` in a browser that has Dot Lens
   loaded (or inject the extension files by hand, see below). Set the viewport to 1280x800.
2. Run `sample-dom.js` in the page (DevTools console, or any "evaluate in page" tool).
   The page's CSP blocks `eval`, so with a tool that injects code, add it as a `<script>`
   element carrying the page's nonce.
3. For the docked reply panel: click the reply button on a message (the panel opens without
   sending anything). For Activity: open the list button at the top right.
4. Capture at device scale and save as JPEG or PNG.
5. Check the image: no real names ("plaonn", your Dot's name), no real thread titles, no real
   message text. The sidebar below the fold is not visible, but check the top and bottom rows.

## If the extension is not installed in that browser

Load `model.js`, `quiet.js` and `content.js` into the page the same way (nonce `<script>`),
after defining shims:

- `chrome.i18n.getMessage(key)` returning the English string from `_locales/en/messages.json`
- `chrome.storage.local` with `{ dockReply: true, replyRatio: 0.42, easeStutter: true }`

## Known limits

- Dot's own UI wording (sidebar menu, "메시지 보내기", status words like "진행 중", "오늘")
  stays in the account's language. Use an English Dot account to get English screenshots.
- The script relies on Dot's current class names (`.message-row`, `.message-list`,
  `aside.app-shell-left-panel`, ...). If Dot's markup changes, adjust the selectors.
- Activity: when the account has no needs-your-reply items, the first in-progress cards are
  relabelled so that the group appears.
