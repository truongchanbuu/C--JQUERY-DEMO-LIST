function stripTime(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function fmt(d) {
  return `${d.getDate().toString().padStart(2, "0")}.${(d.getMonth() + 1)
    .toString()
    .padStart(2, "0")}.${d.getFullYear()}`;
}

function apiDate(d) {
  if (!(d instanceof Date) || isNaN(d)) return "";
  return `${d.getFullYear()}-${(d.getMonth() + 1)
    .toString()
    .padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
}

function vndShort(n) {
  const num = Number(n) || 0,
    abs = Math.abs(num);
  if (abs >= 1e9) return (abs / 1e9).toFixed(1).replace(/\.0$/, "") + " T";
  if (abs >= 1e6) return (abs / 1e6).toFixed(1).replace(/\.0$/, "") + " TR";
  if (abs >= 1e3) return (abs / 1e3).replace(/\.0$/, "") + " N";
  return num.toLocaleString("vi-VN");
}

window.CustomerListUtils = {
  stripTime,
  fmt,
  apiDate,
  vndShort,
};
