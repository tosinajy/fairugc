const { decodeMultiline, readCsv, toNumber } = require('./csv-utils');

const scenarios = readCsv('csv/pitch/templates.csv')
  .filter((row) => row.kind === 'pushback')
  .map((row) => ({
    slug: row.slug,
    scenario: row.group,
    label: row.label,
    variant: toNumber(row.variant, 1),
    content: decodeMultiline(row.content)
  }));

module.exports = { scenarios };
