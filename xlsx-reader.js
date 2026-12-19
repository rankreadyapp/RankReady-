// Reads .xlsx files in the browser with no outside library.
(() => {
  const text = new TextDecoder();

  async function unzip(buffer, wanted) {
    const view = new DataView(buffer), bytes = new Uint8Array(buffer), out = {};
    let end = buffer.byteLength - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('This is not a valid .xlsx file.');
    let at = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true);
      const nameLen = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
      const name = text.decode(bytes.subarray(at + 46, at + 46 + nameLen));
      at += 46 + nameLen + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      if (!wanted.test(name)) continue;
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const raw = bytes.slice(start, start + size);
      out[name] = method === 0 ? text.decode(raw)
        : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    return out;
  }

  const all = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];
  const parse = xml => new DOMParser().parseFromString(xml, 'application/xml');
  const clean = s => s.replace(/_x000D_/g, '').replace(/\r\n?/g, '\n').trim();
  const runs = node => all(node, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');

  // Returns every sheet's rows as objects keyed by lower-case column heading.
  window.readXlsx = async buffer => {
    const files = await unzip(buffer, /^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml)$/);
    const shared = files['xl/sharedStrings.xml'] ? all(parse(files['xl/sharedStrings.xml']), 'si').map(runs) : [];
    const records = [];
    for (const name of Object.keys(files).filter(f => f.includes('worksheets/')).sort()) {
      let heads = null;
      for (const row of all(parse(files[name]), 'row')) {
        const cells = [];
        all(row, 'c').forEach((c, i) => {
          const ref = (c.getAttribute('r') || '').replace(/\d/g, '');
          const col = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : i;
          const type = c.getAttribute('t'), v = all(c, 'v')[0];
          cells[col] = clean(type === 'inlineStr' ? runs(c) : !v ? '' : type === 's' ? shared[+v.textContent] || '' : v.textContent);
        });
        if (!heads) { if (cells.some(Boolean)) heads = Array.from(cells, c => (c || '').toLowerCase()); continue; }
        if (cells.some(Boolean)) records.push(Object.fromEntries(heads.map((h, i) => [h, cells[i] || ''])));
      }
    }
    return records;
  };
})();
