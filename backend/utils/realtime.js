// Small in-process SSE hub. It fits the current single Node server and keeps
// event subscriptions private; use a shared pub/sub adapter if the app scales.
const clients = new Map();

export function subscribe(userId, res) {
  const id = String(userId);
  if (!clients.has(id)) clients.set(id, new Set());
  clients.get(id).add(res);
  res.write("retry: 3000\\n\\n");
  return () => { clients.get(id)?.delete(res); if (!clients.get(id)?.size) clients.delete(id); };
}

export function publish(userId, event, payload) {
  for (const res of clients.get(String(userId)) || []) res.write(`event: ${event}\\ndata: ${JSON.stringify(payload)}\\n\\n`);
}

export function revokeConversation(a, b) {
  publish(a, "conversation-revoked", { userId: String(b) });
  publish(b, "conversation-revoked", { userId: String(a) });
}
