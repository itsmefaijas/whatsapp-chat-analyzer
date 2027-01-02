# WhatsApp Chat Analyzer

See the story of a WhatsApp chat: who talks most, the busiest hours and days, messages per month, top words and emoji. **The chat file is read in your browser and never uploaded.**

**Live demo:** https://itsmefaijas.github.io/whatsapp-chat-analyzer/

## How to use

1. In WhatsApp open the chat → **⋮ → More → Export chat → Without media** (iPhone: tap the name → **Export Chat**).
2. Save the `.txt` file (unzip it first on iPhone).
3. Open the page and choose the file. The iPhone `.zip` works too, no need to unzip.

No chat at hand? Press **Try a sample chat**.

## What you see

- Messages, people, active days, longest daily streak, media, links, deleted messages and the longest quiet spell
- Who talks most, busy hours, days of the week, messages per month, top words and emoji
- Conversation habits: who starts chats, each person's usual reply time and their longest message
- A day-by-hour heatmap of when you talk
- Search any word or phrase: how often, who says it most, and the latest messages with it
- Filter everything by date range or by one person
- Copy or save a short summary, or save every message as a CSV for a spreadsheet

## What it handles

- Android and iPhone export formats, 12-hour and 24-hour clocks, day-first and month-first dates (detected automatically)
- Multi-line messages, system lines, media placeholders, deleted messages, links
- English and Arabic text; common filler words are left out of the word list

## Library

```js
const A = require('./analyzer.js');
const stats = A.stats(A.parse(fs.readFileSync('chat.txt', 'utf8')));
```

## Tests

```bash
node --test
```

## Privacy

No server, no analytics, no external scripts. You can open the page offline after the first load.

## License

MIT © Faijas · AutoTechServe
