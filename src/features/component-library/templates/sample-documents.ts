import { createNode } from "@/core/editor/node-factory";
import type { ComponentDocument } from "@/core/schema/component.schema";
import type { ComponentNode, NodeStyles } from "@/core/schema/node.schema";

/**
 * Hand-written fixture documents. They double as realistic starter content for
 * the canvas and as regression fixtures for the schema, renderer and (later)
 * code generators. Ids are fixed so output is deterministic.
 */

function withChildren(
  node: ComponentNode,
  children: ComponentNode[],
): ComponentNode {
  return { ...node, children };
}

/** Replace a node's whole style object (base plus breakpoint overrides). */
function withStyles(node: ComponentNode, styles: NodeStyles): ComponentNode {
  return { ...node, styles };
}

const TOKENS: ComponentDocument["tokens"] = {
  colors: {
    primary: "#4f46e5",
    surface: "#f5f3ff",
    text: "#111827",
    muted: "#6b7280",
  },
  spacing: { md: "16px", lg: "32px" },
  fontSizes: {},
  radii: { card: "12px" },
  shadows: {},
};

const BREAKPOINTS: ComponentDocument["breakpoints"] = {
  desktop: 1440,
  tablet: 768,
  mobile: 375,
};

function featureCard(
  id: string,
  icon: "zap" | "shield" | "globe",
  title: string,
  text: string,
): ComponentNode {
  return withChildren(
    createNode("card", {
      id,
      name: `Feature: ${title}`,
      styles: { borderRadius: "token(radii.card)", textAlign: "left" },
    }),
    [
      createNode("icon", {
        id: `${id}-icon`,
        props: { name: icon },
        styles: { color: "token(colors.primary)" },
      }),
      createNode("heading", {
        id: `${id}-title`,
        props: { text: title, level: 3 },
        styles: { fontSize: "20px" },
      }),
      createNode("paragraph", {
        id: `${id}-text`,
        props: { text },
        styles: { color: "token(colors.muted)" },
      }),
    ],
  );
}

export const heroSectionDocument: ComponentDocument = {
  id: "hero-section",
  schemaVersion: 1,
  name: "Hero section",
  tokens: TOKENS,
  breakpoints: BREAKPOINTS,
  root: withChildren(
    withStyles(createNode("section", { id: "hero-root", name: "Hero" }), {
      base: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        backgroundColor: "token(colors.surface)",
        padding: "80px 32px",
        gap: "token(spacing.lg)",
        width: "100%",
      },
      responsive: {
        tablet: { padding: "56px 24px" },
        mobile: { padding: "40px 16px", gap: "token(spacing.md)" },
      },
    }),
    [
      createNode("badge", { id: "hero-badge", props: { text: "New release" } }),
      withStyles(
        createNode("heading", {
          id: "hero-title",
          props: { text: "Design once. Build everywhere.", level: 1 },
        }),
        {
          base: {
            fontSize: "56px",
            fontWeight: 700,
            lineHeight: 1.1,
            margin: 0,
            color: "token(colors.text)",
            maxWidth: "720px",
          },
          responsive: {
            tablet: { fontSize: "44px" },
            mobile: { fontSize: "32px" },
          },
        },
      ),
      createNode("paragraph", {
        id: "hero-copy",
        props: {
          text: "Build reusable website components visually and export them to HTML, React, Vue, Angular, Shopify and Laravel.",
        },
        styles: {
          fontSize: "18px",
          color: "token(colors.muted)",
          maxWidth: "560px",
        },
      }),
      withStyles(
        withChildren(
          createNode("flex", { id: "hero-actions", name: "Actions" }),
          [
            createNode("button", {
              id: "hero-cta",
              props: { label: "Get started" },
              styles: { backgroundColor: "token(colors.primary)" },
            }),
            withChildren(
              createNode("flex", {
                id: "hero-secondary",
                styles: { gap: "6px" },
              }),
              [
                createNode("link", {
                  id: "hero-learn-more",
                  props: {
                    text: "Learn more",
                    href: "/templates",
                    newTab: false,
                  },
                  styles: { color: "token(colors.primary)" },
                }),
                createNode("icon", {
                  id: "hero-arrow",
                  props: { name: "arrow-right" },
                  styles: {
                    width: "16px",
                    height: "16px",
                    color: "token(colors.primary)",
                  },
                }),
              ],
            ),
          ],
        ),
        {
          base: {
            display: "flex",
            flexDirection: "row",
            gap: "16px",
            alignItems: "center",
          },
          responsive: { mobile: { flexDirection: "column" } },
        },
      ),
      createNode("image", {
        id: "hero-image",
        props: {
          src: "/images/placeholder.svg",
          alt: "Illustration of the visual editor",
        },
        styles: {
          maxWidth: "720px",
          borderRadius: "token(radii.card)",
          height: "auto",
        },
      }),
      withStyles(
        withChildren(
          createNode("grid", { id: "hero-features", name: "Features" }),
          [
            featureCard(
              "feature-fast",
              "zap",
              "Fast to build",
              "Drag, drop and tweak in one editor.",
            ),
            featureCard(
              "feature-safe",
              "shield",
              "Safe by design",
              "Only validated, registered components render.",
            ),
            featureCard(
              "feature-everywhere",
              "globe",
              "Export anywhere",
              "One document, many frameworks.",
            ),
          ],
        ),
        {
          base: {
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "token(spacing.md)",
            width: "100%",
            maxWidth: "960px",
          },
          responsive: {
            tablet: { gridTemplateColumns: "repeat(2, 1fr)" },
            mobile: { gridTemplateColumns: "1fr" },
          },
        },
      ),
    ],
  ),
};

