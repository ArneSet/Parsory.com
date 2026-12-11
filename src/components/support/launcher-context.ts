export interface LauncherContext {
  area: string;
  heading: string;
  introduction: string;
  prompt: string;
  starters: readonly string[];
  moreStarters?: readonly string[];
  comparePlans?: boolean;
}

export function getLauncherContext(path: string): LauncherContext {
  if (path.startsWith("/pricing")) {
    return {
      area: "Plans & pricing",
      heading: "Find your fit.",
      introduction: "Tell me how many sites you manage. We can work through the free scan, the one-time kit and ongoing hosting.",
      prompt: "Which plan fits my site?",
      starters: ["billing-plans-compare", "sales-sme-trades-non-technical", "agency-custom-b2b"],
    };
  }
  if (/^\/(scan|report|domain)\//.test(path)) {
    return {
      area: "Reports & fixes",
      heading: "From finding to fix.",
      introduction: "I can explain a finding, help you hand a fix to your developer, or show you how to check the result.",
      prompt: "Help me read this report",
      starters: ["scanner-ssr-gap-score", "integration-kit-deploy", "scanner-rescan-cache"],
      comparePlans: true,
    };
  }
  if (path.startsWith("/api-docs")) {
    return {
      area: "Developer guides",
      heading: "Connect your tools.",
      introduction: "Choose the connection you’re building. I can walk you through the hosted endpoint, a CI scan or a kit for your own host.",
      prompt: "Need a hand with setup?",
      starters: ["integration-hosted-mcp", "integration-ci-api", "product-stack-compatibility"],
      comparePlans: true,
    };
  }
  if (path.startsWith("/dashboard")) {
    return {
      area: "Workspace support",
      heading: "How can I help?",
      introduction: "Find your invoices, check a missing unlock, or connect a monitored project to your tools.",
      prompt: "Need help with your workspace?",
      starters: ["billing-invoices-vat", "billing-credits-missing", "integration-hosted-mcp"],
    };
  }
  if (/^\/(kuendigen|cancel-subscription|widerruf|withdrawal)(\/|$)/.test(path)) {
    return {
      area: "Account support",
      heading: "Let’s sort it out.",
      introduction: "I can take you to the cancellation form, explain withdrawal or help you find an invoice.",
      prompt: "Need help with your subscription?",
      starters: ["cancel-subscription", "withdrawal-refund", "billing-invoices-vat"],
    };
  }
  if (path.startsWith("/roadmap")) {
    return {
      area: "Product roadmap",
      heading: "Explore what’s next.",
      introduction: "Find out what you can use on your site today and which features are still on the roadmap.",
      prompt: "Explore the product roadmap",
      starters: ["product-roadmap", "sales-what-is-parsory", "integration-hosted-mcp"],
      comparePlans: true,
    };
  }
  return {
    area: "Product & integration",
    heading: "Let’s talk about your site.",
    introduction: "Keep the storefront your customers know. I’ll show you what a scan can reveal and which parts of setup Parsory can handle.",
    prompt: "How could Parsory help my site?",
    starters: ["sales-what-is-parsory", "product-stack-compatibility", "sales-business-outcomes"],
    moreStarters: ["sales-managed-hosting", "billing-plans-compare", "product-security-privacy"],
    comparePlans: true,
  };
}
