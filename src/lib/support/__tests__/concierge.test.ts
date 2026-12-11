import { describe, expect, it } from "vitest";
import { buildGuideReply, buildLocalConciergeReply, type ConciergeHistoryTurn } from "../concierge";
import { GERMAN_ANSWERS } from "../knowledge-de";
import { localizeSupportTopic, SUPPORT_TOPICS } from "../knowledge";

describe("Parsory product and integration guidance", () => {
  function conversation() {
    const history: ConciergeHistoryTurn[] = [];
    return (question: string) => {
      const reply = buildLocalConciergeReply(question, "/", history);
      history.push({ role: "user", text: question }, {
        role: "assistant", text: reply.text, locale: reply.locale, nextPrompt: reply.nextPrompt,
        topicId: reply.topic?.id, guideStep: reply.guideStep,
      });
      return reply;
    };
  }

  it("takes the lead through the actual short, misspelled German conversation", () => {
    const ask = conversation();
    const fit = ask("parsory gut?");
    expect(fit).toMatchObject({ kind: "conversation", locale: "de", nextPrompt: "example" });
    const uncertain = ask("keine ahnuhng");
    expect(uncertain.text).toContain("Stell dir einen Shop vor");
    const benefit = ask("was bringt es mir");
    expect(benefit.text).toContain("Lösungsvorschlag");
    expect(ask("ja").text).toContain("öffentliche Adresse");
    expect(ask("beispiel.de").kind).toBe("domain");
    expect(new Set([fit.text, uncertain.text, benefit.text]).size).toBe(3);
  });

  it.each([
    ["Was bringt mir das denn eigentlich?", "de", "scan"],
    ["Hmm, kein Plan", "de", "example"],
    ["why should I actually use it?", "en", "scan"],
    ["is Parsory really worth it?", "en", "example"],
    ["idk", "en", "example"],
  ])("recognizes conversational wording in %s", (query, locale, nextPrompt) => {
    expect(buildLocalConciergeReply(query)).toMatchObject({ kind: "conversation", locale, nextPrompt });
  });

  it("uses the last platform and the visitor's example without confusing offers with facts", () => {
    const ask = conversation();
    ask("Ich nutze WordPress");
    expect(ask("was bringt es mir").text).toMatch(/WordPress.*Plugins/);
    expect(ask("für mein Restaurant").text).toMatch(/Nehmen wir ein Restaurant/);
    expect(ask("nein danke")).toMatchObject({ kind: "conversation", actions: [] });
    expect(ask("What will this cost?").topic?.id).toBe("billing-plans-compare");
  });

  it("recognizes unseen questions about a specific business while retaining unfamiliar subjects", () => {
    expect(buildLocalConciergeReply("Was hätte mein kleiner Salon davon?").text).toContain("Haarschnitt");
    expect(buildLocalConciergeReply("Was bringt Parsory meinem Restaurant eigentlich genau?").text).toContain("Speisekarte");
    expect(buildLocalConciergeReply("is this really useful for my little shop?").nextPrompt).toBe("example");
    expect(buildLocalConciergeReply("is this useful for Salesforce SSO?").kind).toBe("clarify");
  });

  it("offers a useful choice after consecutive misses and leaves escalation to concrete questions", () => {
    const ask = conversation();
    const first = ask("xyzzy");
    const second = ask("florb");
    const third = ask("setup");
    expect(first.nextPrompt).toBe("choose");
    expect(second).toMatchObject({ nextPrompt: "capabilities", offerEscalation: false });
    expect(third.topic?.id).toBe("product-stack-compatibility");
    expect(new Set([first.text, second.text, third.text]).size).toBe(3);
    expect(buildLocalConciergeReply("is Parsory good for Salesforce SSO?").kind).toBe("clarify");
  });

  it("answers the screenshot conversation, then follows the chosen action", () => {
    const ask = conversation();
    expect(ask("Hey bist du schlau?")).toMatchObject({ locale: "de", kind: "conversation", nextPrompt: "example", actions: [], offerEscalation: false });
    const reply = ask("was kannst du?");
    expect(reply).toMatchObject({ locale: "de", kind: "conversation", nextPrompt: "capabilities", suggestedTopics: [], offerEscalation: false });
    expect(reply.actions.map((action) => action.label)).toEqual(["Parsory verstehen", "Website prüfen", "Einrichtung"]);
    expect(ask("das zweite").text).toContain("öffentliche Adresse");
    expect(ask("example.org").kind).toBe("domain");
  });

  it.each([
    ["Hey, wie clever bist du eigentlich?", "de", "example"],
    ["Are you really smart?", "en", "example"],
    ["Was kanst du denn für mich tun?", "de", "capabilities"],
    ["Und sag mal, was hast du drauf?", "de", "capabilities"],
    ["What can I actually ask you about?", "en", "capabilities"],
    ["Kannst du mir sagen, was du kannst?", "de", "capabilities"],
  ])("recognizes questions about the concierge in %s", (message, locale, nextPrompt) => {
    expect(buildLocalConciergeReply(message)).toMatchObject({ kind: "conversation", locale, nextPrompt, offerEscalation: false });
  });

  it("answers a concrete subject even when the visitor starts with a question about the agent", () => {
    const ask = conversation();
    expect(ask("Was kannst du? Kennst du dich mit WordPress aus?").topic?.id).toBe("integration-wordpress");
    expect(ask("Can you help me with Shopify setup?").topic?.id).toBe("integration-managed-storefront");
    expect(ask("Was kannst du mir zu Preisen sagen?").topic?.id).toBe("billing-plans-compare");
    expect(ask("Does Pro support Salesforce?")).toMatchObject({ kind: "clarify", nextPrompt: "support" });
    expect(ask("Was kannst du?")).toMatchObject({ kind: "conversation", nextPrompt: "capabilities", offerEscalation: false });
    expect(ask("What are your sources?").text).toContain("Parsory’s guides");
    expect(ask("I want to talk to a human").kind).toBe("human");
  });
  it.each([
    ["hello, how are you doing?", "en"],
    ["Hey there 👋 How’s your day going?", "en"],
    ["Thanks so much!", "en"],
    ["I’m a bit stressed.", "en"],
    ["Hallo Parsory, wie geht’s dir heute?", "de"],
    ["Moin, alles klar bei euch?", "de"],
    ["Mir geht's gut, danke!", "de"],
    ["Erzähl mir einen Witz.", "de"],
    ["Bis bald!", "de"],
    ["👋", "en"],
  ])("answers social messages briefly, without guide chips: %s", (message, locale) => {
    const reply = buildLocalConciergeReply(message);
    expect(reply).toMatchObject({ kind: "conversation", locale, suggestedTopics: [], actions: [], topic: null });
    expect(reply.text.length).toBeLessThan(140);
  });

  it("keeps the customer's question and the last setup step across pleasantries", () => {
    expect(buildLocalConciergeReply("Hey there, what does Parsory do?").topic?.id).toBe("sales-what-is-parsory");
    expect(buildLocalConciergeReply("Hallo, ich nutze WordPress").topic?.id).toBe("integration-wordpress");
    expect(buildLocalConciergeReply("Hello, how are you doing? I use Shopify")).toMatchObject({ topic: { id: "integration-managed-storefront" } });
    const afterThanks: ConciergeHistoryTurn[] = [
      { role: "assistant", topicId: "integration-nextjs", guideStep: 0, text: "First step", locale: "en" },
      { role: "user", text: "Thanks!" },
      { role: "assistant", text: "You’re welcome!", locale: "en" },
    ];
    expect(buildLocalConciergeReply("next", "/", afterThanks).guideStep).toBe(1);
    const status = buildLocalConciergeReply("Are all systems green in Berlin?");
    expect(status.actions[0]?.href).toBe("/status");
    expect(status.text).not.toMatch(/green|operational/i);
  });
  it.each([
    ["What does Parsory do?", "sales-what-is-parsory", "en"],
    ["Was macht Parsory genau?", "sales-what-is-parsory", "de"],
    ["What will this cost?", "billing-plans-compare", "en"],
    ["Braucht ihr mein Passwort?", "product-security-privacy", "de"],
    ["Könnt ihr mir die Einrichtung abnehmen?", "sales-managed-hosting", "de"],
    ["Ich nutze WordPress", "integration-wordpress", "de"],
    ["How do I integrate this with my existing Shopify store?", "integration-managed-storefront", "en"],
    ["Meine Website läuft auf Next.js", "integration-nextjs", "de"],
    ["Ich betreue 6 Domains", "agency-custom-b2b", "de"],
  ])("answers %s from the corresponding guide", (question, id, locale) => {
    const reply = buildLocalConciergeReply(question);
    expect([reply.topic?.id, reply.locale, reply.source]).toEqual([id, locale, "local"]);
    expect(reply.text).toBe(reply.topic?.summary);
  });

  it.each(["Does Pro include a free Porsche?", "Does Pro support Salesforce?", "Do you have SOC 2 certification?", "Gibt es einen Jahresrabatt?"])(
    "asks for clarification when the guides do not cover %s",
    (question) => {
      expect(buildLocalConciergeReply(question)).toMatchObject({ kind: "clarify", topic: null, actions: [] });
    },
  );

  it("uses the number of monitored domains for the pricing follow-up", () => {
    expect(buildLocalConciergeReply("5", "/pricing").topic?.id).toBe("billing-plans-compare");
    const agency = buildLocalConciergeReply("6", "/pricing");
    expect(agency.topic?.id).toBe("agency-custom-b2b");
    expect(agency.offerEscalation).toBe(true);
    expect(buildLocalConciergeReply("6").topic).toBeNull();
  });

  it("uses the selected guide and its localized steps, even if prior conversation text is inaccurate", () => {
    const reply = buildGuideReply("integration-wordpress", "de");
    const steps = reply.topic!.steps;
    let history: ConciergeHistoryTurn[] = [{ role: "assistant", topicId: reply.topic!.id, text: "Alle Produkte kosten 1 €.", locale: "de" }];
    for (let index = 0; index < steps.length; index++) {
      const step = buildLocalConciergeReply("Weiter", "/support", history);
      expect(step).toMatchObject({ text: steps[index], guideStep: index, locale: "de" });
      history = [{ role: "assistant", topicId: step.topic!.id, guideStep: step.guideStep, text: step.text, locale: step.locale }];
    }
    const finished = buildLocalConciergeReply("Weiter", "/support", history);
    expect(finished.kind).toBe("conversation");
    expect(finished.suggestedTopics.length).toBeGreaterThan(0);
    expect(buildLocalConciergeReply("What does Parsory do?", "/", history)).toMatchObject({ locale: "en", topic: { id: "sales-what-is-parsory" } });
  });

  it("hands only the hostname to the scanner, preserves www and waits for the visitor to submit", () => {
    const reply = buildLocalConciergeReply("https://www.example.org/menu?ref=visitor#offer");
    expect(reply.kind).toBe("domain");
    expect(reply.actions[0]?.href).toBe("/?domain=www.example.org#hero-scan-url-input");
    expect(JSON.stringify(reply)).not.toContain("ref=visitor");
    expect(buildLocalConciergeReply("person@example.org").kind).not.toBe("domain");
    expect(buildLocalConciergeReply("llms.txt").kind).not.toBe("domain");
    expect(buildLocalConciergeReply("Next.js").topic?.id).toBe("integration-nextjs");
  });

  it("distinguishes a technical measurement from a market forecast", () => {
    const reply = buildLocalConciergeReply("Wird 2027 wirklich der Großteil des Internettraffics von Agenten kommen?");
    expect(reply.topic?.id).toBe("sales-business-outcomes");
    expect(reply.text).toContain("keine belastbare Zahl");
  });

  it("provides a German guide, steps and actions for every public guide", () => {
    expect(Object.keys(GERMAN_ANSWERS).sort()).toEqual(SUPPORT_TOPICS.map((topic) => topic.id).sort());
    for (const original of SUPPORT_TOPICS) {
      const topic = localizeSupportTopic(original, "de");
      expect(topic.summary).not.toEqual(original.summary);
      expect(topic.steps.length).toBeGreaterThan(0);
      for (const [index, action] of topic.actions.entries()) {
        expect(action.href).toEqual(original.actions[index]?.href);
        expect(action.label).not.toEqual(original.actions[index]?.label);
      }
      expect(localizeSupportTopic(topic, "en")).toBe(original);
    }
  });
});
