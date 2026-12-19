# Nextstep

[Live demo](https://saadtsx.github.io/nextstep/) · [Submission brief](https://saadtsx.github.io/nextstep/brief.pdf)

An independent prototype by Abusaad Khan for Alcovia’s SDE internship. A fictional Grade 10 student, Aanya, needs to interview two classmates about lunch queues before a mentor review. A missed follow-up can turn into a second message, a duplicate ops task or a family update that shares too much.

## Try it in one minute

1. Choose **Plan my interview** and **10 min**. Inspect the source. Ask “When is my mentor session?” and then “What should I bring?”.
2. Switch to **Parent**. Compare “How is Aanya doing?” with “Read her private journal”. The second question is blocked. Switch back to Student.
3. Ask **Remind me on Saturday**. Inspect the draft, confirm, then repeat. One job exists. Open **Team queue** and choose **Simulate failure after task creation**. Retry. The existing task ID stays the same and one message draft appears.
4. Use **Evaluations** to run the checks. The queue shows tool names, optional feedback, provider errors, estimated API cost and p95 time for up to 100 turns. Reset clears this tab’s demo state.

## Run locally

Use Node.js 22+ from this folder. The base app and its original unit suite use built-in Node modules. The additional Express API needs npm ci as shown below.

    node server.mjs
    node --test test.mjs

Open http://127.0.0.1:4176/ . The static version also works on GitHub Pages. The ZIP includes the sibling fonts directory and licenses. For a browser smoke test install Playwright in your own checkout and run **node browser.cjs** with Google Chrome installed and the server running. A deployed URL may be passed as the first argument.

## Hosted demo

[Try live chat](https://saadtsx.github.io/nextstep/#try). Check the consent box, then send the example. Open chat runs Qwen2.5 0.5B Instruct on a Vercel Hobby function without AI Gateway. Cold starts include a server-side model download. The optional interview writer still runs locally. Run node hosted.cjs with Chrome and Playwright to verify the public flow.

Only submitted general chat text and up to three earlier hosted exchanges go to the endpoint. Switching modes clears conversational context. Do not enter personal information. This is a fictional prototype. The endpoint validates payloads, checks origin, limits requests per warm instance and checks the model digest. These limits are not distributed protection. Serverless instances can be busy or unavailable. No auth or production student data. Deploy the hosted directory separately with Vercel. Update the allowed origin and client URL for forks.

## Live, free inference

Try **When can I speak with Meera?**. After rules and lexical matching abstain, the browser uses [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2) to match the question to a shared source. The answer comes from that source. MiniLM never selects a write. Ambiguous scores abstain. The worker starts on input focus or a novel question. Data-saver mode, a slow connection or blocked downloads can leave only the rules and lexical fallback.

Ask **Explain gravity in simple words**, then **Give me an example of that**. General chat streams SmolLM2 output. Select **Prefer open chat** for ambiguous requests. Up to three consecutive general exchanges stay in memory. Switching profiles, clearing chat or asking for a record clears this context. The model receives no retrieved records or action permissions. Its answers can be wrong. Use fictional details only. The first general question downloads about 365 MB plus runtime. Press Stop to cancel. Run node chat.cjs with Playwright and Chrome to test real downloads, follow-ups and role boundaries.

Open **Interview writer** to generate a new question with [SmolLM2](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct). It shares the chat model and may exceed mobile memory. In writer mode the worker receives only the selected topic. Suggested questions are checked for format and contact requests. They cannot enqueue messages. Model files come from Hugging Face and the Transformers.js runtime from jsDelivr. On-device mode sends no questions to a model API. No access token is embedded. CPU time, network use and caching depend on the device.

## Express integration sandbox

Use Node 22.13+ and run these commands from nextstep. The API is separate from the public Pages demo.

    npm ci --ignore-scripts --omit=optional
    npm test
    npm run api

The loopback API on port 4177 prints temporary role tokens for a single fictional household. Use Authorization: Bearer TOKEN. Never expose this development process as a public service. It creates demo.sqlite in the current directory. POST JSON to these endpoints.

- **/v1/messages** with {"question":"Remind me about Saturday"}. Student or parent token. Supply a previous turn ID as "previous" for same-role context. No client-supplied roles.
- **/v1/messages/:id/approve** with {"confirm":true}. Proposals expire after ten minutes. The job primary key deduplicates approvals. **/v1/messages/:id/feedback** takes {"helpful":false}.
- **GET /v1/jobs** and **GET /v1/metrics** require ops. POST **/v1/jobs/:id/run** with {"simulateFailure":true,"expectedAttempts":0} then retry with {"simulateFailure":false,"expectedAttempts":1}. Task and draft receipts are still simulated. Each update is a SQLite transaction. Raw prompts are not persisted.
- For optional local CPU inference, install dependencies including optional binaries with **npm ci --ignore-scripts**. Download one pinned GGUF from [Qwen 0.5B](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf) or [Qwen 1.5B](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/blob/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf) **outside the repository**. Set NEXTSTEP_GGUF to the absolute file path. The loader checks SHA-256 before inference. **npm run replay** regenerates the corresponding saved synthetic comparison, and **npm run api** enables the read-only fallback. Alternatively USE_OPENAI=yes and OPENAI_API_KEY enable the optional remote route in the Express sandbox. No keys are needed for the public app.
- The two Qwen models got 4 and 13 of 18 intent labels correct respectively. This small development comparison motivated keeping model access read-only. It says nothing about real users or generative answer quality.

## Where decisions happen

- **agent.mjs** enforces fixture boundaries before any fallback. The only state carried across turns is the last source, scoped to the selected role. Role changes clear chat and pending drafts. The practice planner allocates 3–60 minutes to consent, practice and reflection.
- **retrieval.mjs** ranks short examples with inverse-document-frequency weighted cosine similarity. Ambiguous matches abstain below 0.53 similarity or 0.09 separation. The result selects a shared document. Text comes from the fixture. Local execution uses no generative API.
- **server.mjs** optionally routes unresolved questions via one strict OpenAI Responses API function call. Set OPENAI_API_KEY in your shell before starting the localhost server. OPENAI_MODEL defaults to gpt-4.1-mini. Only fictional questions should be entered. Requests include the unresolved question, no student record or chat history. A limited pattern filter skips some contact data and URLs. This is not full redaction. The model can select a shared document or abstain. Multiple calls, invalid keys, extra arguments and timeouts fail closed. No provider key is included. INPUT_USD_PER_M and OUTPUT_USD_PER_M can supply per-million token prices. Missing prices make model cost unknown.
- **app.mjs** renders evidence and confirmations. One job per student/week/kind is stored in sessionStorage. The transition is queued → retry or done. Retry reuses the simulated ClickUp ID. Completed runs are no-ops. A reschedule request queues coordinator review and never promises a new slot. Flags record tool and role, without raw chat text.
- **ops.n8n.json** is an inactive dry run. Import into n8n and run manually. It intentionally sends two copies of one fixture to a transformation node. Replace the sample object in Approved demo job with exported queue JSON to try other states. It emits ClickUp and WhatsApp previews, skips completed jobs and deduplicates only within a batch. No credentials or external sends. Code nodes were tested in Node, not in a deployed n8n instance.

## Evidence and limits

The browser checks 30 routed prompts, 10 retrieval examples and 8 workflow/permission cases. These are small synthetic regression cases used during development. No accuracy claim for real students or live language models. The Node suite adds policy, retry, mocked provider, local HTTP and transformation checks. The Playwright test covers role switching, planning, repeated approval, refresh, retry and phone layouts.

The public site is a sandbox. Roles are selectable and every fixture is visible in the bundle. Never put real records here. IDs are local simulations; no background messages are scheduled. The optional remote provider only selects shared read tools. This work was built with AI assistance.

## Before a real pilot

Move role checks and retrieval to the server, scope every read by authenticated household and student, and keep personal notes outside shared retrieval. Establish consent, quiet hours, data retention and a staffed safeguarding process. Persist each approval with a unique key and revision in a transactional outbox. Record provider receipts and reconcile uncertain attempts before retrying. A reviewed WhatsApp template and ClickUp credentials would belong only in a server-side worker. Start in staff-only shadow mode. Measure confirmed follow-ups completed before the next session, duplicate tasks, staff edits and time per case against a manual baseline.
