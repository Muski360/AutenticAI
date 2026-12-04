const formatter = new Intl.DateTimeFormat('en', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function brasiliaDate(date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function billingDates(activation, now = new Date()) {
  if (!activation) return { ativado_em: null, proxima_renovacao: null };

  const activated = brasiliaDate(new Date(activation));
  const today = brasiliaDate(now);
  const reference = today < activated ? activated : today;
  const day = Number(activated.slice(-2));
  const [year, month] = reference.split('-').map(Number);

  function anniversary(year, month) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10);
  }

  const thisMonth = anniversary(year, month);
  const next = thisMonth > reference ? thisMonth : anniversary(year, month + 1);
  return { ativado_em: activated, proxima_renovacao: next };
}
