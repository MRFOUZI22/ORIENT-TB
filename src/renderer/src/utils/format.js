// Central monetary formatter for the app
// Formats a number as 123'000.00 DA
export function formatDA(value) {
  if (value === null || value === undefined || value === '') return "0.00 DA";
  const num = Number(String(value).replace(/\s+/g, '').replace(/,/g, '.'));
  if (isNaN(num)) return "0.00 DA";
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const parts = abs.toFixed(2).split('.');
  const int = parts[0];
  const dec = parts[1];
  const intWithApos = int.replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  return `${sign}${intWithApos}.${dec} DA`;
}

// Format number with thousand separators (no currency symbol)
// Formats a number as 123,000.00
export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return "0.00";
  const num = Number(String(value).replace(/\s+/g, '').replace(/,/g, '.'));
  if (isNaN(num)) return "0.00";
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const parts = abs.toFixed(2).split('.');
  const int = parts[0];
  const dec = parts[1];
  const intWithComma = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${intWithComma}.${dec}`;
}

export default formatDA;
