import type {
  AICompletion,
  AICompletionRequest,
  AIProvider,
} from "@/core/ai/types";

/*
 * Offline stand-in used when no AI credentials are configured. It follows the
 * same contract as a real model (reads the same prompts, replies with JSON
 * text), so everything downstream - validation, repair, patching, the UI - is
 * exercised identically. It only understands a small vocabulary and is not
 * meant to be clever.
 */

type Draft = Record<string, unknown>;

// ── Small builders for draft nodes ─────────────────────────────────────────

const heading = (text: string, level: number, base: Draft = {}): Draft => ({
  type: "heading",
  props: { text, level },
  styles: { base },
});
const paragraph = (text: string, base: Draft = {}): Draft => ({
  type: "paragraph",
  props: { text },
  styles: { base },
});
const button = (label: string, base: Draft = {}): Draft => ({
  type: "button",
  props: { label },
  styles: { base: { backgroundColor: "token(colors.primary)", ...base } },
});
const badge = (text: string): Draft => ({
  type: "badge",
  props: { text },
  styles: { base: { color: "token(colors.primary)" } },
});
const input = (
  label: string,
  inputType: string,
  placeholder?: string,
): Draft => ({
  type: "input",
  props: { label, inputType, ...(placeholder ? { placeholder } : {}) },
});
const icon = (name: string): Draft => ({
  type: "icon",
  props: { name },
  styles: { base: { color: "token(colors.primary)" } },
});
const card = (children: Draft[], base: Draft = {}): Draft => ({
  type: "card",
  styles: { base },
  children,
});
const section = (
  children: Draft[],
  base: Draft = {},
  name?: string,
): Draft => ({
  type: "section",
  ...(name ? { name } : {}),
  styles: { base },
  children,
});

// ── Request analysis ───────────────────────────────────────────────────────

const COLORS: Record<string, string> = {
  blue: "#2563eb",
  green: "#16a34a",
  red: "#dc2626",
  purple: "#7c3aed",
  violet: "#7c3aed",
  orange: "#ea580c",
  pink: "#db2777",
  teal: "#0d9488",
  yellow: "#ca8a04",
  black: "#111827",
  white: "#ffffff",
  gray: "#6b7280",
  grey: "#6b7280",
  indigo: "#4f46e5",
};

function findColor(text: string): string | null {
  const hex = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(text);
  if (hex) return hex[0].toLowerCase();
  for (const [name, value] of Object.entries(COLORS)) {
    if (new RegExp(`\\b${name}\\b`).test(text)) return value;
  }
  return null;
}

function titleCase(text: string): string {
  return text
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** The request without its leading verb and articles ("build me a ..."). */
function cleanedPrompt(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      /^(?:please\s+)?(?:(?:can|could) you\s+)?(?:create|build|make|generate|design|add|write)\s+/,
      "",
    )
    .replace(/^(?:me\s+)?(?:a|an|the|some)\s+/, "")
    .replace(/^(?:simple|modern|clean|new|beautiful)\s+/, "")
    .trim();
}

/** What the component is for ("... for a design tool" gives "design tool"). */
function subjectOf(prompt: string): string {
  const cleaned = cleanedPrompt(prompt);
  const afterFor = /\b(?:for|about)\s+(?:a |an |the |my |our )?(.+)$/.exec(
    cleaned,
  );
  return (afterFor ? afterFor[1] : cleaned) || "your product";
}

function nameOf(prompt: string): string {
  const head = cleanedPrompt(prompt).split(/\s+(?:for|about)\s+/)[0];
  const words = head.split(" ").slice(0, 5).join(" ");
  return titleCase(words) || "AI component";
}

// ── Generation ─────────────────────────────────────────────────────────────

