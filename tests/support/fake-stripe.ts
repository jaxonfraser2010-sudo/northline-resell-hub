/**
 * TEST ONLY. Stands in for Stripe so checkout can be exercised without real keys.
 * It keeps sessions in memory and, when STRIPE_MOCK_URL is set, first passes every
 * request to Stripe's own mock server, which rejects parameters their API would refuse.
 */
import { createServer, type IncomingMessage, type Server } from "node:http";
import Stripe from "stripe";

type Session = {
  id: string;
  object: "checkout.session";
  status: "open" | "complete" | "expired";
  payment_status: "unpaid" | "paid";
  payment_intent: string | null;
  amount_total: number;
  currency: string;
  livemode: boolean;
  url: string;
  success_url: string;
  cancel_url: string;
  params: Record<string, string>;
};

const read = async (req: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString();
};

export class FakeStripe {
  sessions = new Map<string, Session>();
  /** Set to make the next session request fail, as if Stripe were down. */
  failNext = false;
  private byKey = new Map<string, string>();
  private count = 0;
  private server?: Server;
  private run = Date.now().toString(36);

  constructor(
    private options: { port: number; validator?: string; webhookUrl?: string; webhookSecret?: string },
  ) {}

  get base() {
    return `http://localhost:${this.options.port}`;
  }

  async start() {
    this.server = createServer((req, res) => {
      this.handle(req)
        .then(({ status = 200, body, html, location }) => {
          if (location) return res.writeHead(303, { location }).end();
          res.writeHead(status, { "content-type": html ? "text/html" : "application/json" }).end(html ?? JSON.stringify(body));
        })
        .catch((e) => res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ error: { type: "api_error", message: String(e) } })));
    });
    await new Promise<void>((r) => this.server!.listen(this.options.port, r));
  }

  stop() {
    this.server?.closeAllConnections();
    this.server?.close();
  }

  pay(id: string, amount?: number) {
    const s = this.sessions.get(id)!;
    s.status = "complete";
    s.payment_status = "paid";
    s.payment_intent = `pi_${id}`;
    if (amount !== undefined) s.amount_total = amount;
    return s;
  }

  /** Builds a request signed exactly as Stripe signs its webhooks. */
  static event(type: string, object: unknown, secret: string, id = `evt_${Math.random().toString(36).slice(2)}`) {
    const payload = JSON.stringify({ id, object: "event", type, data: { object }, livemode: false, created: Math.floor(Date.now() / 1000) });
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret });
    return { payload, signature, id };
  }

  async sendWebhook(type: string, object: unknown) {
    const { webhookUrl, webhookSecret } = this.options;
    if (!webhookUrl || !webhookSecret) return;
    const { payload, signature } = FakeStripe.event(type, object, webhookSecret);
    await fetch(webhookUrl, { method: "POST", body: payload, headers: { "stripe-signature": signature } });
  }

  private async handle(req: IncomingMessage): Promise<{ status?: number; body?: unknown; html?: string; location?: string }> {
    const url = new URL(req.url!, this.base);
    const body = await read(req);
    const [, first, id] = url.pathname.match(/^\/(pay)\/([\w-]+)$/) ?? [];

    // The stand-in for Stripe's hosted payment page.
    if (first === "pay" && id) {
      const s = this.sessions.get(id);
      if (!s) return { status: 404, html: "No such session" };
      if (req.method === "GET") {
        return {
          html: `<!doctype html><title>Stand-in payment page</title><h1>Stand-in payment page</h1><p id="amount">${s.amount_total}</p><p id="status">${s.status}</p>
<form method="post"><button name="do" value="pay">Pay</button></form><form method="post"><button name="do" value="pay-silent">Pay, webhook lost</button></form><a href="${s.cancel_url}">Back</a>`,
        };
      }
      if (s.status !== "open") return { status: 409, html: "Session is not open" };
      this.pay(id);
      if (body.includes("do=pay") && !body.includes("silent")) await this.sendWebhook("checkout.session.completed", s);
      return { location: s.success_url };
    }

    if (this.options.validator) {
      const check = await fetch(this.options.validator + url.pathname + url.search, {
        method: req.method,
        headers: { authorization: "Bearer sk_test_123", "content-type": req.headers["content-type"] ?? "application/x-www-form-urlencoded" },
        ...(req.method === "POST" ? { body } : {}),
      });
      if (!check.ok) return { status: check.status, body: await check.json() };
    }

    if (req.method === "POST" && url.pathname === "/v1/checkout/sessions") {
      if (this.failNext) {
        this.failNext = false;
        return { status: 400, body: { error: { type: "invalid_request_error", message: "Simulated outage" } } };
      }
      const key = String(req.headers["idempotency-key"] ?? "");
      if (key && this.byKey.has(key)) return { body: this.sessions.get(this.byKey.get(key)!) };
      const params = Object.fromEntries(new URLSearchParams(body));
      let total = 0;
      for (let i = 0; params[`line_items[${i}][quantity]`]; i++) {
        total += Number(params[`line_items[${i}][quantity]`]) * Number(params[`line_items[${i}][price_data][unit_amount]`]);
      }
      const sid = `cs_test_${this.run}_${++this.count}`;
      const s: Session = {
        id: sid, object: "checkout.session", status: "open", payment_status: "unpaid", payment_intent: null,
        amount_total: total, currency: params["line_items[0][price_data][currency]"]!, livemode: false,
        url: `${this.base}/pay/${sid}`, success_url: params.success_url!, cancel_url: params.cancel_url!, params,
      };
      this.sessions.set(sid, s);
      if (key) this.byKey.set(key, sid);
      return { body: s };
    }
    const match = url.pathname.match(/^\/v1\/checkout\/sessions\/([\w-]+)(\/expire)?$/);
    const s = match && this.sessions.get(match[1]!);
    if (!s) return { status: 404, body: { error: { type: "invalid_request_error", message: "No such session" } } };
    if (match[2]) {
      if (s.status !== "open") return { status: 400, body: { error: { type: "invalid_request_error", message: "Only open sessions can be expired" } } };
      s.status = "expired";
      await this.sendWebhook("checkout.session.expired", s);
    }
    return { body: s };
  }
}
