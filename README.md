<p align="center"><img src="icons/icon-128.png" width="96" alt="Dot Lens icon"></p>

# Dot Lens

**English** · [한국어](README.ko.md)

A Chrome extension that makes ChatGPT Dot easier to use on a wide screen: reply threads dock beside the chat, typing is shown in the sidebar, and Activity is grouped by status. Unofficial; not affiliated with or endorsed by OpenAI.

## At a glance

**Reply panel beside the chat.** Dot opens replies as a sheet over the main chat. Dot Lens docks it next to the chat, with a handle to resize it.

![Dot's reply sheet covers the chat; Dot Lens docks the reply panel beside it](docs/dock-reply.svg)

**Typing in the sidebar.** The typing indicator becomes a small bubble next to the Dot name, so messages no longer jump.

![Typing indicator moves from inside the chat to the sidebar](docs/typing.svg)

**Activity by status.** One list becomes groups: needs your reply, in progress, complete.

![Activity list grouped by status](docs/activity.svg)

## Features

- On windows 960px wide or more, Dot's typing indicator is shown as a bubble next to the Dot name in the left sidebar: the emoji and three animated dots appear together and fade out. With the sidebar collapsed the bubble appears next to the Dot icon, or at the top of the screen if the icon is hidden. The chat no longer shifts when the indicator appears or disappears. On narrow windows Dot's original indicator stays.
- In the main chat and the reply panel, if you are at the bottom, the view follows new messages as they grow. Scroll up and it stops following.
- The reply panel is docked beside the chat. Drag the handle between them or use the arrow keys to resize; double-click to reset to the default width. Your width is remembered. If there is not enough room, Dot's original layout is kept.
- Clicking reply or "show replies" on a message in the open thread keeps the panel open, and so does opening the summary from the Dot icon in the header. Opening, closing and resizing animate smoothly; the animation is skipped if your device is set to reduce motion.
- With the reply panel open, **Write a message here** moves the input to the main chat. The two switch buttons stay at the bottom when the input grows. **Write a reply here** on the right takes you back to the same thread. New replies appear after you return.
- If Dot Lens cannot find a way to reopen the same thread, the button reads **Close reply panel and write in main chat** and simply closes the panel without leaving a preview.
- Activity is grouped into **Needs your reply**, **In progress** and **Complete**, each card with a one-line description. Complete is folded; click a group title to expand or fold it. **Show Dot's original list** switches back at any time.
- Reduces the stutter Dot shows after the Activity panel is opened. It turns off one Dot CSS rule only while nothing depends on it, and restores it when something does or when you turn the option off.

**Check where you are typing before you send.** Dot uses one input for both the main chat and the reply, so a draft moves with it. The preview closes if the original message is removed from the page or the window gets too narrow.

Counts next to a group only include the items Dot has loaded so far.

The interface is available in English and Korean and follows the browser language.

## Options

Right-click the extension icon and choose **Options**. Everything is on by default and applies to open Dot tabs immediately.

- **Reduce stutter**
- **Open replies beside the chat**: when off, replies open over the main chat as in Dot.

Clicking the extension icon turns off only the on-page features (reply panel layout, Activity grouping) in the current tab. Stutter reduction stays on.

## Install

1. Clone this repository, or download it with **Code → Download ZIP** and unzip it.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
3. Choose **Load unpacked** and select this repository's folder.
4. Open or reload a signed-in Dot conversation. Dot Lens applies automatically. Click the extension icon to turn the on-page features off or on again in the current tab.

After editing or updating the extension files, reload Dot Lens on `chrome://extensions` and reload the Dot tab.

## Privacy and permissions

The extension runs only on `chatgpt.com/dots/*` and uses the `activeTab`, `scripting` and `storage` permissions. `storage` holds only your option values and the reply panel width ratio. It does not read cookies, store conversation history, or send any data to a server. See [PRIVACY.md](PRIVACY.md).

## Verification and limits

As of December 2026, the extension code was injected into the real Dot page (Korean UI, Chromium 155) to check Activity grouping, reply panel layout and stutter reduction. Option toggles were checked by installing the extension in a test Chrome. The typing indicator and main-chat input switch (0.8.0) were checked by injecting code into the Korean Dot page. Behavior after actually sending a message, and the English Dot UI, were not checked.

The English/Korean interface strings added in 1.0.2 were checked only for syntax and message keys; they were not re-checked on a live Dot page. If Dot changes its page structure or CSS, features may stop working.

Unit tests run with Node.js:

```sh
node --test model.test.cjs
```
