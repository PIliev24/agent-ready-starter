export type EmailContent = {
  subject: string;
  heading: string;
  paragraphs: string[];
  action?: { label: string; url: string };
};

function escape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** One plain layout for every email: a heading, paragraphs, one button. */
export function renderEmail(content: EmailContent): {
  subject: string;
  html: string;
  text: string;
} {
  const button = content.action
    ? `<p><a href="${escape(content.action.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#18181b;color:#fafafa;text-decoration:none">${escape(content.action.label)}</a></p>`
    : "";
  const html = [
    `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:24px;color:#18181b;max-width:480px">`,
    `<h1 style="font-size:20px">${escape(content.heading)}</h1>`,
    ...content.paragraphs.map((p) => `<p>${escape(p)}</p>`),
    button,
    `</div>`,
  ].join("");
  const text = [
    content.heading,
    "",
    ...content.paragraphs,
    ...(content.action
      ? ["", `${content.action.label}: ${content.action.url}`]
      : []),
  ].join("\n");
  return { subject: content.subject, html, text };
}
