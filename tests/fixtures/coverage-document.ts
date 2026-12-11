import {
  parseComponentDocument,
  type ComponentDocument,
} from "@/core/schema/component.schema";

/**
 * A fixture that exercises every node type, responsive overrides, token
 * references and characters that must be escaped. It is validated on load, the
 * same way untrusted documents are.
 */
const raw = {
  id: "coverage-fixture",
  schemaVersion: 1,
  name: "Pricing Coverage",
  tokens: {
    colors: { primary: "#4f46e5", surface: "#ffffff", text: "#111827" },
    spacing: { md: "16px" },
  },
  root: {
    id: "root",
    type: "section",
    props: {},
    styles: {
      base: {
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "48px 24px",
        backgroundColor: "token(colors.surface)",
        color: "token(colors.text)",
      },
      responsive: { mobile: { padding: "24px 16px" } },
    },
    children: [
      {
        id: "title",
        type: "heading",
        props: { text: "Plans for teams", level: 2 },
        styles: {
          base: {
            fontSize: "40px",
            fontWeight: 700,
            color: "token(colors.primary)",
          },
          responsive: { tablet: { fontSize: "32px" } },
        },
        children: [],
      },
      {
        id: "intro",
        type: "paragraph",
        props: {
          text: 'Simple, honest & transparent {agencies} @home "quoted" <b>',
        },
        styles: { base: { fontSize: "16px", lineHeight: 1.6 } },
        children: [],
      },
      {
        id: "plans",
        type: "grid",
        props: {},
        styles: {
          base: {
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: "16px",
          },
          responsive: { mobile: { gridTemplateColumns: "1fr" } },
        },
        children: [
          {
            id: "card-starter",
            type: "card",
            props: {},
            styles: { base: { padding: "24px", borderRadius: "12px" } },
            children: [
              {
                id: "starter-name",
                type: "heading",
                props: { text: "Starter", level: 3 },
                styles: { base: { margin: 0 } },
                children: [],
              },
              {
                id: "starter-badge",
                type: "badge",
                props: { text: "New" },
                styles: { base: {} },
                children: [],
              },
              {
                id: "starter-cta",
                type: "button",
                props: { label: "Choose plan" },
                styles: { base: { backgroundColor: "token(colors.primary)" } },
                children: [],
              },
              {
                id: "starter-docs",
                type: "link",
                props: {
                  text: "Read the docs",
                  href: "https://example.com/docs",
                  newTab: true,
                },
                styles: { base: { color: "token(colors.primary)" } },
                children: [],
              },
            ],
          },
          {
            id: "card-pro",
            type: "card",
            props: {},
            styles: { base: { padding: "24px" } },
            children: [
              {
                id: "pro-icon",
                type: "icon",
                props: { name: "zap", label: "Fast" },
                styles: { base: { color: "token(colors.primary)" } },
                children: [],
              },
              {
                id: "pro-check",
                type: "icon",
                props: { name: "check" },
                styles: { base: {} },
                children: [],
              },
              {
                id: "pro-image",
                type: "image",
                props: {
                  src: "https://example.com/pro.png",
                  alt: "Pro plan preview",
                },
                styles: { base: { width: "100%", aspectRatio: "16/9" } },
                children: [],
              },
              {
                id: "pro-note",
                type: "divider",
                props: {},
                styles: { base: {} },
                children: [],
              },
            ],
          },
        ],
      },
      {
        id: "faq",
        type: "accordion",
        props: { title: "Can I cancel? <yes> & \"sure\"", open: false },
        styles: { base: { border: "1px solid #e5e7eb", borderRadius: "12px" } },
        children: [
          {
            id: "faq-answer",
            type: "paragraph",
            props: { text: "Cancel any time from settings." },
            styles: { base: { padding: "0 20px 16px", margin: 0 } },
            children: [],
          },
        ],
      },
      {
        id: "signup",
        type: "flex",
        props: {},
        styles: { base: { gap: "12px", alignItems: "flex-end" } },
        children: [
          {
            id: "email",
            type: "input",
            props: {
              label: "Email",
              inputType: "email",
              name: "email",
              placeholder: "you@example.com",
            },
            styles: { base: {} },
            children: [],
          },
          {
            id: "message",
            type: "textarea",
            props: { label: "Message", rows: 3, name: "message" },
            styles: { base: {} },
            children: [],
          },
          {
            id: "subscribe",
            type: "checkbox",
            props: { label: "Subscribe", checked: true, name: "subscribe" },
            styles: { base: {} },
            children: [],
          },
          {
            id: "plan",
            type: "select",
            props: { label: "Plan", options: ["Starter", "Pro"], name: "plan" },
            styles: { base: {} },
            children: [],
          },
        ],
      },
    ],
  },
};

export function coverageDocument(): ComponentDocument {
  const parsed = parseComponentDocument(raw);
  if (!parsed.success) {
    throw new Error("Coverage fixture is invalid.");
  }
  return parsed.data;
}
