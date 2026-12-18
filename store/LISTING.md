# Chrome Web Store listing

Everything the [developer dashboard](https://chrome.google.com/webstore/devconsole) asks for, in its order, ready to paste. The text inside each code block is exactly what goes in the field.

**Before the first upload**
- A developer account: a one-time US$5 fee, 2-Step Verification on the Google account, and a verified contact email. As a free, open-source project you're a **non-trader** under the EU Digital Services Act question.
- `npm run zip:store` builds the package (`.output/tabi-<version>-chrome-store.zip`) and checks it; `npm run store:shots -- --extension <unzipped store build>` remakes the images in `store/images/`.
- The store build is the GitHub build without one setting, "Let the agent run its own code". Running code the model wrote is code that isn't in the package, which the store doesn't allow ([remotely hosted code](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)). See `lib/build.ts`.

## Package

Upload `.output/tabi-1.0.0-chrome-store.zip`. The name, the summary (the manifest's `description`) and the icons come from it.

## Store listing

**Description**

```
Tabi does things in your browser for you. Open it in the side panel, say what you want, and it reads the page, clicks, types and moves from page to page until it's done, in front of you.

WHAT IT DOES
• Does the task. Describe it, like "buy the cheapest laptop with at least 16 GB of RAM" or "fill in this form from my details", and Tabi makes a plan, then clicks and types with real mouse and keyboard input. Its plan stays visible as it works across page loads and tabs, inside iframes, custom dropdowns and rich-text editors.
• Asks before anything that can't be undone. Before it buys, pays, sends, deletes or books, it stops and asks you. A separate check, which never sees the page, looks at steps a page might be trying to trick it into. You can block sites, or let it work only on the ones you allow.
• Answers questions about the page. Answers come only from reading the page, and show the quotes they're based on: click one to see it highlighted.
• Helps with the text you select. Select text to Ask, Explain, Translate or Summarize; select text you're writing to Improve it, Fix grammar, make it Shorter or change its tone. Alt+J asks about the selection.
• Repeats work without AI calls. Save a finished task as a workflow and replay it, on a schedule if you like, or save it as a shortcut or a skill.
• Works in the background. Send tasks to background tabs; a notification tells you when each is done, and History shows every step afterwards.
• Works from your AI app (optional, off by default). With the tabi-mcp helper, an AI app on your computer, such as Claude Code, Claude Desktop or Codex, can use your browser through Tabi.

YOUR AI PROVIDER, YOUR KEY
Tabi has no server and no account of its own. It uses the AI provider you choose: your ChatGPT plan (Continue with ChatGPT), or your own API key for Groq, Google AI Studio (Gemini), Mistral, DeepSeek, OpenAI, OpenRouter, Kilo AI Gateway or OpenCode Zen, a local Ollama, or any OpenAI-compatible server. Several have free tiers. Keys stay in this browser and are sent only to the provider they belong to.

PRIVACY
No analytics, no tracking, no Tabi servers. Page content goes only to the provider you picked, and only when you ask a question or give a task. Your run history stays in your browser.

OPEN SOURCE
MIT licensed. Code, issues and the full privacy policy: https://github.com/Adityatex/Tabi
```

**Category:** Productivity › Workflow & Planning
**Language:** English

**Graphic assets** (all in `store/images/`, except the icon)

| Field | File |
|---|---|
| Store icon (128×128) | `public/icons/icon128.png` |
| Screenshots (1280×800), in this order | `1-task-done.png`, `2-asks-first.png`, `3-explain-selection.png`, `4-history.png`, `5-providers.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |
| Marquee promo tile (1400×560), optional | `promo-marquee-1400x560.png` |

The screenshots are the store build working on Tabi's own test pages (`eval/fixtures`) with a scripted model, so no real site, account or key appears in them.

**Additional fields**

| Field | Value |
|---|---|
| Official URL | none (needs a domain verified in Search Console) |
| Homepage URL | `https://github.com/Adityatex/Tabi` |
| Support URL | `https://github.com/Adityatex/Tabi/issues` |
| Mature content | No |

## Privacy

**Single purpose**

```
Tabi is an assistant in the browser's side panel that reads web pages and carries out tasks on them for the user (reading, answering questions about a page, filling in forms, clicking through multi-step flows), using an AI provider the user chooses.
```

**Permission justifications**

`activeTab`
```
To read and act on the tab the user is looking at when they open Tabi from the toolbar, its keyboard shortcut or the right-click menu.
```

`scripting`
```
To add Tabi's content scripts to tabs that were already open when Tabi was installed or updated, so it can read those pages and act on them without the user reloading them; and, during a task, to set the text of a code editor on the page through the editor's own API, which a script in the page's own world can reach. Both are code in the package.
```

`storage`
```
To keep the user's settings, AI provider keys or ChatGPT sign-in, saved workflows, skills, shortcuts, schedules, site rules and run history on the user's device. Nothing is stored anywhere else.
```

`debugger`
```
To carry out a task the user gave Tabi in that tab: real mouse and keyboard input (sites built with modern frameworks often ignore scripted clicks and typing), and page screenshots if the user turns screenshots on. Tabi attaches only to the tab it is working in, only while the task runs, and detaches when it ends; Chrome shows its banner the whole time. It never records browsing. Real input can be turned off in Settings.
```

`alarms`
```
To run the user's own schedules (a saved workflow at a time they choose), and, only if the user turns on the connection to AI apps on their computer, to keep that local connection alive.
```

`notifications`
```
To tell the user when a task in a background tab or a scheduled task finishes, and to ask before a task in a tab they aren't looking at does something that can't be undone, such as placing an order.
```

`tabGroups`
```
To put the tabs of tasks the user sends to the background into one group named Tabi, so they're easy to find and close. Tabi doesn't read or change the user's other tab groups.
```

`sidePanel`
```
Tabi's interface is the browser's side panel; this opens it from the toolbar icon, the keyboard shortcut and the right-click menu.
```

`contextMenus`
```
For three right-click items: Open Tabi, Summarize this page with Tabi, and Explain the selected text with Tabi.
```

Host permission (`<all_urls>`)
```
Tabi works on whatever page the user asks it to, so its content scripts need every site, including forms inside cross-site iframes such as payment fields. It is also how the extension reaches the AI provider the user picks, which may be any server, including one on their own computer (Ollama) or a custom address. Pages are read only when the user asks a question or gives a task; until then the scripts only notice a text selection, to show the selection toolbar, and send nothing.
```

**Remote code:** No, I am not using remote code.

```
All of Tabi's code is in the package. The AI provider's replies are data (text, and the next actions as JSON, such as "click element 12"), carried out by code in the package; they are never run as code.
```

**Data usage**: tick these, since what the user gives a task goes to the AI provider they chose:

- [x] Personally identifiable information (the autofill details the user saves, sent only when a task fills a form)
- [x] Authentication information (provider API keys and the ChatGPT sign-in, sent only to that provider)
- [x] Website content (the page text and, if turned on, screenshots, sent with a task or question)

Leave the rest unticked: Tabi doesn't collect health, financial or location data, personal communications, web history or user activity. Run history (steps and addresses) stays on the device.

Then tick all three certifications: not sold to third parties, not used for purposes unrelated to the single purpose, not used to decide creditworthiness or lend.

**Privacy policy URL:** `https://github.com/Adityatex/Tabi/blob/main/PRIVACY.md`

## Distribution

- **Payments:** free
- **Visibility:** Public (or Unlisted, to share the link before it's searchable)
- **Regions:** all

## Test instructions

Tabi needs an AI provider to do anything. Create a **separate Groq key just for review** at console.groq.com (free tier), paste it below, and delete it once the review is done.

```
Tabi needs an AI provider. To test with the free Groq key below:
1. Click Tabi's toolbar icon (or press Alt+T) to open the side panel.
2. Under "Or use an API key", choose Groq, paste the key and click Test key. Once it works, the panel is ready.
3. Open any page, for example https://books.toscrape.com, and type in the panel: "Find the cheapest book on this page and open it". Tabi reads the page, clicks, and reports what it did; the debugger banner shows while it works.
4. Select a word on any page and click Explain in the toolbar that appears.
5. Settings (the gear in the panel) shows providers, safety settings and site rules; History shows every step of each run.

Groq API key: <PASTE A REVIEW-ONLY KEY>
```
