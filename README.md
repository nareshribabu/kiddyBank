# Kiddy Bank

A parent-supervised money game that helps kids learn to earn, save, borrow and spend, and gives parents a natural way to talk about money with them.

Kiddy Bank began as a hackathon prototype at ElleHacks, where it won the **Bell Custom Award**. I am now rebuilding it as a working web app, to test with real families and improve from their feedback.

**Status:** early build. The design is approved and the foundations are in place, but kids and parents cannot yet use it end to end. See [Features](#features) for exactly what exists.

## The idea

- **Kids** see a balance of virtual "kiddy bucks", save toward a prize, borrow against future bucks (and see what interest costs), and spend in a prize shop.
- **Parents** award or deduct bucks, approve loans, stock the shop, and get conversation prompts such as "Theo borrowed 20 bucks, ask why".

Kiddy bucks are purely virtual. The aim is not to move real money, but to let kids practise decisions with real consequences, with a parent in the loop.

## Features

Status is based on what is in the repository today.

### Completed

- **Wireframe and design sign-off (M0).** A static, clickable wireframe of five screens: kid home, kid shop, kid loans, parent dashboard and child detail. It also covers the profile menu and PIN pad. Open [`wireframe/index.html`](wireframe/index.html) in a browser.
- **App scaffold and design system (M1).** Vite, React and TypeScript app with a claymorphism design-token file and seven reusable components (ClayCard, ClayButton, ClayInput, ProgressBar, Tag, Avatar, Modal), shown on a [showcase page](src/Showcase.tsx).
- **Deployment.** The showcase page is deployed to Cloudflare Workers, with a build on every push to `main`.

### In progress (M2: Supabase and parent auth)

- **Database schema and row-level security.** A migration, [`supabase/migrations/20261113030010_family_schema.sql`](supabase/migrations/20261113030010_family_schema.sql), defines families, parents and kid profiles. Every table is scoped to the signed-in parent's family by row-level security, and a `create_family` function sets up a family at signup. This file is not committed yet. Its policies have not been tested with a second family, and I have not confirmed it has been applied to the hosted project.
- **Parent signup, login and PIN gate.** Not started in code. The app does not use Supabase yet.

### Planned

Each item below is a milestone in [`plan.md`](plan.md), none built yet:

- Kid profiles, avatar plus PIN login on shared devices, and one-time-code device linking
- Ledger: awards and deductions with a reason, with balance derived from the ledger
- Prize shop and purchases, with parent hand-over
- Savings goals with progress bars
- Loans with weekly simple interest, repayment and parent approval
- Parent dashboard with per-child metrics and conversation prompts
- Hardening: keep-alive ping, data export, accessibility pass

Investing concepts are not in the current plan. Later ideas in `plan.md` include allowance and chores, a spend, save and give split, and compound-interest visualisation.

## Architecture

```mermaid
flowchart LR
  Browser["React app (Vite, TypeScript, Tailwind)"] -->|"planned: supabase-js"| Supabase
  subgraph Supabase["Supabase (free tier)"]
    Auth --> DB[("Postgres + row-level security")]
    Edge["Edge functions and scheduled jobs (planned)"] --> DB
  end
  CF["Cloudflare Workers static assets"] -->|serves| Browser
```

Today only the frontend and its Cloudflare hosting are wired up. The Supabase connection is planned: `@supabase/supabase-js` is installed and a schema exists, but no app code calls it yet.

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Motion |
| Backend (in progress) | Supabase: Postgres, auth, row-level security. Edge functions and scheduled jobs are planned |
| Hosting | Cloudflare Workers static assets (see [`wrangler.jsonc`](wrangler.jsonc)) |
| Tests and linting | Vitest, Testing Library, oxlint |

Design rules that shape the code:

- Balance is derived from a ledger of integer transactions, never stored directly.
- Loan interest is simple weekly interest on the remaining principal, rounded to whole bucks. Payments cover interest first.
- Permissions are enforced in the database, not the UI. Kids cannot write to the ledger or reach parent data.
- A PIN is a lock, not a password.

## How I build with AI

I use AI to move faster, and I stay the decision-maker and reviewer. The app is not built autonomously.

| Tool | How I use it |
| --- | --- |
| **Claude (Claude Code)** | Planning milestones, writing and debugging code, and drafting automated tests. Project rules live in [`CLAUDE.md`](CLAUDE.md) and reusable skills in [`.claude/skills/`](.claude/skills) (clay components, money logic, row-level-security checks, milestone workflow) |
| **ChatGPT** | Generating visual assets, such as the piggy-bank mascot images |
| **Jira** | Backlog and planning: one epic per milestone (M0 to M12), with stories under each. The board is private |
| **GitHub** | Version control, with a branch per milestone merged by pull request |
| **Supabase** | Backend services: database, auth and row-level security |

The workflow, per milestone:

1. Write requirements in `plan.md` and Jira stories.
2. Build one story at a time with Claude, in small steps.
3. Review the generated code and tests myself, and add tests where AI missed a case.
4. Check the result manually in a real browser. For example, jsdom cannot test the modal's focus and Escape handling, so I check those by hand.
5. Run tests, lint and typecheck before merging.

Higher-risk code gets heavier testing: money, ledger and interest logic, and anything permission-related, including row-level security checked with two separate family accounts. Simple visual components get lighter checks.

## Product decisions

Decisions made so far, all visible in the wireframe and [`CLAUDE.md`](CLAUDE.md):

- **Wireframe first.** I approved screens before writing app code, to catch design changes while they were cheap.
- **Separate parent and kid experiences.** Kids get large tap targets, mascot art and little text. Parents get a denser dashboard with one card per child, and a "To do" board for loan requests, prize hand-overs and conversation prompts.
- **Kid screens favour spending and prizes over saving**, with no countdowns or urgency language.
- **Loans teach interest plainly.** The screen says "interest" and shows each week's charge, and kids can only borrow the bucks they are missing.
- **Shared-device login like a streaming app.** A profile menu and PIN pad, with the parent view auto-locking after about five minutes idle.
- **Free tiers only.** The plan assumes about 15 users.

Planned but not done: put the MVP in front of external families and prioritise the next work from what they say.

## Roadmap

- [x] M0: wireframe approved
- [x] M1: scaffold, design system and Cloudflare deploy
- [ ] M2: Supabase schema, parent signup and login, parent PIN (schema written, rest pending)
- [ ] M3: kid profiles and shared-device login
- [ ] M4: device linking by one-time code
- [ ] M5: ledger, awards and balances
- [ ] M6 to M7: prize shop and purchases
- [ ] M8: savings goals
- [ ] M9: loans with weekly interest
- [ ] M10 to M11: parent dashboard, conversation prompts, polish
- [ ] M12: hardening
- [ ] First test with real families

## Getting started

**Prerequisites:** Node.js 22 (see [`.node-version`](.node-version)) and npm. On Windows PowerShell, if `npm` is blocked, run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` or use `npm.cmd`.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other commands:

```bash
npm run test       # Vitest, runs once
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm run build      # typecheck, then production build to dist/
npm run preview    # serve the production build locally
```

**Environment variables.** Copy [`.env.example`](.env.example) to `.env.local` and fill in your own Supabase project values. The current app does not read them yet.

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Never commit a service-role key or database password.

## Screenshots and demo

The showcase page is live at <https://kiddybank.nareshri-babu.workers.dev>. It shows the design system only, not working screens.

The screens below are from the approved wireframe (static, with sample data), not the working app.

| Kid home | Kid shop |
| --- | --- |
| ![Kid home](docs/screenshots/kid-home.png) | ![Kid shop](docs/screenshots/kid-shop.png) |

| Kid loans | Parent dashboard |
| --- | --- |
| ![Kid loans](docs/screenshots/kid-loans.png) | ![Parent dashboard](docs/screenshots/parent-dashboard.png) |

| Child detail (parent view) | Design system showcase (built) |
| --- | --- |
| ![Child detail](docs/screenshots/child-detail.png) | ![Design system showcase](docs/screenshots/showcase.png) |

## Project background

Kiddy Bank started at **ElleHacks**, where a four-person team, which I led, defined the MVP, built a prototype and pitched the product and business model. It won the **Bell Custom Award** among about 40 category participants. The original concept and prototype were a team effort.

The rebuild is my own continuation of that work. The goal is a functioning app that real families can try.

## Credits

Kid avatars and prize art are from [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT, licence in [`src/assets/avatars/`](src/assets/avatars/LICENSE-fluent-emoji.txt)). The piggy-bank mascot is AI-generated.
