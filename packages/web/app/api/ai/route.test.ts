import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";
import { cleanString, extractJson, safeCopyLine } from "../../../lib/llm";

let ipCounter = 0;
function req(body: unknown) {
  ipCounter++;
  return new Request("http://localhost/api/ai", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.1.0.${ipCounter}` },
    body: JSON.stringify(body),
  });
}

/** Makes the gateway return the given assistant text. */
function modelSays(text: string, ok = true) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: ok ? 200 : 500 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const brief = { name: "Acme", industry: "fintech", audience: "founders", mood: ["bold"] };

beforeEach(() => {
  process.env.AI_GATEWAY_API_KEY = "test-key";
});
afterEach(() => {
  delete process.env.AI_GATEWAY_API_KEY;
  vi.unstubAllGlobals();
});

describe("AI helpers", () => {
  it("extracts JSON from fenced or chatty answers", () => {
    expect(extractJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson("no json here")).toBeNull();
    expect(extractJson("[1,2]")).toBeNull();
  });
  it("cleans markup and control characters", () => {
    expect(cleanString("<b>hi</b>\n there", 50)).toBe("b hi /b there");
  });
  it("drops banned marketing phrases", () => {
    expect(safeCopyLine("Unlock the power of your money", 80)).toBe("");
    expect(safeCopyLine("Plain budgets for freelancers", 80)).toBe("Plain budgets for freelancers");
    expect(safeCopyLine("Wow!", 80)).toBe("");
  });
});

describe("/api/ai", () => {
  it("reports whether AI is enabled", async () => {
    expect((await GET().json()).enabled).toBe(true);
    delete process.env.AI_GATEWAY_API_KEY;
    expect((await GET().json()).enabled).toBe(false);
  });

  it("refuses with 503 when no key is configured, without calling the network", async () => {
    delete process.env.AI_GATEWAY_API_KEY;
    const f = modelSays("{}");
    const res = await POST(req({ action: "parse", text: "a budgeting app for freelancers" }));
    expect(res.status).toBe(503);
    expect(f).not.toHaveBeenCalled();
  });

  it("parses a sentence into a validated brief", async () => {
    modelSays('{"name":"Penny","industry":"personal finance","audience":"freelancers","mood":["calm","warm"],"references":["Stripe"]}');
    const res = await POST(req({ action: "parse", text: "a budgeting app for freelancers, calm and warm" }));
    expect(res.status).toBe(200);
    const { brief: b } = await res.json();
    expect(b).toMatchObject({ name: "Penny", mood: ["calm", "warm"], references: ["Stripe"] });
  });

  it("rejects a model-produced brief that fails moderation", async () => {
    modelSays('{"name":"visit http://spam.example","industry":"x","audience":"y","mood":[],"references":[]}');
    const res = await POST(req({ action: "parse", text: "a perfectly normal project description" }));
    expect(res.status).toBe(422);
  });

  it("survives garbage from the model", async () => {
    modelSays("I cannot help with that.");
    const res = await POST(req({ action: "parse", text: "a perfectly normal project description" }));
    expect(res.status).toBe(502);
  });

  it("maps upstream failures to 502", async () => {
    modelSays("{}", false);
    const res = await POST(req({ action: "parse", text: "a perfectly normal project description" }));
    expect(res.status).toBe(502);
  });

  it("refines mood and regenerates deterministically", async () => {
    modelSays('{"mood":["warm","friendly"],"references":[],"reroll":false}');
    const res = await POST(req({ action: "refine", ...brief, instruction: "warmer" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.brief.mood).toEqual(["warm", "friendly"]);
    expect(data.dna.brief.mood).toEqual(["warm", "friendly"]);
    expect(data.css).toContain("--");
  });

  it("bumps the take when the model asks to reroll", async () => {
    modelSays('{"mood":["bold"],"references":[],"reroll":true}');
    const data = await (await POST(req({ action: "refine", ...brief, instruction: "something different" }))).json();
    expect(data.brief.variant).toBe(1);
  });

  it("never trusts a client-supplied design for copy", async () => {
    const f = modelSays('{"headline":"Money, plainly","subhead":"Budgets that fit freelance life.","cta":"Start","empty_state":"No invoices yet.","error_message":"We could not save that."}');
    const res = await POST(req({ action: "copy", ...brief, dna: { colors: { primary: "#evil" } } }));
    expect(res.status).toBe(200);
    expect((await res.json()).copy.headline).toBe("Money, plainly");
    const sent = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(sent.messages[1].content).not.toContain("#evil");
  });

  it("strips banned phrases from generated copy", async () => {
    modelSays('{"headline":"Unlock the power of money","subhead":"Plain budgets.","cta":"Go!","empty_state":"","error_message":""}');
    const { copy } = await (await POST(req({ action: "copy", ...brief }))).json();
    expect(copy.headline).toBe("");
    expect(copy.subhead).toBe("Plain budgets.");
    expect(copy.cta).toBe("");
  });

  it("returns capped, cleaned review findings", async () => {
    const findings = Array.from({ length: 12 }, (_, i) => ({ line: i + 1, issue: `Issue <${i}>`, fix: "Use tokens" }));
    modelSays(JSON.stringify({ findings }));
    const res = await POST(req({ action: "review", code: "export function Hero() { return <h1>Unlock the power of X</h1>; }" }));
    const data = await res.json();
    expect(data.findings).toHaveLength(8);
    expect(data.findings[0].issue).not.toContain("<");
  });

  it("limits review size and rejects unknown actions", async () => {
    modelSays("{}");
    expect((await POST(req({ action: "review", code: "x".repeat(8001) }))).status).toBe(413);
    expect((await POST(req({ action: "nope" }))).status).toBe(400);
  });

  it("rate limits a single client", async () => {
    modelSays('{"mood":["bold"],"references":[],"reroll":false}');
    const same = () =>
      new Request("http://localhost/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.9" },
        body: JSON.stringify({ action: "refine", ...brief, instruction: "bolder" }),
      });
    let last = 200;
    for (let i = 0; i < 10; i++) last = (await POST(same())).status;
    expect(last).toBe(429);
  });
});
