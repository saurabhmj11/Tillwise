const rupees = new Intl.NumberFormat('en-IN')
const withPaise = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
// Keep the decimal precision in editable fields without adding grouping commas.
export const amountText = (n: number) =>
  (n / 100).toFixed(n % 100 === 0 ? 0 : 2)

export const money = (n: number) =>
  (n < 0 ? '−' : '') +
  '₹' +
  (n % 100 === 0 ? rupees : withPaise).format(Math.abs(n) / 100)