export const signupCardDocument: ComponentDocument = {
  id: "signup-card",
  schemaVersion: 1,
  name: "Sign-up card",
  tokens: TOKENS,
  breakpoints: BREAKPOINTS,
  root: withChildren(
    createNode("card", {
      id: "signup-root",
      name: "Sign-up",
      styles: { maxWidth: "420px", margin: "48px auto", padding: "32px" },
    }),
    [
      createNode("heading", {
        id: "signup-title",
        props: { text: "Create your account", level: 2 },
        styles: { fontSize: "24px" },
      }),
      createNode("paragraph", {
        id: "signup-copy",
        props: { text: "Start building reusable components in minutes." },
        styles: { color: "token(colors.muted)" },
      }),
      createNode("input", {
        id: "signup-email",
        props: {
          label: "Email",
          inputType: "email",
          placeholder: "you@example.com",
          name: "email",
        },
      }),
      createNode("input", {
        id: "signup-password",
        props: { label: "Password", inputType: "password", name: "password" },
      }),
      createNode("select", {
        id: "signup-role",
        props: {
          label: "Role",
          options: ["Designer", "Developer", "Product manager"],
          name: "role",
        },
      }),
      createNode("textarea", {
        id: "signup-notes",
        props: { label: "What will you build?", rows: 3, name: "notes" },
      }),
      createNode("checkbox", {
        id: "signup-terms",
        props: { label: "I agree to the terms", checked: false, name: "terms" },
      }),
      createNode("divider", { id: "signup-divider" }),
      createNode("button", {
        id: "signup-submit",
        props: { label: "Create account" },
        styles: { backgroundColor: "token(colors.primary)", width: "100%" },
      }),
      createNode("link", {
        id: "signup-login",
        props: {
          text: "Already have an account? Sign in",
          href: "/login",
          newTab: false,
        },
        styles: {
          fontSize: "14px",
          textAlign: "center",
          color: "token(colors.primary)",
        },
      }),
    ],
  ),
};

/**
 * One accordion row: a header with the question and a +/− marker, then the
 * answer and a divider when open. Built from basic elements only, so free
 * accounts can edit it. The editor has no collapsing element, so the open
 * row is drawn expanded and the others show their header only.
 */
function accordionItem(
  id: string,
  question: string,
  answer: string | null,
  divider: boolean,
): ComponentNode[] {
  const open = answer !== null;
  const items: ComponentNode[] = [
    withChildren(
      createNode("flex", {
        id: `${id}-header`,
        styles: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 20px",
        },
      }),
      [
        createNode("heading", {
          id: `${id}-question`,
          props: { text: question, level: 3 },
          styles: { fontSize: "16px", fontWeight: 600, margin: 0, color: "token(colors.text)" },
        }),
        createNode("paragraph", {
          id: `${id}-marker`,
          props: { text: open ? "−" : "+" },
          styles: { fontSize: "20px", color: "token(colors.primary)", margin: 0 },
        }),
      ],
    ),
  ];
  if (open) {
    items.push(
      createNode("paragraph", {
        id: `${id}-answer`,
        props: { text: answer },
        styles: { padding: "0 20px 16px", color: "token(colors.muted)", margin: 0 },
      }),
    );
  }
  if (divider) items.push(createNode("divider", { id: `${id}-divider` }));
  return items;
}

export const accordionDocument: ComponentDocument = {
  id: "accordion",
  schemaVersion: 1,
  name: "Accordion",
  tokens: TOKENS,
  breakpoints: BREAKPOINTS,
  root: withChildren(
    createNode("container", {
      id: "accordion-root",
      name: "Accordion",
      styles: {
        maxWidth: "640px",
        margin: "48px auto",
        border: "1px solid #e5e7eb",
        borderRadius: "token(radii.card)",
        overflow: "hidden",
        backgroundColor: "#ffffff",
      },
    }),
    [
      ...accordionItem(
        "faq-what",
        "What is CompoForge?",
        "CompoForge is a visual editor for reusable website components. Build once, then export to HTML, React, Vue, Angular, Shopify or Laravel.",
        true,
      ),
      ...accordionItem("faq-price", "How much does Pro cost?", null, true),
      ...accordionItem("faq-export", "Can I export my components?", null, false),
    ],
  ),
};

export const SAMPLE_DOCUMENTS: readonly ComponentDocument[] = [
  heroSectionDocument,
  signupCardDocument,
  accordionDocument,
];
