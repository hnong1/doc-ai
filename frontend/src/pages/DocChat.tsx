import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  analyzeDocument,
  DocumentInfo,
  listDocuments,
  Operation,
  uploadDocument,
} from "../utils/documents";

interface Message {
  role: "user" | "ai";
  text: string;
}

const shortcuts = [
  { operation: "summary", label: "Summarize" },
  { operation: "details", label: "Extract key details" },
  { operation: "actions", label: "Suggest next steps" },
] as const;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export default function DocChat() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState("Loading documents…");
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigate = useNavigate();
  const messagesEnd = useRef<HTMLDivElement>(null);
  const signedIn = Boolean(localStorage.getItem("token"));
  const selected = documents.find((document) => document.document_id === selectedId);

  useEffect(() => {
    if (!signedIn) {
      setBusy("");
      return;
    }

    const controller = new AbortController();
    listDocuments(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setDocuments(items);
        setSelectedId(items[0]?.document_id ?? "");
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(errorMessage(failure));
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy("");
      });
    return () => controller.abort();
  }, [signedIn]);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, selectedId]);

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setBusy("Uploading document…");
    setError("");
    try {
      const document = await uploadDocument(file);
      setDocuments((items) => [document, ...items]);
      setSelectedId(document.document_id);
      setQuestion("");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy("");
    }
  }

  async function runAnalysis(operation: Operation, label: string, text = "") {
    if (!selected || busy) return;
    const id = selected.document_id;
    setBusy("Analyzing document…");
    setError("");
    try {
      const { answer } = await analyzeDocument(id, operation, text);
      setMessages((previous) => ({
        ...previous,
        [id]: [...(previous[id] || []), { role: "user", text: label }, { role: "ai", text: answer }],
      }));
      if (operation === "question") setQuestion("");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy("");
    }
  }

  function sendQuestion(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (text) void runAnalysis("question", text, text);
  }

  function logOut() {
    localStorage.removeItem("token");
    navigate("/login");
  }

  if (!signedIn) {
    return (
      <main className="min-h-screen grid place-items-center bg-purple-50 p-6">
        <div className="text-center">
          <h1 className="text-xl font-semibold mb-4">Sign in to analyze your documents</h1>
          <Link className="text-purple-700 underline" to="/login">Log in</Link>
          <span className="mx-3">or</span>
          <Link className="text-purple-700 underline" to="/signup">Create an account</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="flex h-screen font-sans text-gray-800">
      {sidebarOpen && (
        <aside className="flex w-52 shrink-0 flex-col bg-gradient-to-b from-pink-100 via-purple-100 to-blue-100 p-4 shadow-sm sm:w-64">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Documents</h2>
            <button aria-label="Close documents" onClick={() => setSidebarOpen(false)}>✕</button>
          </div>

          <input id="file-upload" type="file" accept=".pdf,.txt" className="sr-only"
            onChange={handleUpload} disabled={Boolean(busy)} />
          <label htmlFor="file-upload" className={`mb-2 rounded-xl bg-white/90 p-2 text-center shadow ${busy ? "opacity-50" : "cursor-pointer"}`}>
            Upload PDF or TXT
          </label>
          <p className="mb-4 text-xs text-gray-600">Up to 5 MB and 8,000 characters.</p>

          <ul className="mb-4 flex-1 space-y-1 overflow-y-auto">
            {documents.map((document) => (
              <li key={document.document_id}>
                <button
                  onClick={() => { setSelectedId(document.document_id); setQuestion(""); setError(""); }}
                  disabled={Boolean(busy)}
                  title={document.name}
                  aria-pressed={selectedId === document.document_id}
                  className={`w-full truncate rounded-xl p-2 text-left text-sm ${selectedId === document.document_id ? "bg-white/80 font-semibold" : "hover:bg-white/40"}`}
                >
                  {document.name}
                </button>
              </li>
            ))}
          </ul>

          <nav className="flex flex-col gap-2 text-sm">
            <Link to="/">Home</Link>
            <Link to="/translate">Translate</Link>
            <Link to="/settings">Settings</Link>
            <Link to="/support">Support</Link>
            <button onClick={logOut} className="text-left">Log out</button>
          </nav>
        </aside>
      )}

      <main className="flex min-w-0 flex-1 flex-col bg-gradient-to-br from-purple-50 via-pink-50 to-white">
        <header className="flex items-center gap-3 border-b p-4">
          {!sidebarOpen && <button aria-label="Open documents" onClick={() => setSidebarOpen(true)}>☰</button>}
          <h1 className="truncate font-semibold">{selected?.name || "Document chat"}</h1>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-label="Document responses">
          {selected && (messages[selectedId] || []).map((message, index) => (
            <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
              <p className={`max-w-xl whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm ${message.role === "user" ? "bg-purple-200" : "bg-white shadow-sm"}`}>
                {message.text}
              </p>
            </div>
          ))}
          {!selected && !busy && <p className="text-sm text-gray-600">Upload a document to get started.</p>}
          <div ref={messagesEnd} />
        </div>

        <div className="space-y-3 border-t bg-white/70 p-4">
          {busy && <p role="status" className="text-sm text-gray-600">{busy}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {shortcuts.map(({ operation, label }) => (
              <button key={operation} disabled={!selected || Boolean(busy)}
                className="rounded-xl bg-purple-100 px-3 py-2 text-sm disabled:opacity-50"
                onClick={() => void runAnalysis(operation, label)}>
                {label}
              </button>
            ))}
          </div>
          <form onSubmit={sendQuestion} className="flex gap-2">
            <input value={question} onChange={(event) => setQuestion(event.target.value)}
              aria-label="Question about the selected document" placeholder="Ask about this document…"
              maxLength={800} disabled={!selected || Boolean(busy)}
              className="min-w-0 flex-1 rounded-xl border border-gray-300 px-4 py-2" />
            <button type="submit" disabled={!selected || Boolean(busy) || !question.trim()}
              className="rounded-xl bg-purple-700 px-4 py-2 text-white disabled:opacity-50">
              Send
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
