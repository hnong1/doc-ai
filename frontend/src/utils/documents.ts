const DOCUMENT_API = process.env.REACT_APP_DOCUMENT_API_URL || "http://localhost:8000";

export interface DocumentInfo {
  document_id: string;
  name: string;
}

export type Operation = "question" | "summary" | "details" | "actions";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("token");
  if (!token) throw new Error("Sign in to access your documents.");

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${DOCUMENT_API}${path}`, { ...options, headers });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "The document request failed.");
  }
  return data as T;
}

export function listDocuments(signal: AbortSignal) {
  return request<DocumentInfo[]>("/documents", { signal });
}

export function uploadDocument(file: File) {
  const body = new FormData();
  body.append("file", file);
  return request<DocumentInfo>("/documents", { method: "POST", body });
}

export function analyzeDocument(id: string, operation: Operation, question: string) {
  return request<{ answer: string }>(`/documents/${encodeURIComponent(id)}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ operation, question }),
  });
}