function generate(prompt: string): Draft {
  const text = prompt.toLowerCase();
  const subject = subjectOf(prompt);
  const subjectTitle = titleCase(subject.split(" ").slice(0, 6).join(" "));
  const accent = findColor(text) ?? "#4f46e5";
  const dark = /\bdark\b/.test(text);
  const surface = dark ? "#0f172a" : "#f8fafc";
  const ink = dark ? "#f8fafc" : "#111827";
  const muted = dark ? "#94a3b8" : "#6b7280";
  const tokens = {
    colors: { primary: accent, surface, text: ink, muted },
  };
  const rootStyle = {
    backgroundColor: "token(colors.surface)",
    color: "token(colors.text)",
    alignItems: "center",
    textAlign: "center",
    padding: "80px 24px",
  };
  const mutedText = { color: "token(colors.muted)", maxWidth: "560px" };
  const cardLook = dark
    ? { backgroundColor: "#1e293b", border: "1px solid #334155" }
    : {};

  let root: Draft;
  let summary: string;

  if (/\b(pricing|plans?|subscription)\b/.test(text)) {
    const tier = (
      name: string,
      price: string,
      perks: string[],
      featured: boolean,
    ) =>
      card(
        [
          badge(featured ? "Most popular" : name),
          heading(price, 3, { fontSize: "36px" }),
          paragraph(`${name} plan for ${subject}`, {
            color: "token(colors.muted)",
          }),
          ...perks.map((perk) => paragraph(`✓ ${perk}`, { fontSize: "15px" })),
          button(
            featured ? "Start free trial" : "Choose plan",
            featured ? {} : { backgroundColor: "token(colors.text)" },
          ),
        ],
        {
          ...cardLook,
          ...(featured ? { border: "2px solid token(colors.primary)" } : {}),
        },
      );
    root = section(
      [
        heading(`Pricing for ${subjectTitle}`, 2, { fontSize: "40px" }),
        paragraph("Simple, transparent plans that grow with you.", mutedText),
        {
          type: "grid",
          name: "Plans",
          styles: {
            base: {
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "24px",
              width: "100%",
              maxWidth: "1000px",
              textAlign: "left",
            },
            tablet: { gridTemplateColumns: "repeat(2, 1fr)" },
            mobile: { gridTemplateColumns: "1fr" },
          },
          children: [
            tier("Starter", "$9/mo", ["1 project", "Community support"], false),
            tier(
              "Pro",
              "$29/mo",
              ["Unlimited projects", "Priority support", "Team sharing"],
              true,
            ),
            tier(
              "Business",
              "$79/mo",
              ["Everything in Pro", "SSO", "Audit log"],
              false,
            ),
          ],
        },
      ],
      rootStyle,
      "Pricing section",
    );
    summary = "Created a three-plan pricing section.";
  } else if (/\b(log ?in|sign ?in|sign ?up|register|account)\b/.test(text)) {
    const signUp = /\b(sign ?up|register|create account)\b/.test(text);
    root = section(
      [
        card(
          [
            heading(signUp ? "Create your account" : "Welcome back", 2, {
              fontSize: "28px",
            }),
            paragraph(
              signUp
                ? `Join ${subjectTitle} in under a minute.`
                : `Sign in to continue to ${subjectTitle}.`,
              { color: "token(colors.muted)" },
            ),
            ...(signUp ? [input("Full name", "text", "Ada Lovelace")] : []),
            input("Email", "email", "you@example.com"),
            input("Password", "password"),
            {
              type: "checkbox",
              props: {
                label: signUp ? "I agree to the terms" : "Remember me",
                checked: false,
              },
            },
            button(signUp ? "Create account" : "Sign in", { width: "100%" }),
          ],
          { ...cardLook, width: "100%", maxWidth: "400px", textAlign: "left" },
        ),
      ],
      { ...rootStyle, padding: "64px 24px" },
      signUp ? "Sign-up form" : "Login form",
    );
    summary = signUp ? "Created a sign-up form." : "Created a login form.";
  } else if (/\b(contact|newsletter|subscribe|message|feedback)\b/.test(text)) {
    const newsletter = /\b(newsletter|subscribe)\b/.test(text);
    root = section(
      [
        heading(newsletter ? "Stay in the loop" : "Get in touch", 2, {
          fontSize: "36px",
        }),
        paragraph(
          newsletter
            ? `Monthly updates about ${subject}. No spam.`
            : `Questions about ${subject}? We reply within a day.`,
          mutedText,
        ),
        card(
          [
            ...(newsletter ? [] : [input("Name", "text")]),
            input("Email", "email", "you@example.com"),
            ...(newsletter
              ? []
              : [
                  {
                    type: "textarea",
                    props: { label: "Message", rows: 4 },
                  } as Draft,
                ]),
            button(newsletter ? "Subscribe" : "Send message", {
              width: "100%",
            }),
          ],
          { ...cardLook, width: "100%", maxWidth: "460px", textAlign: "left" },
        ),
      ],
      rootStyle,
      newsletter ? "Newsletter signup" : "Contact form",
    );
    summary = newsletter
      ? "Created a newsletter signup."
      : "Created a contact form.";
  } else if (/\b(features?|benefits?|services?|why)\b/.test(text)) {
    const feature = (name: string, glyph: string, body: string) =>
      card(
        [
          icon(glyph),
          heading(name, 3, { fontSize: "20px" }),
          paragraph(body, { color: "token(colors.muted)" }),
        ],
        {
          ...cardLook,
          textAlign: "left",
        },
      );
    root = section(
      [
        heading(`Why ${subjectTitle}`, 2, { fontSize: "40px" }),
        paragraph("Everything you need, nothing you don't.", mutedText),
        {
          type: "grid",
          name: "Features",
          styles: {
            base: {
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "24px",
              width: "100%",
              maxWidth: "1100px",
            },
            tablet: { gridTemplateColumns: "repeat(2, 1fr)" },
            mobile: { gridTemplateColumns: "1fr" },
          },
          children: [
            feature(
              "Fast",
              "zap",
              "Get started in minutes with sensible defaults.",
            ),
            feature(
              "Secure",
              "shield",
              "Built with privacy and safety in mind.",
            ),
            feature(
              "Everywhere",
              "globe",
              "Works on every device and screen size.",
            ),
          ],
        },
      ],
      rootStyle,
      "Features section",
    );
    summary = "Created a three-feature section.";
  } else if (/\b(testimonials?|reviews?|quotes?|customers?)\b/.test(text)) {
    const quote = (who: string, role: string, body: string) =>
      card(
        [
          paragraph(`“${body}”`, { fontSize: "18px" }),
          heading(who, 4, { fontSize: "16px" }),
          paragraph(role, { color: "token(colors.muted)", fontSize: "14px" }),
        ],
        {
          ...cardLook,
          textAlign: "left",
        },
      );
    root = section(
      [
        heading(`Loved by ${subjectTitle} users`, 2, { fontSize: "36px" }),
        {
          type: "grid",
          name: "Testimonials",
          styles: {
            base: {
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "24px",
              width: "100%",
              maxWidth: "900px",
            },
            mobile: { gridTemplateColumns: "1fr" },
          },
          children: [
            quote(
              "Priya N.",
              "Product designer",
              "It replaced three tools for our team.",
            ),
            quote(
              "Marcus L.",
              "Founder",
              "We shipped our site in an afternoon.",
            ),
          ],
        },
      ],
      rootStyle,
      "Testimonials",
    );
    summary = "Created a testimonials section.";
  } else {
    root = section(
      [
        badge("New"),
        heading(subjectTitle, 1, { fontSize: "52px", maxWidth: "760px" }),
        paragraph(
          `A better way to work with ${subject}. Designed to be simple, fast and reliable.`,
          mutedText,
        ),
        {
          type: "flex",
          name: "Actions",
          styles: {
            base: { gap: "12px", justifyContent: "center", flexWrap: "wrap" },
            mobile: { flexDirection: "column", width: "100%" },
          },
          children: [
            button("Get started"),
            {
              type: "link",
              props: { text: "Learn more", href: "#" },
              styles: { base: { color: "token(colors.primary)" } },
            },
          ],
        },
      ],
      { ...rootStyle, gap: "20px" },
      "Hero",
    );
    summary = "Created a hero section.";
  }

  return {
    name: nameOf(prompt),
    summary: `${summary} (demo mode)`,
    tokens,
    root,
  };
}

