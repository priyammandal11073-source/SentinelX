/**
 * SentinelX RFC-4180 Compliant CSV Generator
 *
 * Implements strict CSV Formula Injection protection (CWE-1236).
 * Any cell starting with '=', '+', '-', '@', '\t', or '\r' is escaped
 * with a leading single quote (') to prevent arbitrary formula execution
 * when opened in spreadsheet software (Excel, LibreOffice, Google Sheets).
 */

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str = typeof value === 'object' ? JSON.stringify(value) : String(value);

  // Neutralize leading whitespace + spreadsheet formula trigger characters (including pipe '|')
  if (/^\s*[=+\-@\t\r|]/.test(str)) {
    str = `'${str}`;
  }

  // Also neutralize formula trigger characters immediately following embedded newlines
  str = str.replace(/(\r\n|\r|\n)([ \t]*[=+\-@\t\r|])/g, "$1'$2");

  // RFC-4180: If the string contains comma, quote, or newline, escape double quotes and wrap in quotes
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function generateCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const rowLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...rowLines].join('\r\n');
}

/**
 * Builds a multi-section CSV report document with metadata, KPIs, and detail tables.
 */
export function buildMultiSectionCsv(
  title: string,
  metadata: Record<string, string | number>,
  sections: Array<{ sectionTitle: string; headers: string[]; rows: (string | number | boolean | null | undefined)[][] }>
): string {
  const lines: string[] = [];

  // Title and banner
  lines.push(sanitizeCsvCell(`SENTINELX SECURITY REPORT: ${title.toUpperCase()}`));
  lines.push('');

  // Metadata block
  lines.push(sanitizeCsvCell('--- REPORT METADATA ---'));
  for (const [key, val] of Object.entries(metadata)) {
    lines.push(`${sanitizeCsvCell(key)},${sanitizeCsvCell(val)}`);
  }
  lines.push('');

  // Sections
  for (const sec of sections) {
    lines.push(sanitizeCsvCell(`--- ${sec.sectionTitle.toUpperCase()} ---`));
    lines.push(sec.headers.map(sanitizeCsvCell).join(','));
    for (const r of sec.rows) {
      lines.push(r.map(sanitizeCsvCell).join(','));
    }
    lines.push('');
  }

  return lines.join('\r\n');
}
