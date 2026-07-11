import { useEffect, useState } from "react";
import {
  createSession,
  getMessages,
  listSessions,
  streamMessage,
} from "./api";
import type { Message } from "./api";

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<{ id: string }[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    init();
  }, []);

  async function init() {
    const allSessions = await listSessions();
    setSessions(allSessions);

    let sid = localStorage.getItem("session_id");
    if (!sid || !allSessions.find((s) => s.id === sid)) {
      sid = allSessions.length > 0 ? allSessions[0].id : await createSession();
      localStorage.setItem("session_id", sid);
    }
    await switchSession(sid);
  }

  async function switchSession(sid: string) {
    setSessionId(sid);
    localStorage.setItem("session_id", sid);
    const history = await getMessages(sid);
    setMessages(history);
  }

  async function handleNewChat() {
    const sid = await createSession();
    setSessions((prev) => [{ id: sid }, ...prev]);
    await switchSession(sid);
  }

  async function handleSend() {
    if (!input.trim() || !sessionId) return;
    const userMsg: Message = {
      role: "user",
      content: input,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    // Placeholder assistant message we fill in as tokens arrive
    let assistantContent = "";
    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: "", created_at: new Date().toISOString() },
    ]);

    try {
      await streamMessage(sessionId, userMsg.content, (token) => {
        assistantContent += token;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: assistantContent,
            created_at: new Date().toISOString(),
          };
          return updated;
        });
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "sans-serif" }}>
      {/* Sidebar */}
      <div
        style={{
          width: 220,
          borderRight: "1px solid #ddd",
          padding: 12,
          overflowY: "auto",
        }}
      >
        <button onClick={handleNewChat} style={{ width: "100%", marginBottom: 12 }}>
          + New Chat
        </button>
        {sessions.map((s) => (
          <div
            key={s.id}
            onClick={() => switchSession(s.id)}
            style={{
              padding: 8,
              marginBottom: 4,
              borderRadius: 6,
              cursor: "pointer",
              background: s.id === sessionId ? "#e6e6e6" : "transparent",
              fontSize: 12,
              wordBreak: "break-all",
            }}
          >
            {s.id.slice(0, 8)}...
          </div>
        ))}
      </div>

      {/* Chat area */}
      <div style={{ flex: 1, maxWidth: 700, margin: "40px auto" }}>
        <h2>LLM Chat</h2>
        <div
          style={{
            border: "1px solid #ccc",
            borderRadius: 8,
            padding: 16,
            height: 400,
            overflowY: "auto",
            marginBottom: 12,
          }}
        >
          {messages.map((m, i) => (
            <div
              key={i}
              style={{
                textAlign: m.role === "user" ? "right" : "left",
                margin: "8px 0",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  background: m.role === "user" ? "#DCF8C6" : "#F1F0F0",
                  padding: "8px 12px",
                  borderRadius: 12,
                  maxWidth: "80%",
                  whiteSpace: "pre-wrap",
                }}
              >
                {m.content}
              </span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            style={{ flex: 1, padding: 8 }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Type a message..."
            disabled={loading}
          />
          <button onClick={handleSend} disabled={loading}>
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;