/**
 * Downloads the standalone Classic v1.0 LAMBO.HTML file with lambo-normal.png
 * ("LAMBO.png") embedded directly as a base64 PNG favicon and app icon.
 */

export const CLASSIC_HTML_URL = './assets/aistudio/LAMBO_283c1384.html';
const LAMBO_ICON_URL = './assets/aistudio/lambo-normal_41f68b85.png';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function downloadClassicHtmlWithIcon(): Promise<void> {
  const [htmlRes, iconRes] = await Promise.all([
    fetch(CLASSIC_HTML_URL),
    fetch(LAMBO_ICON_URL),
  ]);

  if (!htmlRes.ok) {
    throw new Error('Could not load Classic v1.0 HTML file.');
  }

  let htmlText = await htmlRes.text();

  if (iconRes.ok) {
    const iconBuf = await iconRes.arrayBuffer();
    const base64Png = arrayBufferToBase64(iconBuf);
    const dataUri = `data:image/png;base64,${base64Png}`;
    const iconTags = [
      `  <link rel="icon" type="image/png" href="${dataUri}" />`,
      `  <link rel="shortcut icon" type="image/png" href="${dataUri}" />`,
      `  <link rel="apple-touch-icon" href="${dataUri}" />`,
    ].join('\n');

    if (htmlText.includes('</title>')) {
      htmlText = htmlText.replace('</title>', `</title>\n${iconTags}`);
    } else if (htmlText.includes('</head>')) {
      htmlText = htmlText.replace('</head>', `${iconTags}\n</head>`);
    }
  }

  const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = 'LAMBO-Classic-v1.0.html';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
}
