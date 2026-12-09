const formatRef = (ref, fields = ['name']) => {
  if (!ref) return null;
  if (typeof ref === 'object' && ref._id) {
    const out = { id: String(ref._id) };
    for (const field of fields) {
      if (ref[field] !== undefined) out[field] = ref[field];
    }
    return out;
  }
  return String(ref);
};

module.exports = { formatRef };
