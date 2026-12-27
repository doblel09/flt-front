// Receptor simulado del aviso de orden completada (028.6), SOLO para el E2E: hace el papel de n8n sin n8n ni WhatsApp.
// Escucha en la red interna del compose. Acepta POST, verifica la firma X-Flt-Signature = sha256=HMAC-SHA256(secreto, "{X-Flt-Timestamp}.{cuerpo}")
// con un secreto de PRUEBA (variable NOTICE_SIGNING_SECRET, ficticia, definida en el compose) y guarda en memoria los últimos avisos.
// GET /received los devuelve para que el spec compruebe qué llegó. No guarda ni muestra el secreto.
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const secret = process.env.NOTICE_SIGNING_SECRET ?? "";
const port = Number(process.env.PORT ?? 8090);
const MAX_KEPT = 100;
const received = [];

function signatureIsValid(timestamp, body, signature) {
  if (!secret || !timestamp || !signature) return false;
  const expected = Buffer.from(`sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`);
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (request.method === "GET" && url.pathname === "/received") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(received));
    return;
  }
  if (request.method === "GET" && url.pathname === "/health") {
    response.writeHead(200).end("ok");
    return;
  }
  if (request.method === "POST" && url.pathname === "/hook") {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      const timestamp = request.headers["x-flt-timestamp"];
      const signature = request.headers["x-flt-signature"];
      const valid = signatureIsValid(timestamp, body, signature);
      received.push({ valid, timestamp: timestamp ?? null, noticeId: request.headers["x-flt-notice-id"] ?? null, body });
      if (received.length > MAX_KEPT) received.shift();
      response.writeHead(valid ? 200 : 401).end();
    });
    return;
  }
  response.writeHead(404).end();
}).listen(port, "0.0.0.0");
