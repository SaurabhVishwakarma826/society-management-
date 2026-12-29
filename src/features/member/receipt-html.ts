export interface ReceiptPage { lang: string; title: string; society: string; address: string; amount: string; lines: [label: string, value: string][]; foot: string }

/** Names and titles are typed by people, so they must never be read as HTML. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function receiptHtml(p: ReceiptPage): string {
  const e = escapeHtml;
  return `<!doctype html><html lang="${e(p.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{font-family:'Noto Sans Devanagari','Noto Sans',sans-serif;color:#1C1B1A;padding:40px;font-size:18px;line-height:1.6}
h1{font-size:26px;margin:0}h2{font-size:20px;margin:24px 0 0}.amount{font-size:40px;font-weight:700;margin:8px 0 16px}
table{width:100%;border-collapse:collapse}td{padding:10px 0;border-bottom:1px solid #DAD5CC;vertical-align:top}td:first-child{color:#57534E;width:40%}footer{margin-top:32px;color:#57534E;font-size:14px}
</style></head><body><h1>${e(p.society)}</h1><div>${e(p.address)}</div><h2>${e(p.title)}</h2><div class="amount">${e(p.amount)}</div>
<table>${p.lines.map(([label, value]) => `<tr><td>${e(label)}</td><td>${e(value)}</td></tr>`).join('')}</table><footer>${e(p.foot)}</footer></body></html>`;
}
