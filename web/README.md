# Next.js Telco NBA UI

This is the Next.js interface for the Complaint-to-Action analytics pipeline.

## Run

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:3000`.

End-to-end call center flow:

`http://localhost:3000/flow`

## ChatGPT API

The UI works without an API key for dashboard browsing. To enable ChatGPT-assisted response generation:

```bash
cp .env.example .env.local
# edit OPENAI_API_KEY
npm run dev
```

The API route uses OpenAI's Responses API and keeps the customer context server-side.

Do not put API keys in source files or commit `.env.local`.
