const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parsePagination = (page = 1, limit = 20) => {
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  return {
    pageNum,
    limitNum,
    skip: (pageNum - 1) * limitNum,
  };
};

const buildPaginationMeta = (total, pageNum, limitNum) => ({
  total,
  page: pageNum,
  limit: limitNum,
  pages: Math.max(1, Math.ceil(total / limitNum)),
});

module.exports = { escapeRegex, parsePagination, buildPaginationMeta };
