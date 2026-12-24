export async function openPdf(html: string, _title: string) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  f.setAttribute('aria-hidden', 'true');
  await new Promise<void>((ok) => { f.onload = () => ok(); f.srcdoc = html; document.body.appendChild(f); });
  await Promise.all(Array.from(f.contentDocument!.images, (i) => i.decode().catch(() => undefined)));
  f.contentWindow!.focus(); f.contentWindow!.print();
  setTimeout(() => f.remove(), 60_000);
}
