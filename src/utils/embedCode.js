/**
 * Build the iframe embed snippet shown in the "Embed Tire Tool" panel.
 *
 * Width and height are free text in the UI and end up inside HTML attributes of
 * code the user pastes into their own site, so they are reduced to plain numbers
 * here. A value like `100%" onload="...` must never reach the snippet.
 */

const DEFAULT_WIDTH = '100%';
const DEFAULT_HEIGHT = 400;

/** @returns {string} A safe CSS width: "1-100%" or "100-4000px"; otherwise "100%" */
export function sanitizeEmbedWidth(raw) {
  const match = String(raw ?? '').trim().match(/^(\d{1,4})(%|px)?$/i);
  if (!match) return DEFAULT_WIDTH;

  const value = parseInt(match[1], 10);
  if (match[2] === '%') {
    return value >= 1 && value <= 100 ? `${value}%` : DEFAULT_WIDTH;
  }
  return value >= 100 && value <= 4000 ? `${value}px` : DEFAULT_WIDTH;
}

/** @returns {number} A whole number of pixels from 100 to 4000; otherwise 400 */
export function sanitizeEmbedHeight(raw) {
  const match = String(raw ?? '').trim().match(/^(\d{1,4})(?:px)?$/i);
  if (!match) return DEFAULT_HEIGHT;

  const value = parseInt(match[1], 10);
  return value >= 100 && value <= 4000 ? value : DEFAULT_HEIGHT;
}

/** @returns {string} The iframe HTML for the given embed URL and dimensions */
export function buildEmbedCode(url, width, height) {
  const safeUrl = String(url).replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
  return `<iframe src="${safeUrl}" width="${sanitizeEmbedWidth(width)}" height="${sanitizeEmbedHeight(height)}px" frameborder="0" style="border: 1px solid #333; border-radius: 8px;" title="Tire Engineering Tool"></iframe>`;
}
