# Launch checks

For the quiet launch of directedby.kids: open to anyone with the link, not listed by search engines. Written 2026-12-26.

**This is our own working, not legal advice.** SPEC 8 asks for proper advice before the site is promoted publicly. That still stands.

## 1. The `.kids` rules

Read in full: Guiding Principles v1.1 (2022-07-01) and Kids-Friendly Content Guide v1.0 (2022-06-21). The Anti-Abuse and Personal Data Protection policies they refer to have **not** been read yet.

| Rule | Here |
|---|---|
| 1.1 to 1.7 No abuse, tobacco, alcohol, drugs, child labour, gambling, gross violence or illegal content | None. Sounds, filters, examples and wording are made for age 7. The AI has the same limits in every request (`src/ai/prompt.ts`) |
| 2 Don't collect personal details from under-18s without a parent's consent | We collect none. No accounts or forms. A child could email us: reply only to answer, and delete it afterwards |
| 3 Nothing encouraging harm to self or others | None. "Go film more" ideas must be safe to film |
| 5 Child-friendly content (encouraged) | Short words, 🔊 read-aloud, keyboard use, contrast checks |
| Content Guide 3 Say the age range (encouraged) | On the grown-ups' page: 7 to 11 |
| Content Guide 4 Reminders where there's a risk | Fetch a grown-up before pictures go to the AI; ask before sharing a film |
| Content Guide 6 Listen to children (encouraged) | Backlog B25 |

Breaking the principles can get the domain suspended, and anyone can report a site.

## 2. Anthropic's guidance for products used by minors

Source: [Guidelines for organizations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors), March 2026. It doesn't say how it applies when a parent brings their own key.

| Asked for | Here |
|---|---|
| **Must:** tell users they're dealing with AI, not a person | On the Story step, the pictures check, AI setup, the guide and the privacy page |
| Should: content filtering | Fixed tone limits, answers only in a checked format, a "talk to a grown-up" message, and no free chat |
| Should: age verification | **Not done.** Children are the intended users. An adult adds the key and checks the first pictures |
| Should: monitoring and reporting | **Not done, on purpose.** We never see requests or footage. There is a contact address |
| Should: teaching materials for children | Part done: short explanations where the AI is used |
| Should: use Anthropic's child-safety prompt if provided | **Not checked.** Ask Anthropic whether there is one |
| Should: state legal compliance publicly | The privacy page says what happens. It doesn't claim certification |

## 3. Data protection impact assessment (short)

The ICO says the Children's Code covers services likely to be used by children that process personal data, and that those need an assessment before launch. Whether this site is covered is unclear, because we collect nothing ourselves. So here is one.

**What is processed**

| Data | Where | Why |
|---|---|---|
| Clips, films, voice recordings, names on credits | Only in the browser on the family's laptop | To make the film |
| Stills, transcripts, story text | Browser straight to Anthropic, only with a parent's key | AI suggestions |
| IP address and connection details | Cloudflare | Delivering the site |
| Emails to the contact address | Cloudflare, then Keith's inbox | Answering |

**Risks**

| Risk | How likely, how bad | What we do | What's left |
|---|---|---|---|
| Pictures of children go to the AI without a parent knowing | Medium, high | Off by default; an adult adds the key; exact pictures shown first; any can be taken out | After the first check, pictures from new clips go without asking. A child could press Send |
| Another family's child is in a clip | Medium, medium | The guide says to ask before sharing | The same for pictures sent to the AI |
| A child sends a movie without a grown-up knowing | Medium, medium | Share my movie says to fetch a grown-up and ask everyone in it; it only opens the laptop's own menu, with no social media buttons | A child can press past it, just as they could send the saved file |
| A child's name is said in a clip and sent as text | Medium, medium | Listening is a separate choice; the privacy page says so | Can't be filtered reliably |
| A remembered key is misused by someone on the laptop | Low, medium | Not remembered unless ticked; Forget key; a limit for each film | The limit in the app isn't a cap on the account |
| A bad dependency reads clips or keys | Low, high | Pinned versions, strict content policy, no third-party scripts, Dependabot | Small |
| Films lost when browser data is cleared | Medium, medium | Warnings; Save my movie | No backup file yet: the next job |

**Children's Code, briefly:** no profiling, nudging, location or adverts; sharing is only through the laptop's own menu, never by us; the most private settings are the default; the privacy page has a part for children.

**Result:** fine for a small launch among friends. **Before going public:** get advice on the Code and on children's pictures going to the AI, and look again at asking for every film.

Look at this again when anything new is sent, stored or shared.

## 4. Settings to check by hand

- [ ] Email to hello@directedby.kids arrives
- [ ] `www.directedby.kids` goes to `directedby.kids`
- [ ] Cloudflare Web Analytics, Bot Fight Mode and JavaScript detections are off
- [ ] Domain auto-renew and registrar lock are on
