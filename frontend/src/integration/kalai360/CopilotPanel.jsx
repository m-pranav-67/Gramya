import React, { useState } from 'react';
import { kalai360Api } from './kalai360Api';

const SUGGESTED_QUESTIONS = [
  'Which orders are at risk of missing their deadlines?',
  'Which materials should we procure?',
  'Which clusters have unused production capacity?',
];

export default function CopilotPanel({ orderContext = {} }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleAsk(qText) {
    const text = (qText || question).trim();
    if (!text) return;

    setLoading(true);
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text }]);
    if (!qText) setQuestion('');

    try {
      const res = await kalai360Api.queryCopilot(text, orderContext);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          intent: res.intent,
          suggestedActions: res.suggestedActions || [],
          providerUsed: res.providerUsed,
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, background: '#fff' }}>
      <h3 style={{ marginTop: 0 }}>KALAI360 AI Operations Copilot</h3>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => handleAsk(q)}
            style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', cursor: 'pointer' }}
          >
            {q}
          </button>
        ))}
      </div>

      <div style={{ maxHeight: 260, overflowY: 'auto', marginBottom: 12 }}>
        {messages.map((m, idx) => (
          <div key={idx} style={{ marginBottom: 10, textAlign: m.role === 'user' ? 'right' : 'left' }}>
            <div
              style={{
                display: 'inline-block',
                padding: '8px 12px',
                borderRadius: 8,
                background: m.role === 'user' ? '#14532d' : '#f1f5f9',
                color: m.role === 'user' ? '#fff' : '#0f172a',
              }}
            >
              <div>{m.text}</div>
              {m.suggestedActions?.length > 0 && (
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12 }}>
                  {m.suggestedActions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
        {loading && <div>Analyzing ERP data...</div>}
        {error && <div style={{ color: '#dc2626' }}>Error: {error}</div>}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about orders, risks, materials, or capacity..."
          style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => handleAsk()}
          style={{ padding: '8px 16px', borderRadius: 6, background: '#14532d', color: '#fff', border: 'none' }}
        >
          Ask
        </button>
      </div>
    </div>
  );
}
