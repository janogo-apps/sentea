// 34000 -> "$34.000"
export function formatearMonto(n) {
  return '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
