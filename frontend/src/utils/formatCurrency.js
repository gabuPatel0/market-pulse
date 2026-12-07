const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const formatCurrency = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    return inrFormatter.format(0);
  }
  return inrFormatter.format(num);
};
