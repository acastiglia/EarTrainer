import { escapeHtml } from "./html";

export interface ExplainThisOptions {
  /** The button's content, as safe HTML. */
  trigger: string;
  triggerClass: string;
  /** The button's accessible name, when its content doesn't give one. */
  name?: string;
  /** The explanation, as safe HTML. */
  content: string;
}

export function explainThisMarkup({ trigger, triggerClass, name, content }: ExplainThisOptions): string {
  const label = name === undefined ? "" : ` aria-label="${escapeHtml(name)}"`;
  return (
    `<explain-this><button type="button" class="${triggerClass}"${label} aria-expanded="false">${trigger}</button>` +
    `<div class="explanation" popover="manual" hidden>${content}</div></explain-this>`
  );
}

const infoIcon =
  `<svg class="info-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">` +
  `<circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/>` +
  `<path d="M8 7.25v4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>` +
  `<circle cx="8" cy="4.75" r="1.1" fill="currentColor"/></svg>`;

/** A round ⓘ button that opens an explanation. */
export function infoButtonMarkup(name: string, content: string): string {
  return explainThisMarkup({ trigger: infoIcon, triggerClass: "info-button", name, content });
}
