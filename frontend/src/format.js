export const fmtMoney = (n) =>
  n === null || n === undefined
    ? '-'
    : Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString() : '-');
