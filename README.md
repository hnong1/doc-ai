# Doc-AI

Doc-AI lets a signed-in user upload a text-based PDF or TXT file, ask a question about it, generate a summary, extract key details, or request suggested next steps.

## Run locally

Install Docker Desktop and [Ollama](https://ollama.com/download). In the Ollama app or a terminal, start Ollama and download the model:

```sh
ollama pull qwen2.5:3b
```

In the repository root, create a local `.env` with a JWT signing secret shared by both API services. If you already have a secret configured, keep using it so existing logins remain valid.

```sh
if [ ! -e .env ]; then
  (umask 077 && printf 'JWT_SECRET=%s\n' "$(openssl rand -hex 32)" > .env)
fi
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000), create an account, sign in, and choose **AI Chatbot**. Upload a short PDF or TXT file, then ask a question or choose an analysis action. The model runs in Ollama on your host machine. Based on your Docker platform, you may need to configure Ollama to accept connections from its Docker bridge. Set `LLM_BASE_URL` in `.env` if your Ollama address differs from `http://host.docker.internal:11434/v1`.

A small demo document can contain “The project kickoff is April 3. Send the agenda to Jordan by April 1.” Ask “What is due April 1?” and try **Summarize**, **Extract key details**, and **Suggest next steps**.

To use a different Ollama model, pull it and set `LLM_MODEL` in `.env`. A hosted OpenAI-compatible endpoint is optional. Set `LLM_BASE_URL`, `LLM_MODEL`, and `OPENAI_API_KEY` only when using a provider that requires an API key. The default setup needs no hosted key.

## How document analysis works

1. The React interface sends the selected file to FastAPI. FastAPI verifies the token issued by the existing Express login service and extracts text using pypdf or UTF-8 decoding.
2. FastAPI stores the extracted text and filename in DynamoDB. The partition key is the authenticated user ID and the sort key is the document ID. Listing queries the user partition and analysis reads the individual document by both keys.
3. The analysis endpoint retrieves the selected document, includes its text in a prompt for the selected task, and calls Ollama's OpenAI-compatible chat endpoint. React displays the returned result.
4. Express and MongoDB still handle accounts. Docker Compose uses DynamoDB Local for document text and metadata. The default setup runs locally.

This first version passes the full extracted text to the model. Files are limited to 5 MB, 30 PDF pages, and 8,000 characters of extracted text. Image-only PDFs need OCR before upload. The prompts ask the model to stay grounded in the document, but users should verify important outputs against the original.
