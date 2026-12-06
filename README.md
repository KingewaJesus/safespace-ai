# SafeSpace AI — first working prototype

A website chatbot prototype for age-appropriate sexual-health education and trauma-informed survivor support.

## Requirements

- Python 3.10+
- An OpenAI API key (API usage is billed separately from a ChatGPT subscription)
- Internet connection for AI responses

## Run locally (Windows PowerShell)

1. Extract this folder.
2. Open the folder in VS Code.
3. Open the VS Code terminal.
4. Create a virtual environment:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

5. Install dependencies:

   ```powershell
   pip install -r requirements.txt
   ```

6. Copy `.env.example` to `.env`.
7. Open `.env` and replace the placeholder with your own API key. Never share or commit this file.
8. Start the app:

   ```powershell
   uvicorn main:app --reload
   ```

9. Open http://127.0.0.1:8000 in your browser.

## What works in this prototype

- Responsive website interface
- Topic suggestion buttons
- AI responses through the OpenAI Responses API
- Conversation context held in browser memory while the page is open
- Clear/new conversation controls
- Basic urgent-language routing prompt
- No application database and no server-side conversation history

## Important limitations — not ready for public launch

This is a learning prototype, not a clinical or crisis-support product.

Before real users, especially minors, use it:
- Have sexual-health content reviewed by qualified clinicians.
- Have survivor-support flows reviewed by trauma-informed professionals and child safeguarding experts.
- Build and test a verified referral directory for each launch location; do not invent helplines.
- Add robust crisis and abuse escalation, human handoff, moderation, abuse prevention, rate limiting, monitoring without sensitive content, and incident response.
- Conduct a privacy impact assessment and obtain legal advice on Kenya's Data Protection Act, child protection, consent, retention, cross-border processing, and provider terms.
- Define a safeguarding protocol for disclosures involving minors. Do not promise secrecy.
- Add security controls, HTTPS, CSRF protections where applicable, authentication only if needed, and secure deployment configuration.
- Test for hallucinations, bias, unsafe medical advice, prompt injection, and harmful responses with expert-created test cases.
- Confirm the AI provider's current data handling and retention terms before processing sensitive user content.

## Architecture

Browser (HTML/CSS/JS) → FastAPI backend → OpenAI Responses API.

The OpenAI API key stays on the backend in `.env`; it must never be placed in frontend JavaScript. The browser sends recent conversation messages to the backend. The backend does not write them to a database.

## API reference

The backend uses the official OpenAI Python SDK and Responses API. See:
https://developers.openai.com/api/reference/python
