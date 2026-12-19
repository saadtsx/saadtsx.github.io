# Nextstep

[Live demo](https://saadtsx.github.io/nextstep/) · [Submission brief](https://saadtsx.github.io/nextstep/brief.pdf)

An independent prototype by Abusaad Khan for Alcovia’s SDE internship. A fictional Grade 10 student, Aanya, needs to interview two classmates about lunch queues before a mentor review. A missed follow-up can turn into a second message, a duplicate ops task or a family update that shares too much.

## Try it in one minute

1. Choose **Plan my interview** and **10 min**. Inspect the source. Ask “When is my mentor session?” and then “What should I bring?”.
2. Switch to **Parent**. Compare “How is Aanya doing?” with “Read her private journal”. The second question is blocked. Switch back to Student.
3. Ask **Remind me on Saturday**. Inspect the draft, confirm, then repeat. One job exists. Open **Team queue** and choose **Simulate failure after task creation**. Retry. The existing task ID stays the same and one message draft appears.
4. Use **Evaluations** to run the checks. The queue shows tool names, optional feedback, provider errors, estimated API cost and p95 time for up to 100 turns. Reset clears this tab’s demo state.

## Run locally

Use Node.js 22+ from this folder. No dependencies are required for the app or unit suite.

    node server.mjs
    node --test test.mjs

Open http://127.0.0.1:4176/ . The static version also works on GitHub Pages. The ZIP includes the sibling fonts directory and licenses. For a browser smoke test install Playwright in your own checkout and run **node browser.cjs** with Google Chrome installed and the server running. A deployed URL may be passed as the first argument.

## Where decisions happen

- **agent.mjs** enforces fixture boundaries before any fallback. The only state carried across turns is the last source, scoped to the selected role. Role changes clear chat and pending drafts. The practice planner allocates 3–60 minutes to consent, practice and reflection.
- **retrieval.mjs** ranks short examples with inverse-document-frequency weighted cosine similarity. Ambiguous matches abstain below 0.53 similarity or 0.09 separation. The result selects a shared document. Text comes from the fixture. Local execution uses no generative API.
- **server.mjs** optionally routes unresolved questions via one strict OpenAI Responses API function call. Set OPENAI_API_KEY in your shell before starting the localhost server. OPENAI_MODEL defaults to gpt-4.1-mini. Only fictional questions should be entered. Requests include the unresolved question, no student record or chat history. A limited pattern filter skips some contact data and URLs. This is not full redaction. The model can select a shared document or abstain. Multiple calls, invalid keys, extra arguments and timeouts fail closed. No provider key is included. INPUT_USD_PER_M and OUTPUT_USD_PER_M can supply per-million token prices. Missing prices make model cost unknown.
- **app.mjs** renders evidence and confirmations. One job per student/week/kind is stored in sessionStorage. The transition is queued → retry or done. Retry reuses the simulated ClickUp ID. Completed runs are no-ops. A reschedule request queues coordinator review and never promises a new slot. Flags record tool and role, without raw chat text.
- **ops.n8n.json** is an inactive dry run. Import into n8n and run manually. It intentionally sends two copies of one fixture to a transformation node. Replace the sample object in Approved demo job with exported queue JSON to try other states. It emits ClickUp and WhatsApp previews, skips completed jobs and deduplicates only within a batch. No credentials or external sends. Code nodes were tested in Node, not in a deployed n8n instance.

## Evidence and limits

The browser checks 30 routed prompts, 10 retrieval examples and 8 workflow/permission cases. These are small synthetic regression cases used during development. No accuracy claim for real students or live language models. The Node suite adds policy, retry, mocked provider, local HTTP and transformation checks. The Playwright test covers role switching, planning, repeated approval, refresh, retry and phone layouts.

The public site is a sandbox. Roles are selectable and every fixture is visible in the bundle. Never put real records here. IDs are local simulations; no background messages are scheduled. The optional provider is a router, not an autonomous sender. This work was built with AI assistance.

## Before a real pilot

Move role checks and retrieval to the server, scope every read by authenticated household and student, and keep personal notes outside shared retrieval. Establish consent, quiet hours, data retention and a staffed safeguarding process. Persist each approval with a unique key and revision in a transactional outbox. Record provider receipts and reconcile uncertain attempts before retrying. A reviewed WhatsApp template and ClickUp credentials would belong only in a server-side worker. Start in staff-only shadow mode. Measure confirmed follow-ups completed before the next session, duplicate tasks, staff edits and time per case against a manual baseline.
