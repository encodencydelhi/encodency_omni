export function moneyMinor(value: string, currency: string) {
  const amount = BigInt(value),
    negative = amount < 0n,
    absolute = negative ? -amount : amount;
  return `${negative ? "-" : ""}${currency} ${(absolute / 100n).toLocaleString("en-IN")}.${(absolute % 100n).toString().padStart(2, "0")}`;
}
/** RFC-style quoted cells, CRLF and escaped quotes; bounded before parsing. */
export function parseLedgerCsv(input: string) {
  if (input.length > 500000) throw new Error("CSV must be under 500 KB.");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n" || c === "\r")) {
      row.push(cell);
      cell = "";
      if (c !== ",") {
        if (c === "\r" && input[i + 1] === "\n") i++;
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw new Error("CSV has an unclosed quote.");
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  const header =
    rows.shift()?.map((value) => value.trim().replace(/^\uFEFF/, "")) ?? [];
  const required = [
    "kind",
    "amount",
    "currency",
    "occurredAt",
    "note",
    "externalKey",
  ];
  if (
    required.some((key) => !header.includes(key)) ||
    new Set(header).size !== header.length
  )
    throw new Error(
      `CSV headers must include ${required.join(", ")} without duplicates.`,
    );
  if (rows.length > 500) throw new Error("Import up to 500 rows at a time.");
  return rows.map((values, index) => {
    if (values.length !== header.length)
      throw new Error(`Row ${index + 2} has the wrong number of columns.`);
    const entry: Record<string, unknown> = Object.fromEntries(
      header.map((key, i) => [key, values[i]?.trim() ?? ""]),
    );
    for (const key of ["campaignId", "hourlyRate"])
      if (!entry[key]) delete entry[key];
    if (entry.minutes) entry.minutes = Number(entry.minutes);
    else delete entry.minutes;
    return entry;
  });
}
export function widgetEmbed(origin: string, key: string) {
  const src = `${origin}/enquiry/${encodeURIComponent(key)}`,
    id = `media360-${key}`;
  return `<iframe id="${id}" src="${src}" title="Business enquiry" style="width:100%;max-width:420px;height:620px;border:0;border-radius:16px" loading="lazy" referrerpolicy="no-referrer"></iframe>\n<script>\n(function(){var frame=document.getElementById(${JSON.stringify(id)});window.addEventListener('message',function(event){if(event.source===frame.contentWindow&&event.origin===${JSON.stringify(origin)}&&event.data&&event.data.type==='media360-widget:ready'){frame.contentWindow.postMessage({type:'media360-widget:init'},${JSON.stringify(origin)});}});})();\n</script>`;
}
