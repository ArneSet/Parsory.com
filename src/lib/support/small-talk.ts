type Locale = "en" | "de";

// Match an entire social utterance. A greeting before a real question must never swallow the question.
const greeting = /^(?:hi+|he+y+|hello+|hiya|howdy|yo|hallo+|halloechen|moin(?: moin)?|servus|na|good (?:morning|afternoon|evening)|guten (?:morgen|tag|abend)|mahlzeit|gruezi|gruess dich)\b(?: (?:there|parsory|team|zusammen|du liebe[rn]?))?\s*/;

export function withoutGreeting(words: string): string {
  return words.replace(greeting, "").trim();
}

interface SocialLine {
  match: RegExp;
  en: string;
  de: string;
}

const lines: readonly SocialLine[] = [
  {
    match: /^(?:how (?:are|r) (?:you|u)(?: doing| feeling)?|how(?: is| s|s) (?:it going|everything|life|your day(?: going)?)|how (?:do you do|you doing)|what(?: s|s| is) up|sup|wie geht(?: s|s| es)?(?: (?:dir|euch|so))?|wie laeuft(?: s|s| es)?(?: bei (?:dir|euch))?|alles (?:gut|klar|fit)(?: bei (?:dir|euch))?|was geht)(?: (?:today|heute|so|so far))?$/,
    en: "Hey! I’m here and ready to help. How’s your day going?",
    de: "Hey, danke der Nachfrage! Ich bin startklar. Wie läuft dein Tag?",
  },
  {
    match: /^(?:(?:i(?: m| am)|doing|feeling) (?:pretty |really )?(?:good|great|well|fine|happy)|all good|so far so good|mir geht(?: s|s| es) (?:sehr |richtig )?gut|mir auch|alles bestens|laeuft super)(?: (?:thanks|thank you|danke|und dir|and you))*$/,
    en: "Lovely to hear! What brings you here today?",
    de: "Schön zu hören! Was führt dich heute hierher?",
  },
  {
    match: /^(?:i(?: m| am) (?:a (?:little|bit) )?(?:tired|stressed|frustrated|overwhelmed|confused)|it(?: s| is) been a long day|not (?:great|so good)|ich bin (?:etwas |echt |total )?(?:muede|gestresst|frustriert|ueberfordert|verwirrt)|heute ist nicht mein tag|nicht so (?:gut|toll))$/,
    en: "Sounds like a lot. What’s on your mind? We can take one thing at a time.",
    de: "Klingt anstrengend. Was beschäftigt dich gerade? Wir können uns eine Sache nach der anderen anschauen.",
  },
  {
    match: /^(?:thanks(?: a lot| so much)?|thank (?:you|u)(?: very much| so much)?|thx|cheers|danke(?:schoen| sehr| dir| schoen)?|vielen (?:lieben )?dank)(?: (?:again|nochmal|so much|parsory))*$/,
    en: "You’re welcome!", de: "Sehr gern!",
  },
  {
    match: /^(?:bye(?: bye)?|goodbye|see (?:ya|you)(?: later| soon)?|have a (?:nice|great|good) (?:day|weekend)|good night|tschuess|ciao|bis (?:bald|dann|spaeter)|schoenen (?:tag|abend)|schoenes wochenende|gute nacht)$/,
    en: "Take care! See you next time.", de: "Mach’s gut! Bis zum nächsten Mal.",
  },
  {
    match: /^(?:nice to meet you(?: too)?|pleased to meet you|freut mich(?: auch)?|schoen dich kennenzulernen)$/,
    en: "Nice to meet you too! What are you working on?", de: "Freut mich auch! Woran arbeitest du gerade?",
  },
  {
    match: /^(?:tell me a joke|make me laugh|erzaehl(?:e)? (?:mir )?(?:mal )?einen witz)$/,
    en: "Why did the website put on glasses? It wanted more page views.",
    de: "Warum trägt die Website eine Brille? Damit sie ihre Besucher besser sieht.",
  },
  {
    match: /^(?:you(?: re| are) (?:great|awesome|the best)|love (?:it|this)|awesome|amazing|perfect|great|cool|nice|sounds good|got it|okay|ok|super|perfekt|klasse|prima|klingt gut|verstanden|du bist (?:super|klasse)|haha+|lol)$/,
    en: "Nice! What’s on your mind?", de: "Alles klar! Was hast du als Nächstes vor?",
  },
  {
    match: /^(?:are you (?:there|around|online)|anyone (?:there|here)|bist du (?:da|online)|jemand da|hope you(?: re| are) (?:doing )?well|ich hoffe (?:dir geht(?: s|s| es) gut|es geht dir gut))$/,
    en: "I’m here! What can I help you with?", de: "Ich bin da! Wobei kann ich dir helfen?",
  },
  {
    match: /^(?:(?:hmm+|oh|ah|that(?: s| is)|das ist) )?(?:interesting|interessant|spannend)$/,
    en: "What caught your eye?", de: "Was hat dich neugierig gemacht?",
  },
  {
    match: /^(?:how (?:is|s) (?:berlin|life in berlin)|how are things in berlin|wie (?:geht s|laeuft es) in berlin)$/,
    en: "Hello to Berlin! I’m here and ready to help. What’s on your mind?", de: "Hallo nach Berlin! Ich bin da. Was liegt an?",
  },
  {
    match: /^(?:and you|how about you|what about you|und (?:dir|selbst|du))$/,
    en: "I’m here and ready to chat. What’s on your mind?", de: "Ich bin da und hab Zeit für deine Fragen. Was liegt an?",
  },
  {
    match: /^(?:good|fine|great|well|gut|super)(?: (?:thanks|thank you|danke))+(?: (?:and you|und dir))?$/,
    en: "Glad to hear it! What brings you here?", de: "Freut mich! Was führt dich hierher?",
  },
  {
    match: /^(?:nice weather(?: today)?|lovely day|the sun is shining|schoenes wetter(?: heute)?|die sonne scheint)$/,
    en: "Sounds like a lovely day where you are. Getting a chance to enjoy it?", de: "Klingt nach einem schönen Tag bei dir. Kommst du ein bisschen raus?",
  },
  {
    match: /^(?:just (?:looking|browsing|curious)|ich (?:schaue|schau) (?:mich )?(?:nur )?(?:mal )?um)$/,
    en: "Take your time. If something catches your eye, just ask.", de: "Schau dich in Ruhe um. Wenn dir etwas ins Auge fällt, frag einfach.",
  },
];

export function socialReply(raw: string, normalized: string, locale: Locale, returning: boolean): string | null {
  const words = normalized.replace(/[./_\-]+/g, " ").replace(/\s+/g, " ").trim();
  const body = withoutGreeting(words).replace(/(?:^| )(?:buddy|mate|my friend|mein freund|parsory)$/, "").trim();
  if ((!body && greeting.test(words)) || /^👋[👋🏻🏼🏽🏾🏿\s]*$/u.test(raw)) {
    if (locale === "de") return returning ? "Hallo zurück! Was liegt an?" : "Hallo! Schön, dass du da bist. Wobei kann ich dir helfen?";
    return returning ? "Hello again! What’s on your mind?" : "Hey! Good to see you. What can I help you with?";
  }
  if (/^(?:👍|🙏|😊|❤️|❤|💜)[🏻🏼🏽🏾🏿\s]*$/u.test(raw)) return locale === "de" ? "Sehr gern!" : "You’re welcome!";
  return lines.find((line) => line.match.test(body))?.[locale] ?? null;
}
