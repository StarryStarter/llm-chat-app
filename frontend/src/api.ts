import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
export interface Message {
  role: string;
  content: string;
  created_at: string;
}

export async function createSession(): Promise<string> {
  const res = await axios.post(`${API_URL}/sessions`);
  return res.data.id;
}

export async function sendMessage(
  sessionId: string,
  message: string
): Promise<Message> {
  const res = await axios.post(`${API_URL}/chat`, {
    session_id: sessionId,
    message,
  });
  return res.data;
}

export async function getMessages(sessionId: string): Promise<Message[]> {
  const res = await axios.get(`${API_URL}/sessions/${sessionId}/messages`);
  return res.data;
}

export async function listSessions(): Promise<{ id: string }[]> {
  const res = await axios.get(`${API_URL}/sessions`);
  return res.data;
}

export async function streamMessage(
  sessionId: string,
  message: string,
  onToken: (token: string) => void
): Promise<void> {
  const response = await fetch(`${API_URL}/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, message }),
  });

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    onToken(text);
  }
}