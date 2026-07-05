export function downloadTextFile(filename: string, content: string, contentType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function printHtmlDocument(title: string, body: string): void {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>
    body{font-family:Arial,sans-serif;padding:24px;color:#111}
    h1{font-size:24px;margin:0 0 16px}
    table{width:100%;border-collapse:collapse;margin-top:12px}
    th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}
    th{background:#f7f7f7}
    .meta{margin:0 0 12px;color:#666;font-size:12px}
  </style></head><body>${body}<script>window.onload=function(){window.print();}</script></body></html>`);
  win.document.close();
}
