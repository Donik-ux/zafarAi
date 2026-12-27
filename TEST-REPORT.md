# VERTEX.AI · Ollama verification

Local release for the Apple M1 Mac with 8 GB RAM. Checked 18 December 2026.

| Check | Result |
| --- | --- |
| Local installation | Ollama 0.40.23, Qwen 3.5 2B and 4B Q4_K_M, Llama 3.2 1B, Qwen 2.5 Coder 1.5B |
| Next.js production build and TypeScript | Passed |
| Unit and database suite | 24 passed, 0 failed |
| Responsive interface | Chrome passed at 320 × 600, 390 × 844, 768 × 1024, 1280 × 720 and 1440 × 900 |
| Local inference | The real model returned 43 for 26 + 17 through the chat interface |
| Offline browser session | The browser test blocked all external requests and detected none during chat |
| History | A private server-side workspace restored messages after a page reload and after signing back in |
| Accounts | Tested registration, duplicate and incorrect credentials, project isolation, logout across two tabs, rejection of stale sessions, account switching, and Pro continuity after login. |
| Endpoint restrictions | Requests from another origin or with an unapproved model were rejected |
| Code generation | A fresh Chrome session automatically selected 4B for an Uzbek JavaScript request. A Python follow-up reused the same task from history. Both reviewed functions passed four cases each for stable deduplication and input preservation. |
| Model picker | Chrome selected each new model and received live responses. Qwen Coder returned a correct Python square function. Llama 3.2 1B incorrectly returned 17 for 12 + 13. Verify arithmetic independently. |
| Syntax repair | A simulated invalid JavaScript response triggered one local repair and returned the corrected block. |
| Cloud plans | Model eligibility, provider availability, and coding limits passed local policy tests. No live paid requests were made. |
| Local Pro | Pricing, pending status, expiry, one-month activation, duplicate receipt blocking and rejection tested with isolated records. |
| Payment interface | Checked at 320, 390 and 1440 pixels. An isolated Next.js instance with a separate SQLite database and synthetic data verified upload, a pending request, wrong-ID refusal, owner login, approval, and Pro activation in a second browser context. No real transfer or debit was made. |
| Owner access | Verified five-attempt limit, one-time code replay prevention, logout, session replacement, unauthorized review refusal, and origin checks. |
| Receipt privacy | Tested missing and invalid uploads, approved ID and image reuse, and removal of the processed image after a decision. The owner must verify bank deposits manually. |
| Local offers | Checked the four plan prices, yearly discount, server-side quote validation, daily limits and single-session administrator access. A free account generated an index.html via Ollama. A separate test server saved a price change and showed the revised amount. |
| Ultra | The initial live trial was slow on this Mac. The revised short-request and complex-request routing was verified using mocked model responses. |
| Launcher | Verified with both local services running, using VERTEX_NO_OPEN=1 |

The local configuration sends prompts to Ollama on loopback only. No paid AI keys or cloud login are required. The source ZIP excludes all secrets, the Ollama runtime, dependencies and model weights. A new installation requires an internet connection to download these once.

The small model can produce incorrect facts and awkward Uzbek. Verify important information and review generated source before running it. Full website, mobile generation, and every attachment format were not tested end to end in this release. Cloud integrations, live payments and public hosting are outside the local verification.
