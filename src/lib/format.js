export function parseLocal(iso) {
  return new Date(iso + 'T12:00:00')
}

export function toISODate(d) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO() {
  return toISODate(new Date())
}

export function addDaysISO(iso, days) {
  const d = parseLocal(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function monthsAgoISO(months) {
  const now = new Date()
  return toISODate(new Date(now.getFullYear(), now.getMonth() - months, Math.min(now.getDate(), 28)))
}

function addMonths(d, n) {
  const day = d.getDate()
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1, 12)
  const lastDay = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()
  x.setDate(Math.min(day, lastDay))
  return x
}

/**
 * Idade em linguagem natural entre o nascimento e uma data.
 * Ex.: "8 meses e 14 dias", "2 anos e 1 mês", "12 dias", "recém-nascido".
 */
export function formatAge(birthISO, dateISO) {
  if (!birthISO || !dateISO) return ''
  const birth = parseLocal(birthISO)
  const date = parseLocal(dateISO)
  if (Number.isNaN(birth.getTime()) || Number.isNaN(date.getTime())) return ''
  if (date < birth) return 'antes do nascimento'

  let years = 0
  while (addMonths(birth, (years + 1) * 12) <= date) years++
  let months = 0
  while (addMonths(birth, years * 12 + months + 1) <= date) months++
  const anchor = addMonths(birth, years * 12 + months)
  const days = Math.floor((date - anchor) / 86400000)

  const ano = (n) => `${n} ${n === 1 ? 'ano' : 'anos'}`
  const mes = (n) => `${n} ${n === 1 ? 'mês' : 'meses'}`
  const dia = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`

  if (years > 0) return months > 0 ? `${ano(years)} e ${mes(months)}` : ano(years)
  if (months > 0) return days > 0 ? `${mes(months)} e ${dia(days)}` : mes(months)
  return days === 0 ? 'recém-nascido' : dia(days)
}

export function daysUntilISO(iso) {
  if (!iso) return null
  const diff = parseLocal(iso) - parseLocal(todayISO())
  return Math.round(diff / 86400000)
}

/** Próxima ocorrência anual de uma data (aniversário), incluindo hoje. */
export function nextAnnualDate(iso) {
  if (!iso) return null
  const base = parseLocal(iso)
  const now = parseLocal(todayISO())
  let candidate = new Date(now.getFullYear(), base.getMonth(), base.getDate(), 12)
  if (candidate < now) candidate = new Date(now.getFullYear() + 1, base.getMonth(), base.getDate(), 12)
  return toISODate(candidate)
}

export function formatDateLong(iso) {
  if (!iso) return ''
  return parseLocal(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}