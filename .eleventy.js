module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ static: 'static' });
  eleventyConfig.addCollection('pseo', function (collectionApi) {
    return collectionApi.getFilteredByTag('pseo');
  });
  eleventyConfig.addFilter('relatedPseoPages', function (collectionItems, currentPseo, limit) {
    const pages = Array.isArray(collectionItems) ? collectionItems : [];
    const current = currentPseo || {};
    const currentPrimary = String(current.primaryKeyword || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const currentSecondary = Array.isArray(current.secondaryKeywords)
      ? current.secondaryKeywords
          .join(' ')
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean)
      : [];
    const currentKeywords = new Set(currentPrimary.concat(currentSecondary));
    const max = Number(limit) > 0 ? Number(limit) : 3;

    return pages
      .filter((item) => item && item.data && item.data.pseo && item.data.pseo.slug !== current.slug)
      .map((item) => {
        const pseo = item.data.pseo || {};
        const candidateWords = [
          pseo.primaryKeyword || '',
          Array.isArray(pseo.secondaryKeywords) ? pseo.secondaryKeywords.join(' ') : ''
        ]
          .join(' ')
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);
        const overlap = candidateWords.reduce(
          (count, word) => count + (currentKeywords.has(word) ? 1 : 0),
          0
        );
        const topicMatch = pseo.topicType === current.topicType ? 1 : 0;
        return { item, score: topicMatch * 100 + overlap };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const aTitle = (a.item.data.pseo && a.item.data.pseo.seoTitle) || '';
        const bTitle = (b.item.data.pseo && b.item.data.pseo.seoTitle) || '';
        return aTitle.localeCompare(bTitle);
      })
      .slice(0, max)
      .map((entry) => entry.item);
  });

  return {
    dir: {
      input: 'src',
      output: '_site'
    }
  };
};
