# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. It uses the stack in `docs/TECH_STACK.md` and the brand skill in `.claude/skills/brand/SKILL.md`.

1. [Concerns](#1-concerns)
2. [Requirements](#2-requirements)
3. [Screens](#3-screens)
4. [Look and feel](#4-look-and-feel)
5. [Architecture](#5-architecture)
6. [Data](#6-data)
7. [API](#7-api)
8. [Security](#8-security)
9. [Testing and acceptance](#9-testing-and-acceptance)

## 1. Concerns

All of these were reviewed and settled on December 20, 2026, apart from C12, settled on December 22. None is holding up the build.

### Decided

| # | Concern | Decision |
|---|---|---|
| C1 | **The brand has five colors and the pipeline has six stages.** Following the brand's order literally would give Won the fifth color, Raspberry, which is also the brand's alert color. | New, Qualified, Proposal and Negotiation take the first four colors in order. Won is Midnight and Lost is a gray. Raspberry is kept for late deals, overdue follow-ups and delete buttons. |
| C2 | **The brand's white text on Cerulean and Raspberry is hard to read when small.** The contrast is 3.96:1 and 3.62:1, and the usual accessibility minimum (WCAG AA) is 4.5:1. Midnight text on them is worse. | White text goes on those two colors only when it's large. Small labels and buttons use darker shades of them ([section 4](#4-look-and-feel)). |
| C3 | **Deleting a contact or deal also deletes its history.** An activity belongs to one contact or one deal, so deleting a deal removes its calls and notes from its contact's timeline too. Deleting a won deal also lowers the past revenue on the dashboard. This follows the intent, but it can't be undone. | The delete dialog says how many activities will go. There is no undo or archive. |
| C4 | **A contact can't be added without an organization, but deleting an organization leaves contacts without one.** The intent asks for both. Someone who works for themselves also needs an organization made up for them. | The organization is required when adding a contact or deal, and can't be cleared by hand. A record that lost its organization can still be edited without choosing a new one. |
| C5 | **`npm run seed` and `npm run empty` erase everything at once.** That's fine for a demo. Once someone enters their own data, one mistyped command loses it. | Neither command asks for confirmation or makes a backup, because the intent asks for one command each. Add a confirmation before anyone relies on the app. |
| C12 | **The brand's light page color is `#F0F4F5`, but the chosen design uses a pale Sea Mist, `#E6ECED`.** On `#F0F4F5`, the deal cards, which are the same color, didn't stand out from the space around them. A white page was tried next, but then the white panels barely showed. | Everything below the band is pale Sea Mist `#E6ECED` (half Sea Mist, half white) on every screen. It's a little darker than both the white panels and the `#F0F4F5` cards, so both stand out. Panels also keep a very soft shadow. This is the one place the spec departs from the brand's surfaces ([section 4](#4-look-and-feel)). |

### Accepted

| # | Concern | What this spec does |
|---|---|---|
| C6 | **"One command" still needs Node.js and uv installed first**, and the first run needs the internet to download the libraries. | `npm run dev` installs whatever is missing, then starts the app. `docs/STATUS.md` explains how to install Node.js and uv. After the first run, no connection is needed. |
| C7 | **The sample data gets old.** Its dates are set when it's created, so after a few weeks most follow-ups are overdue and most open deals are late. | Dates are set relative to the day of seeding. Run `npm run seed` before a demo. |
| C8 | **The brand's fonts come from Google Fonts, and the app must work offline.** | The same fonts are installed as npm packages and served by the app. |
| C9 | **The drag-and-drop library is a compromise.** `@hello-pangea/dnd` is made for boards like this and supports the keyboard, but its last release was in February 2025. The main alternative, `@dnd-kit/react`, is active but hasn't reached version 1. | Use `@hello-pangea/dnd`, and keep it inside the pipeline components so it can be replaced. Test it with 500 deals early in the build, since the Won and Lost columns keep growing. |
| C10 | **`docs/TECH_STACK.md` doesn't list the command that empties the data**, and it forbids raw SQL. SQLite checks links between records only after a `PRAGMA` command, which SQLAlchemy can send only as text. | Add `npm run empty`. That one `PRAGMA` is the only exception to the raw SQL rule. |
| C11 | **The intent leaves open how the sales funnel counts deals**, such as a lost deal or one dragged to the wrong stage by mistake. | The rule is in [D4](#dashboard). |

## 2. Requirements

Each requirement has a number, so the plan and the tests can refer to it.

### All tables

Organizations, Contacts and Deals each have a table.

- **T1** A search box filters rows as you type. It ignores case, and every word typed must appear somewhere in the row's searchable columns.
- **T2** Clicking a column heading sorts by it, and clicking again reverses the order. Stages sort in pipeline order, and empty values come last.
- **T3** A button above the table adds a record. Each row has edit and delete buttons. Clicking the record's name opens its page.
- **T4** Tables show 50 rows a page, with a count such as "1–50 of 312".
- **T5** Going back from a record's page restores the search, filter, sort order and page.
- **T6** A table with no records explains what goes there and has a button to add the first one. A search with no matches says so and has a button to clear it.

### All forms

- **F1** Adding and editing happen in a dialog. Required fields are marked.
- **F2** A refused value shows a message beside its field, and nothing typed is lost.
- **F3** Organizations and contacts are chosen from a list you can search by typing.
- **F4** If there are no organizations yet, the contact and deal forms say that one is needed first and link to adding it.

### Organizations

- **O1** The table shows name, website, industry, number of contacts and number of open deals. Search covers name, website and industry.
- **O2** An organization's page shows its details, notes, contacts and deals.
- **O3** Deleting an organization keeps its contacts and deals, without an organization. The dialog gives the numbers: "Delete Harbor Lane Freight? Its 3 contacts and 2 deals will be kept, without an organization."

### Contacts

- **K1** The table shows name, job title, organization, email, phone and status. Search covers all of them except status.
- **K2** A filter shows All, Leads, Qualified or Customers, with the number in each. It works together with the search.
- **K3** A contact's page shows their details, their organization, the deals they're the main contact for, and their timeline.
- **K4** Deleting a contact deletes their own activities and keeps their deals, without a main contact. The dialog gives the numbers.

### Deals

- **L1** The table shows name, organization, main contact, stage, value, probability and close date. Search covers name, organization and main contact.
- **L2** The close date column shows the actual date for won and lost deals and the expected date for the others.
- **L3** An open deal is late from the day after its expected close date. Late deals have a "Late" badge in the table, on their card and on their page.
- **L4** A deal's page shows its details, organization, main contact and timeline.
- **L5** When a deal changes stage, by dragging or editing, its probability becomes the usual one for the new stage:

  | New | Qualified | Proposal | Negotiation | Won | Lost |
  |---|---|---|---|---|---|
  | 10% | 25% | 50% | 75% | 100% | 0% |

- **L6** The probability of an open deal can be set by hand, and is kept until the stage changes. In the edit form, choosing a new stage fills in its usual probability, which can be changed before saving. Won and Lost are always 100% and 0%.
- **L7** Moving a deal to Won or Lost from any other stage, including from one to the other, opens a dialog that asks for the actual close date. It starts at today and can't be in the future.
- **L8** Cancelling that dialog after a drag returns the card to where it was. Cancelling it from the edit form returns to the form with the previous stage selected and the other edits intact.
- **L9** A new deal added as Won or Lost has the actual close date in its form instead, so no second dialog opens.
- **L10** Moving a closed deal back to an open stage clears its actual close date and brings back its expected one.
- **L11** Whenever a deal becomes Won, its main contact becomes a customer. Moving the deal out of Won, or changing its main contact later, doesn't change anyone's status.
- **L12** Deleting a deal deletes its activities and stage history. The dialog says how many activities will go.

### Pipeline

- **P1** The board has six columns, one per stage. All six fit across a window 1280 pixels wide. Each column scrolls by itself.
- **P2** A card shows the deal's name, organization, value, probability and close date, and the "Late" badge if it applies. Clicking it opens the deal's page.
- **P3** A card can be dropped at any place in any column, with the mouse or the keyboard, and stays there after a refresh.
- **P4** Each column's heading shows its number of deals, total value and expected revenue. The top of the board shows total value and expected revenue for open deals only.
- **P5** These figures change as soon as the card lands, before the server replies. If saving fails, the card and figures go back and a message says why.
- **P6** Each column has a button to add a deal at that stage.
- **P7** A deal that arrives in a column without being dragged there, because it's new or its stage was edited, goes to the top.

### Activities and timelines

- **A1** A contact's or deal's page has a button to log a note, call or email, with a description, when it happened and an optional follow-up date. When it happened starts at now and can't be later than today. Future work goes in the follow-up date.
- **A2** Activities can be edited and deleted from the timeline. Deleting asks first.
- **A3** A timeline shows the newest first, by when things happened.
- **A4** Each stage change adds an entry such as "Moved from Proposal to Negotiation". These entries can't be edited or deleted. Moving a card within its column adds nothing.
- **A5** A contact's timeline includes the activities and stage changes of the deals they're the main contact for now. Each of those entries names its deal.
- **A6** A follow-up can be marked done, or not done again, from the timeline. It can be marked done from the dashboard.

### Dashboard

- **D1** Four headline figures: open pipeline, expected revenue, revenue won this month (with the number of deals and last month's figure), and follow-ups overdue.
- **D2** A line chart of revenue won and a bar chart of deals won, for each of the last 12 months including this one. Both use the actual close date.
- **D3** A visual of the open pipeline, showing each open stage's total value and expected revenue.
- **D4** A sales funnel for all deals, showing the value and number of deals that reached each stage from New to Won. A deal counts for its furthest stage and every stage before it. The furthest stage is:
  - for an open deal, the stage it's at now
  - for a won deal, Won
  - for a lost deal, the last open stage it was at, or New if it was added as Lost
- **D5** Recent activity: the latest 10 activities and stage changes, each linked to its contact or deal.
- **D6** Follow-ups not yet done: overdue ones first, then today's, then upcoming ones by date. The first 8 show, and a button shows the rest. Each can be marked done.
- **D7** Every figure matches the data whenever the dashboard is opened or returned to.
- **D8** With no records, the dashboard keeps its layout, shows zeros, and has a button to add the first organization.

Expected revenue is always each deal's value times its probability, added up and rounded once at the end. That keeps the dashboard and the board in agreement.

### Running it

- **R1** `npm run dev` installs anything missing, starts the app and prints its address, `http://localhost:5173`. If a port is in use, it says which one and stops.
- **R2** `npm run seed` replaces everything with the sample data. `npm run empty` deletes every record. Both work while the app is running, and a refresh shows the result.
- **R3** Sample data is added by itself only the first time the app starts. An emptied app stays empty after a restart.
- **R4** Every command works the same on Mac, Linux and Windows.

### Speed

Measured on a typical laptop with 500 organizations, contacts, deals and activities:

- **S1** A screen shows its data within 1 second of being opened.
- **S2** Searching, sorting and dropping a card show their result within 100 milliseconds.

## 3. Screens

The design follows the final version of mockup 2, Midnight: `docs/mockups/2-midnight-final.html`, with screenshots `2-midnight-final-dashboard.png` and `2-midnight-final-pipeline.png`. The build is compared with it. `2-midnight.html` is the earlier version and is kept for the record, and mockups 1 and 3 weren't chosen. Where the mockup and this spec disagree, this spec wins.

Every screen opens with a Midnight band across the full width. The band holds the Accountable name on the left and the five sections on the right, then the screen's title and main figures. A top bar leaves the full width for the pipeline's six columns, which a sidebar would squeeze on a 1280 pixel screen.

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Table, and one organization |
| `/contacts`, `/contacts/:id` | Table, and one contact |
| `/deals`, `/deals/:id` | Table, and one deal |
| `/pipeline` | Board |

**Dashboard.** The band opens with a line such as "$989,000 won in the last 12 months." Below it, the four headline figures stand in a column on the left, beside the revenue line chart with the deals won bars under it, sharing the same months. All of that is seen without scrolling on a 1440 by 900 screen. Below the band, on the pale Sea Mist page, are the pipeline visual and funnel side by side, then follow-ups and recent activity side by side.

```
┌──────────────────────────────────────────────────────────────┐
│ Accountable          Dashboard  Organizations  Contacts  ... │  Midnight
│ $989,000 won in the last 12 months.                          │  band
│ Open pipeline   │ Revenue won by month (line)                │
│ Expected rev.   │                                            │
│ Won this month  │ Deals won by month (bars, same months)     │
│ Overdue         │                                            │
├─────────────────┴───────────────┬────────────────────────────┤
│ Open pipeline by stage          │ Sales funnel               │  white panels
├─────────────────────────────────┼────────────────────────────┤  on mist page
│ Follow-ups                      │ Recent activity            │
└─────────────────────────────────┴────────────────────────────┘
```

**Pipeline.** The band holds the title "Pipeline" on the left and the open pipeline and expected revenue on the right. Below it, the board sits on the pale Sea Mist page. Each column is a white panel whose heading is filled with its stage's color. The heading shows the stage's name with its number of deals on the right, then a "Total" row and an "Expected" row, each with its label on the left and the amount on the right. Under the heading, a full-width "+ Add deal" button sits above the cards. The button and the cards are centered in the column, with the same space on each side. The deal cards are the light `#F0F4F5`, lighter than the page and set inside the white column, so they stand out from both.

```
┌──────────────────────────────────────────────────────────────┐
│ Accountable                        ...  Deals  Pipeline      │  Midnight
│ Pipeline                     Open pipeline  Expected revenue │  band
├─────────┬─────────┬─────────┬─────────┬─────────┬────────────┤
│ New   7 │ Qualif. │ Proposal│ Negot.  │ Won     │ Lost    11 │  stage-color
│ Total  $│ Total  $│ Total  $│ Total  $│ Total  $│ Total     $│  headings
│ Expect $│ Expect $│ Expect $│ Expect $│ Expect $│ Expected  $│
│[+ Add]  │[+ Add]  │[+ Add]  │[+ Add]  │[+ Add]  │[+ Add deal]│
│ [card]  │ [card]  │ [card]  │ [card]  │ [card]  │ [card]     │  white columns,
│ [card]  │ [card]  │ [card]  │ [card]  │ [card]  │ [card]     │  light cards
└─────────┴─────────┴─────────┴─────────┴─────────┴────────────┘
```

**Tables.** The band holds the screen's title and its add button. The search, filter and table sit in one white panel on the pale Sea Mist page.

**Record pages.** The name, main facts and the edit and delete buttons are in the band. Below, contacts and deals have the timeline in a wide column and linked records in a narrow one. Organizations have their contacts and deals.

**Every screen** also has a loading state shaped like its content, and a message with a "Try again" button for when the server can't be reached. An address that doesn't match a record says the record wasn't found and links back to the table. Saving or deleting confirms with a short message, such as "Deal saved".

## 4. Look and feel

The brand skill takes priority, apart from the pale Sea Mist page in C12. This section covers how it applies here and what it leaves open.

### Color

| Use | Color |
|---|---|
| Band at the top of every screen | Midnight `#073B4C` |
| Text in the band | White for titles and figures, Sea Mist `#CDD8DB` for labels, the other sections and secondary text |
| Current section in the band | Sea Green `#06D6A0` |
| Page below the band | Pale Sea Mist `#E6ECED` |
| Panels and board columns | White |
| Deal cards on the board, Done buttons, activity icons | Light `#F0F4F5` |
| Add deal buttons | `#E1E9EB` |
| Text, and secondary text | Midnight `#073B4C`, gray `#47656F` |
| Main button | Sea Green `#06D6A0` with Midnight text |
| Links and small green text | Dark green `#067A5C` |
| Information labels | Dark Cerulean `#0E7090`, or white text on it |
| Late, overdue, errors and delete buttons | Dark Raspberry `#C2224A`, or white text on it |
| Small text in Marigold or Coral tones | `#8A5A00`, `#A8452A` |

The brand asks for Sea Green and Marigold to be darkened for text on light backgrounds. The dark shades of Cerulean, Raspberry and Coral are additions to the brand (see C2). Each dark shade has a contrast of at least 4.5:1 on both white and `#F0F4F5`, and so does white text on it. Large areas, such as chart bars, keep the brand's original colors. In the band, Sea Mist and Sea Green on Midnight have a contrast of 8.3:1 and 6.4:1, so both work at small sizes.

Everything below the band is pale Sea Mist `#E6ECED`, on every screen. This is a change from the brand's light page color, `#F0F4F5`. When the board sat on `#F0F4F5`, the deal cards, which are the same color, looked the same as the space between the columns. On a white page, the white panels barely showed. The pale Sea Mist is a little darker than both, so white panels and the light `#F0F4F5` cards and small controls stand out.

| Stage | Color |
|---|---|
| New | Sea Green `#06D6A0` |
| Qualified | Marigold `#FFC145` |
| Proposal | Coral `#F78C6B` |
| Negotiation | Cerulean `#118AB2`, or dark Cerulean `#0E7090` behind small white text |
| Won | Midnight `#073B4C` |
| Lost | Gray `#5B7680` |

Apart from that darker shade, a stage has the same color everywhere: on the board, in badges, in the pipeline visual and in the funnel. Stages, statuses and late deals always have a text label too, so nothing depends on color alone.

### Type

- Instrument Sans for headings and body.
- JetBrains Mono for money, percentages, dates and counts. In tables, number columns align right.
- Instrument Serif for one accent: the opening line of the dashboard, the screen titles in the band, such as "Pipeline", and the opening line of empty screens.
- Headline figures in the band are large JetBrains Mono, about 29 pixels.

### Formats

- Money: `$48,000`, with cents only if there are any. Chart axes may shorten it to `$1.2M`. The field label is "Value (USD)".
- Dates: `Dec 20, 2026`. Follow-ups also say how far away they are: "3 days overdue", "Today", "In 2 days".

### Shapes and charts

- Panels, including the board's columns, are white with rounded corners and no outline. They sit on the pale Sea Mist page, with a very soft shadow: `0 1px 3px rgba(7,59,76,.08), 0 6px 20px rgba(7,59,76,.07)`.
- Deal cards are `#F0F4F5` with rounded corners, no outline and no shadow. They're centered in their column, 8 pixels from each side. A visible scrollbar takes the same space on both sides, so they stay centered.
- A board column's heading is filled with its stage's color, with Midnight text on New, Qualified and Proposal and white text on the others. Negotiation's heading uses dark Cerulean `#0E7090`, because its text is small.
- The "+ Add deal" button under each heading is `#E1E9EB` with Midnight text and turns Sea Green on hover. It's centered in the column and exactly as wide as the cards, with no shadow.
- There are no stripes along one edge of a panel or card, and no line across the top of the page. The band is a solid block, not a line. A late card has a badge and a Raspberry date.
- The follow-ups overdue figure in the band is white on dark Raspberry `#C2224A` when it's above zero.
- Text boxes have a visible outline in gray `#5B7680`, so they're easy to find.
- Sea Green, Marigold and Coral are faint against white, so bars in those colors have their values written on or beside them.
- The monthly charts sit on Midnight in the band. The revenue line is a thick Sea Green line over a faint, flat Sea Green fill, with the best month and this month marked and labeled. The deals won bars are Sea Mist, with the count above each bar. Neither uses a gradient, and their grid lines are a slightly lighter Midnight.
- The charts below the band, the pipeline visual and the funnel, use the stage colors on white.
- Hovering over a chart shows the exact figures.

### Movement and keyboard

- Movement is short and has a purpose: a card lifting, a dialog opening, figures changing. It's turned off for people whose computer asks for reduced motion.
- Everything can be reached and used with the keyboard, and the focused item is clearly marked.

### Words

Plain business English, short labels and no exclamation marks. Buttons say what they do: "Add deal", "Save", "Delete contact". Errors say what to do next.

The brand has no logo, so the top bar has "Accountable" in Instrument Sans.

## 5. Architecture

```
Browser ──► Vite, 127.0.0.1:5173 ──/api──► FastAPI, 127.0.0.1:8000 ──► data/accountable.db
```

The browser talks only to Vite, which passes requests under `/api` to the backend. Everything comes from one address, so the backend never has to allow requests from other sites.

```
package.json            commands, with frontend/ as a workspace
pyproject.toml, uv.lock
scripts/dev.mjs         checks, installs and starts both servers
backend/app/
  main.py               app, security checks, error handling
  config.py             settings from the environment
  db.py, tables.py      connection and table definitions
  rules.py              stages, probabilities, late and funnel rules
  schemas.py            what the API accepts and returns
  routes/               one file per section
  sample_data.py        used by first start, seed and empty
backend/migrations/     Alembic
backend/tests/
frontend/src/
  api/                  requests and types
  components/           shared parts: table, dialogs, timeline
  pages/                one folder per section
e2e/
```

### Libraries

Current versions were checked on December 20, 2026, and the React libraries all accept React 19.

| Need | Choice |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Board | `@hello-pangea/dnd` (see C9) |
| Charts | Recharts |
| Forms | React Hook Form |
| Styling and basic components | Tailwind CSS and shadcn/ui, restyled to the brand |
| Icons | Lucide |
| Fonts | Fontsource packages |
| Database changes | Alembic |

### Main design choices

- **The browser loads whole lists.** With 500 records of each kind, searching and sorting in the browser is instant and needs no extra API. With many thousands, this would move to the backend.
- **The rules live in the backend.** Validation, probabilities, late deals, stage entries and customer status are decided there. The forms show the backend's messages and don't repeat the rules. The exceptions are filling in a stage's usual probability, which the API supplies, and adding up the board's figures, which must be instant.
- **Moves are sent one at a time, in order**, so dragging several cards quickly can't save them in the wrong order.
- **Two tabs editing the same record:** only the changed fields are sent, and the last save wins.
- **"Today" comes from the backend**, using the computer's own time zone. Tests can set it.

### Ready for later

- The database address is a setting, and the tables avoid features that only SQLite has, so Supabase's Postgres can replace it.
- Alembic updates the database when the app starts, so a new version keeps existing data.
- Every request passes through one place where a sign-in check can be added.

## 6. Data

Every table has a whole-number `id`, `created_at` and `updated_at`, except `stage_changes`, which has only an `id` and `changed_at`. Times are stored in UTC. Dates have no time.

**organizations**

| Field | Rules |
|---|---|
| name | Required, up to 200 characters. Two organizations can share a name |
| website | Optional. `http` or `https` only; `https://` is added if missing |
| industry | Optional, up to 100 characters. The form suggests industries already in use |
| notes | Optional, up to 5,000 characters |

**contacts**

| Field | Rules |
|---|---|
| name | Required, up to 200 characters |
| email | Optional. Must look like an email address |
| phone | Optional, up to 50 characters, in any format |
| job_title | Optional, up to 100 characters |
| organization_id | Required when adding (see C4). Emptied if the organization is deleted |
| status | `lead`, `qualified` or `customer`. Starts as `lead` |

**deals**

| Field | Rules |
|---|---|
| name | Required, up to 200 characters |
| organization_id | Required when adding (see C4). Emptied if the organization is deleted |
| main_contact_id | Optional. Can be from any organization; the form lists the deal's own organization first. Emptied if the contact is deleted |
| stage | One of the six. Starts as `new` |
| position | Place in its column |
| value_cents | Required, $0 to $1,000,000,000. Stored in cents to avoid rounding errors |
| probability | Whole number from 0 to 100 |
| expected_close_date | Required. A deal added as Won or Lost takes its actual date |
| actual_close_date | Set for Won and Lost, empty otherwise. Not in the future |

**activities**

| Field | Rules |
|---|---|
| contact_id, deal_id | Exactly one is set. Deleting that record deletes the activity |
| type | `note`, `call` or `email` |
| description | Required, up to 5,000 characters |
| occurred_at | Required. Not later than today |
| follow_up_date | Optional |
| follow_up_done | Yes or no. Always no without a follow-up date |

**stage_changes**: `deal_id`, `from_stage`, `to_stage` and `changed_at`. Written in the same transaction as the deal's change, and deleted with the deal.

**app_state**: one row recording that the sample data has been added. Emptying the app keeps this row, which is how R3 works.

The database itself enforces the links, the allowed values and the rule that an activity has exactly one owner.

### Sample data

About 25 organizations in 8 industries, 60 contacts, 70 deals and 150 activities. It's the same every time apart from its dates, and includes:

- deals won in each of the last 12 months, with an overall upward trend and some uneven months
- deals at every stage, including lost deals that reached different stages
- open deals closing over the next 3 months, and 4 that are late
- follow-ups: 4 overdue, 2 due today, 8 in the next 2 weeks, and some done
- stage changes that agree with each deal's dates and current stage

Companies and people are invented. Web and email addresses end in `.example`, and phone numbers use 555-01xx, so none can belong to anyone real.

## 7. API

Everything is JSON under `/api`.

| Request | What it does |
|---|---|
| `GET /organizations`, `/contacts`, `/deals` | Full list, with linked names and counts |
| `POST /organizations`, `/contacts`, `/deals` | Add |
| `GET /organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | One record and the records linked to it |
| `PATCH` the same addresses | Change the fields sent |
| `DELETE` the same addresses | Delete, following the rules above |
| `POST /deals/{id}/move` | Move a card: `stage`, `before_id` (the card below it, or none for last place) and `actual_close_date` for Won or Lost |
| `GET /contacts/{id}/timeline`, `/deals/{id}/timeline` | Activities and stage changes, newest first |
| `POST /activities`, `PATCH` and `DELETE /activities/{id}` | Log, edit, mark done, delete |
| `GET /dashboard` | Every dashboard figure, the follow-ups and the recent activity |
| `GET /stages` | Stages in order, with names and usual probabilities, and today's date as the backend sees it |
| `GET /health` | Tells the start command that the backend is ready |

- Lists include what the delete dialogs need, such as the number of contacts, deals and activities.
- Deals include `is_late`, and follow-ups include whether they're overdue, due today or upcoming.
- A change to Won or Lost without an actual close date is refused, whichever request makes it.
- A change that affects several records either happens completely or not at all.

Errors all have one shape. Refused input is 422, a missing record 404, a blocked request 403 and an unexpected failure 500.

```json
{ "message": "Check the highlighted fields.", "fields": { "email": "Enter a valid email address." } }
```

## 8. Security

There's no sign-in, so these are what protect the data.

| Risk | Protection |
|---|---|
| Other computers | Both servers listen on `127.0.0.1` only |
| Other websites open in the browser | No cross-origin access is allowed. The backend refuses requests whose `Host` isn't `localhost` or `127.0.0.1`, which stops a site from pointing its own name at this computer. It also refuses changes whose `Origin` isn't the app's own address, or that aren't JSON |
| The app being shown inside another site | Headers forbid framing |
| The development server handing out files | Vite can serve only the frontend and its libraries, so it can't hand out the database |
| Bad input | Every field is checked for type, length and allowed values, and unknown fields are refused |
| Scripts in text | React shows all text as plain text, and `dangerouslySetInnerHTML` isn't used. Websites are links only if they're `http` or `https` |
| SQL injection | SQLAlchemy Core only, with no SQL built from text |
| Details leaking | Errors shown to people are general. Logs have the type and place of an error, never the data. FastAPI's documentation pages are off, since they also need the internet |
| Secrets and data in git | The database is in `data/`, and `.gitignore` already covers database and `.env` files. The MVP needs no secrets |
| Vulnerable libraries | `package-lock.json` and `uv.lock` are committed. `npm audit` and `pip-audit` find nothing of high severity or above when the MVP is called done |

Other programs running on the same computer can still reach the app. Closing that gap needs sign-in, which is for later.

## 9. Testing and acceptance

`npm test` runs everything, using its own database and ports, so it never touches real data and works while the app is running.

- **pytest:** every rule in sections 2, 6 and 8, the dashboard's figures against a small set of data worked out by hand, the delete rules, and the sample data.
- **Vitest:** the board's figures, formats, search and sorting, and the forms' error messages.
- **Playwright, in Chrome:** the journeys below, with the test failing on any browser console error.

| Intent's success criterion | How it's checked |
|---|---|
| 1. Starts with one command | By hand from a fresh copy, with no libraries installed. Windows and Linux need someone to try them, or an automated run on each |
| 2. Add, find, sort, edit, delete, reset, empty | Playwright for each table, including after a refresh and a restart; every screen opened when empty |
| 3. Status filter and linked records | Playwright |
| 4. Pipeline | Playwright with real drags: between columns, within a column, to Won and Lost, and cancelling |
| 5. Timelines and follow-ups | pytest for order and content, Playwright for logging one and marking it done |
| 6. Dashboard figures | pytest for the sums, Playwright for winning a deal and seeing the figures change |
| 7. Looks and brand | Each screen checked by eye against section 4, at 1280 and 1440 pixels wide. The dashboard and pipeline are compared with `2-midnight-final.html` using Playwright |
| 8. Used end to end in a browser | A full run through every section and action by hand, with the console open |
| 9. Impressive in a demo | Felix's judgment |
| 10. Security | pytest for section 8's refusals, Playwright for text containing scripts, then the two library checks. Reaching the app from another computer is tried by hand |
| 11. Speed with 500 records | A separate timed run with 500 of each record, against S1 and S2 |

Not in the MVP: everything the intent lists under "Not in the MVP".
