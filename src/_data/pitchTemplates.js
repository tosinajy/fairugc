const { decodeMultiline, readCsv, toNumber } = require('./csv-utils');

const tones = readCsv('csv/pitch/templates.csv')
  .filter((row) => row.kind === 'pitch')
  .map((row) => ({
    slug: row.slug,
    tone: row.group,
    label: row.label,
    variant: toNumber(row.variant, 1),
    content: decodeMultiline(row.content)
  }));

module.exports = { tones };
