import { describe, expect, it } from "vitest";
import { resolveConciergeReply } from "../concierge";

describe("semantic guide selection", () => {
  it.each([
    ["what is parsory doing?", "sales-what-is-parsory"],
    ["Can you explain what service Parsory provides?", "sales-what-is-parsory"],
    ["Was genau steckt hinter Parsory?", "sales-what-is-parsory"],
    ["Do I have to switch web hosts?", "sales-second-door-no-rebuild"],
    ["How do I obtain a copy of my invoice?", "billing-invoices-vat"],
    ["Wie bekomme ich einen Beleg für die Buchhaltung?", "billing-invoices-vat"],
  ])("returns the catalog answer to %s", async (question, id) => {
    const reply = await resolveConciergeReply(question);
    expect(reply.topic?.id).toBe(id);
    expect(reply.text).toBe(reply.topic?.summary);
  });

  it("resumes a specifically suggested guide on confirmation", async () => {
    const reply = await resolveConciergeReply("Was bekomme ich als Nachweis für meine Zahlung?");
    expect(reply.nextPrompt).toBe("confirm-guide");
    const candidateTopicId = reply.suggestedTopics[0]?.id;
    expect(candidateTopicId).toBe("billing-invoices-vat");
    const confirmed = await resolveConciergeReply("ja", "/", [
      { role: "assistant", text: reply.text, nextPrompt: reply.nextPrompt, candidateTopicId, locale: "de" },
    ]);
    expect(confirmed.topic?.id).toBe(candidateTopicId);
  });

  it.each([
    "What is Parsory doing about Salesforce SSO?", "When is my next payment due?",
    "what is the weather doing?", "Does Pro include a free Porsche?",
    "Are you investing in Bitcoin?", "Was kochst du heute?",
  ])("abstains from assertions about %s", async (question) => {
    expect((await resolveConciergeReply(question)).topic).toBeNull();
  });
});
