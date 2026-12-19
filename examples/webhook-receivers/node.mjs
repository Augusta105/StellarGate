import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const secret = process.env.WEBHOOK_SECRET;
if (!secret) throw new Error("Set WEBHOOK_SECRET before starting the receiver");

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhook") {
    res.writeHead(404).end();
    return;
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks);
  const timestamp = req.headers["x-stellargate-timestamp"];
  const signature = req.headers["x-stellargate-signature"];
  const seconds = Number(timestamp);
  if (!/^\d+$/.test(timestamp || "") || Math.abs(Date.now() / 1000 - seconds) > 300) {
    res.writeHead(401).end("stale or missing timestamp");
    return;
  }
  const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(raw).digest();
  const supplied = Buffer.from(signature || "", "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    res.writeHead(401).end("invalid signature");
    return;
  }
  try {
    const { event, payment_id: paymentId } = JSON.parse(raw.toString("utf8"));
    console.log("verified webhook", { event, paymentId });
    res.writeHead(200).end("ok");
  } catch {
    res.writeHead(400).end("invalid JSON");
  }
}).listen(Number(process.env.PORT || 8080), "127.0.0.1", () => {
  console.log(`Listening on http://127.0.0.1:${process.env.PORT || 8080}/webhook`);
});
