export function formatMs(value) {
  return typeof value === "number" ? `${Math.round(value)}ms` : "-";
}

function formatRss(value) {
  return typeof value === "number" ? `${Math.round(value / 1024)}MB` : "-";
}

export function printRttSummary(rows, target) {
  const latest = rows.at(-1);
  if (!latest) {
    process.stdout.write(`No ${target} RTT rows yet.\n`);
    return;
  }
  const label = target === "channel" ? "Channel" : "Surface";
  process.stdout.write(`${label} RTT runs: ${rows.length}\n`);
  process.stdout.write(
    `Latest: ${latest[target].id} ${latest.package.spec} ${latest.package.version} ${latest.run.status} samples=${latest.rtt.warmSamples?.length ?? 0} p50=${formatMs(latest.rtt.p50Ms)} p95=${formatMs(latest.rtt.p95Ms)}\n`,
  );
  for (const row of rows.slice(-10)) {
    const columns = [
      row.run.startedAt,
      row[target].id,
      row[target].scenario,
      row.package.spec,
      row.package.version,
      row.run.status,
      `samples=${row.rtt.warmSamples?.length ?? 0}`,
      ...(target === "channel" ? [`retries=${row.polling?.retryCount ?? 0}`] : []),
      `rtt_p50=${formatMs(row.rtt.p50Ms)}`,
      `rtt_p95=${formatMs(row.rtt.p95Ms)}`,
      `rss_p50=${formatRss(row.resources?.maxRssKb?.p50)}`,
      `rss_p95=${formatRss(row.resources?.maxRssKb?.p95)}`,
    ];
    process.stdout.write(`${columns.join("  ")}\n`);
  }
}
