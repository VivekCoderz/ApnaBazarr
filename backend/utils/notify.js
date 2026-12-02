// Push alert to the owners' phones when an order comes in, via ntfy.sh (free, no account).
// Set NTFY_TOPIC on the server to a long random name and subscribe to it in the ntfy app.
// Only the order ID, amount, payment type and item names are sent: no customer details.
const NTFY_TOPIC = process.env.NTFY_TOPIC;

// Returns a promise that always resolves (within ~3s). Callers await it before replying,
// because a serverless function is frozen once the response is sent.
function notifyNewOrder(order) {
  if (!NTFY_TOPIC || !order) return Promise.resolve();
  const items = (order.items || []).map(i => `${i.quantity} x ${i.name}${i.color ? ` (${i.color})` : ''}`).join(', ');
  const body = `${order.orderId} | Rs ${order.totalAmount} | ${order.paymentMethod}\n${items}`.slice(0, 900);
  return fetch(`https://ntfy.sh/${encodeURIComponent(NTFY_TOPIC)}`, {
    method: 'POST',
    headers: { Title: 'New Dhagaro order', Tags: 'package', Priority: 'high', Click: 'https://dhagaro.vercel.app/admin' },
    body,
    signal: AbortSignal.timeout(3000)
  }).then(() => {}, () => { /* an alert failure must never affect the order */ });
}

module.exports = { notifyNewOrder };