// ── Modification ───────────────────────────────────────────────────────────

interface DocNode {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  styles?: { base?: Record<string, unknown> };
  children?: DocNode[];
}

function flatten(node: DocNode, out: DocNode[] = []): DocNode[] {
  out.push(node);
  node.children?.forEach((child) => flatten(child, out));
  return out;
}

const TYPE_WORDS: Record<string, string> = {
  heading: "heading",
  title: "heading",
  headline: "heading",
  paragraph: "paragraph",
  text: "paragraph",
  description: "paragraph",
  button: "button",
  badge: "badge",
  divider: "divider",
  image: "image",
  picture: "image",
  card: "card",
  link: "link",
  checkbox: "checkbox",
  input: "input",
  field: "input",
  accordion: "accordion",
  faq: "accordion",
};

function typeFromWords(text: string): string | null {
  for (const [word, type] of Object.entries(TYPE_WORDS)) {
    if (new RegExp(`\\b${word}s?\\b`).test(text)) return type;
  }
  return null;
}

const TEXT_PROP: Record<string, string> = {
  heading: "text",
  paragraph: "text",
  badge: "text",
  link: "text",
  button: "label",
  accordion: "title",
};

function newNodeFor(type: string): Draft | null {
  switch (type) {
    case "heading":
      return heading("New heading", 2);
    case "paragraph":
      return paragraph("Write something here.");
    case "button":
      return button("Click me");
    case "badge":
      return badge("New");
    case "divider":
      return { type: "divider" };
    case "image":
      return {
        type: "image",
        props: { src: "/images/placeholder.svg", alt: "Placeholder image" },
      };
    case "card":
      return card([heading("Card title", 3), paragraph("Card description.")]);
    case "link":
      return { type: "link", props: { text: "Learn more", href: "#" } };
    case "checkbox":
      return { type: "checkbox", props: { label: "Checkbox", checked: false } };
    case "input":
      return input("Label", "text");
    case "accordion":
      return { type: "accordion", props: { title: "Accordion item", open: true } };
    default:
      return null;
  }
}

