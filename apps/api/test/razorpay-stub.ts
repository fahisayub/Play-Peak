import { createHmac } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';

/**
 * A small stand-in for the parts of Razorpay's API we use, so tests never reach the real one. It keeps orders,
 * payments and refunds in memory, checks the basic-auth key, and can be told to fail.
 */
export interface StubPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method: string;
}

export interface StubRequest {
  method: string;
  path: string;
  headers: IncomingMessage['headers'];
  body: Record<string, unknown>;
}

interface StubOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
}

interface StubRefund {
  id: string;
  payment_id: string;
  key: string;
}

type Reply = { status: number; body: unknown };

const fail = (status: number, code: string, description: string): Reply => ({
  status,
  body: { error: { code, description } },
});

/** The stand-in's state and its answers. Kept as a class so each Razorpay call is one small method. */
class StubState {
  orders: StubOrder[] = [];
  payments: StubPayment[] = [];
  refunds: StubRefund[] = [];
  requests: StubRequest[] = [];
  failures: { status: number; times: number; match: RegExp }[] = [];
  private readonly expected: string;

  constructor(keyId: string, keySecret: string) {
    this.expected = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  }

  createOrder(body: Record<string, unknown>): Reply {
    const receipt = String(body.receipt ?? '');
    if (body.unique_receipt && this.orders.some((order) => order.receipt === receipt)) {
      return fail(400, 'BAD_REQUEST_ERROR', 'Order with this receipt already exists.');
    }
    const order = {
      id: `order_${this.orders.length + 1}`,
      amount: Number(body.amount),
      currency: String(body.currency),
      receipt,
    };
    this.orders.push(order);
    return { status: 200, body: order };
  }

  ordersByReceipt(query: string): Reply {
    const receipt = new URLSearchParams(query).get('receipt');
    return {
      status: 200,
      body: { items: this.orders.filter((order) => order.receipt === receipt) },
    };
  }

  capture(payment: StubPayment, body: Record<string, unknown>): Reply {
    if (payment.status !== 'authorized') {
      return fail(400, 'BAD_REQUEST_ERROR', 'This payment has already been captured.');
    }
    if (body.amount !== payment.amount) {
      return fail(400, 'BAD_REQUEST_ERROR', 'The amount does not match.');
    }
    payment.status = 'captured';
    return { status: 200, body: payment };
  }

  refund(payment: StubPayment, key: string): Reply {
    const same = this.refunds.find((item) => item.payment_id === payment.id && item.key === key);
    if (same) return { status: 200, body: { id: same.id } };
    if (payment.status === 'refunded') {
      return fail(400, 'BAD_REQUEST_ERROR', 'The payment has been fully refunded already.');
    }
    const made = { id: `rfnd_${this.refunds.length + 1}`, payment_id: payment.id, key };
    this.refunds.push(made);
    payment.status = 'refunded';
    return { status: 200, body: { id: made.id } };
  }

  private paymentCall(request: StubRequest, parts: string[]): Reply {
    const payment = this.payments.find((item) => item.id === parts[2]);
    if (!payment) return fail(404, 'BAD_REQUEST_ERROR', 'Not found.');
    const action = parts[3];
    if (!action) return { status: 200, body: payment };
    if (action === 'capture') return this.capture(payment, request.body);
    if (action === 'refund') {
      return this.refund(payment, String(request.headers['x-refund-idempotency']));
    }
    const own = this.refunds.filter((item) => item.payment_id === payment.id);
    return { status: 200, body: { items: own } };
  }

  private route(request: StubRequest): Reply {
    const [pathname = '', query = ''] = request.path.split('?');
    const parts = pathname.split('/').filter(Boolean);
    if (pathname === '/v1/orders') {
      return request.method === 'POST'
        ? this.createOrder(request.body)
        : this.ordersByReceipt(query);
    }
    if (parts[1] === 'orders' && parts[3] === 'payments') {
      return {
        status: 200,
        body: { items: this.payments.filter((item) => item.order_id === parts[2]) },
      };
    }
    if (parts[1] === 'payments') return this.paymentCall(request, parts);
    return fail(404, 'BAD_REQUEST_ERROR', 'Not found.');
  }

  answer(request: StubRequest): Reply {
    this.requests.push(request);
    if (request.headers.authorization !== this.expected) {
      return fail(401, 'BAD_REQUEST_ERROR', 'The api key provided is invalid.');
    }
    const broken = this.failures.find((item) => item.times > 0 && item.match.test(request.path));
    if (broken) {
      broken.times--;
      return fail(broken.status, 'SERVER_ERROR', 'Something went wrong.');
    }
    return this.route(request);
  }

  /** A shopper's attempt at an order: `authorized` (set aside by the bank) or `captured` (taken). */
  pay(orderId: string, status: StubPayment['status'], method: string): StubPayment {
    const order = this.orders.find((item) => item.id === orderId);
    if (!order) throw new Error(`No order ${orderId}`);
    const made = {
      id: `pay_${this.payments.length + 1}`,
      order_id: orderId,
      amount: order.amount,
      currency: order.currency,
      status,
      method,
    };
    this.payments.push(made);
    return made;
  }
}

/**
 * A few extra doors for the end-to-end run, where a browser stands in for Razorpay's payment window and needs to
 * make a payment appear and get the signature Razorpay would have given it. They are not part of Razorpay's API.
 */
function control(
  state: StubState,
  secret: string,
  request: { path: string; body: Record<string, unknown> },
): Reply {
  const { path, body } = request;
  if (path === '/__control/health') return { status: 200, body: { ok: true } };
  if (path !== '/__control/pay') return fail(404, 'BAD_REQUEST_ERROR', 'Not found.');
  const made = state.pay(
    String(body.orderId),
    body.status === 'authorized' ? 'authorized' : 'captured',
    'upi',
  );
  const signature = createHmac('sha256', secret)
    .update(`${made.order_id}|${made.id}`)
    .digest('hex');
  return {
    status: 200,
    body: {
      razorpay_payment_id: made.id,
      razorpay_order_id: made.order_id,
      razorpay_signature: signature,
    },
  };
}

function serve(state: StubState, secret: string): Server {
  return createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      const method = req.method ?? 'GET';
      const path = req.url ?? '/';
      const cors = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type',
      };
      if (method === 'OPTIONS') return void res.writeHead(204, cors).end();
      const reply = path.startsWith('/__control/')
        ? control(state, secret, { path, body })
        : state.answer({ method, path, headers: req.headers, body });
      res.writeHead(reply.status, { 'content-type': 'application/json', ...cors });
      res.end(JSON.stringify(reply.body));
    });
  });
}

export function startRazorpayStub(
  keyId: string,
  keySecret: string,
  port = 0,
): Promise<RazorpayStub> {
  const state = new StubState(keyId, keySecret);
  const server = serve(state, keySecret);
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const { port: bound } = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${bound}`,
        orders: state.orders,
        payments: state.payments,
        requests: state.requests,
        pay: (orderId, status, method = 'upi') => state.pay(orderId, status, method),
        /** The next `times` calls whose path matches answer with this status. */
        failNext: (match, status, times = 1) => void state.failures.push({ match, status, times }),
        close: () => new Promise<void>((done) => void server.close(() => done())),
      });
    });
  });
}

export interface RazorpayStub {
  url: string;
  orders: StubOrder[];
  payments: StubPayment[];
  requests: StubRequest[];
  pay(orderId: string, status: StubPayment['status'], method?: string): StubPayment;
  failNext(match: RegExp, status: number, times?: number): void;
  close(): Promise<void>;
}
