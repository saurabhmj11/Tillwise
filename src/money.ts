const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const money = (n: number) =>
  (n < 0 ? '−' : '') + '₹' + fmt.format(Math.abs(n) / 100)