const UNSUPPORTED = (summary: string) => ({ summary, operations: [] });

function modify(
  instruction: string,
  document: { root: DocNode },
  selectedId: string | null,
): Draft {
  const text = instruction.toLowerCase().trim();
  const nodes = flatten(document.root);
  const selected = selectedId
    ? (nodes.find((n) => n.id === selectedId) ?? null)
    : null;
  const wantedType = typeFromWords(text);
  const targetOfType = (type: string | null): DocNode | null => {
    if (selected && (!type || selected.type === type)) return selected;
    return type
      ? (nodes.find((n) => n.type === type && n !== document.root) ?? null)
      : null;
  };

  // 1. Change text: change the heading to "Hello"
  const setText =
    /\b(?:change|set|update|replace|rename)\b.*?\bto\s+["“'](.+?)["”']?\s*$/.exec(
      instruction.trim(),
    ) ??
    /\b(?:change|set|update|replace)\b.*?\b(?:heading|title|headline|paragraph|text|button|badge|link)\b.*?\bto\s+(.+)$/i.exec(
      instruction.trim(),
    );
  if (setText && wantedType && TEXT_PROP[wantedType]) {
    const target = targetOfType(wantedType);
    const value = setText[1].trim().replace(/["”'.]+$/, "");
    if (target && value) {
      return {
        summary: `Changed the ${wantedType} text. (demo mode)`,
        operations: [
          {
            op: "updateNode",
            id: target.id,
            props: { [TEXT_PROP[wantedType]]: value },
          },
        ],
      };
    }
  }

  // 2. Remove
  if (/\b(remove|delete|get rid of)\b/.test(text)) {
    const target = targetOfType(wantedType) ?? (wantedType ? null : selected);
    if (target && target.id !== document.root.id) {
      return {
        summary: `Removed the ${target.type}. (demo mode)`,
        operations: [{ op: "removeNode", id: target.id }],
      };
    }
    return UNSUPPORTED(
      'Demo mode could not find what to remove. Select the element first, or name its type (for example "remove the divider").',
    );
  }

  // 3. Add
  if (/\badd\b/.test(text) && wantedType) {
    const node = newNodeFor(wantedType);
    if (node) {
      const container =
        selected &&
        ["section", "container", "flex", "grid", "card"].includes(selected.type)
          ? selected
          : document.root;
      return {
        summary: `Added a ${wantedType}. (demo mode)`,
        operations: [{ op: "insertNode", parentId: container.id, node }],
      };
    }
  }

  // 4. Responsive stacking
  if (
    /\b(stack|single column|one column|1 column)\b/.test(text) &&
    /\b(mobile|phone|tablet)\b/.test(text)
  ) {
    const breakpoint = /\btablet\b/.test(text) ? "tablet" : "mobile";
    const layouts = selected
      ? [selected]
      : nodes.filter((n) => n.type === "grid" || n.type === "flex");
    const operations = layouts.flatMap((n) => {
      const style: Draft | null =
        n.type === "grid"
          ? { gridTemplateColumns: "1fr" }
          : n.type === "flex"
            ? { flexDirection: "column" }
            : null;
      return style
        ? [{ op: "updateNode", id: n.id, styles: { [breakpoint]: style } }]
        : [];
    });
    if (operations.length > 0) {
      return {
        summary: `Stacked layouts on ${breakpoint}. (demo mode)`,
        operations,
      };
    }
  }

  // 5. Colors
  const color = findColor(text);
  if (color && /\b(colou?r|background|make|change|set|paint)\b/.test(text)) {
    const target = targetOfType(wantedType) ?? selected ?? document.root;
    const property = /\bbackground\b/.test(text)
      ? "backgroundColor"
      : /\b(text|font|heading|title|paragraph|link)\b/.test(text) ||
          ["heading", "paragraph", "link"].includes(target.type)
        ? "color"
        : target.type === "button" ||
            target.type === "badge" ||
            target.type === "card" ||
            target.type === "section"
          ? "backgroundColor"
          : "color";
    return {
      summary: `Set ${property === "color" ? "text color" : "background"} to ${color}. (demo mode)`,
      operations: [
        {
          op: "updateNode",
          id: target.id,
          styles: { base: { [property]: color } },
        },
      ],
    };
  }

  // 6. Size
  const grow = /\b(bigger|larger|increase|grow|enlarge)\b/.test(text);
  const shrink = /\b(smaller|decrease|shrink|reduce)\b/.test(text);
  if (grow || shrink) {
    const target =
      targetOfType(wantedType) ??
      selected ??
      nodes.find((n) => n.type === "heading") ??
      null;
    if (target) {
      const current = Number.parseFloat(
        String(target.styles?.base?.fontSize ?? "16"),
      );
      const next = Math.max(
        10,
        Math.round(
          (Number.isFinite(current) ? current : 16) * (grow ? 1.25 : 0.8),
        ),
      );
      return {
        summary: `${grow ? "Increased" : "Decreased"} the font size to ${next}px. (demo mode)`,
        operations: [
          {
            op: "updateNode",
            id: target.id,
            styles: { base: { fontSize: `${next}px` } },
          },
        ],
      };
    }
  }

  // 7. Alignment
  if (/\bcent(er|re)\b/.test(text)) {
    const target = targetOfType(wantedType) ?? selected ?? document.root;
    return {
      summary: "Centered the content. (demo mode)",
      operations: [
        {
          op: "updateNode",
          id: target.id,
          styles: { base: { textAlign: "center" } },
        },
      ],
    };
  }

  // 8. Rounded corners
  if (/\b(round(ed)?|radius|corners)\b/.test(text)) {
    const targets = selected
      ? [selected]
      : nodes.filter((n) => n.type === "button" || n.type === "card");
    if (targets.length > 0) {
      return {
        summary: "Rounded the corners. (demo mode)",
        operations: targets.map((n) => ({
          op: "updateNode",
          id: n.id,
          styles: { base: { borderRadius: "16px" } },
        })),
      };
    }
  }

  return UNSUPPORTED(
    "Demo mode only understands simple edits: change a text, add or remove an element, set a color, make text bigger or smaller, center, round corners, or stack on mobile. Add an Anthropic API key to enable full AI editing.",
  );
}

// ── Provider ───────────────────────────────────────────────────────────────

function between(text: string, tag: string): string | null {
  const match = new RegExp(`<${tag}>\\s*([\\s\\S]*?)\\s*</${tag}>`).exec(text);
  return match ? match[1] : null;
}

export function createDemoProvider(): AIProvider {
  return {
    name: "demo",
    async complete(request: AICompletionRequest): Promise<AICompletion> {
      // The first user message is the original request; later ones are repairs.
      const message =
        request.messages.find((m) => m.role === "user")?.content ?? "";
      const isModify = request.system.includes(
        "Task: change an existing component",
      );

      let reply: Draft;
      if (isModify) {
        const documentText = between(message, "document");
        const instruction = between(message, "instruction") ?? "";
        const selected = between(message, "selected_node_id");
        let document: { root: DocNode };
        try {
          document = JSON.parse(documentText ?? "") as { root: DocNode };
        } catch {
          return {
            text: JSON.stringify(
              UNSUPPORTED("Demo mode could not read the component."),
            ),
          };
        }
        reply = modify(instruction, document, selected);
      } else {
        reply = generate(between(message, "user_request") ?? message);
      }
      return {
        text: JSON.stringify(reply),
        usage: { inputTokens: 0, outputTokens: 0 },
      };
    },
  };
}
