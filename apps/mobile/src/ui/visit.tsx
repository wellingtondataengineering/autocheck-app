import { CANCEL_LIMIT_HOURS, PERIODS, dayInSP, windowStart, type Period } from '@autocheck/core';
import { Chips, T } from './kit';
import { useTheme } from './theme';
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const dayLabel = (d: string) => { const t = dayInSP(new Date()), m = dayInSP(new Date(Date.now() + 864e5)), [, mo, da] = d.split('-'); return d === t ? 'Hoje' : d === m ? 'Amanhã' : `${WD[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${da}/${mo}`; };
export const visitLabel = (d: string, p: Period) => `${dayLabel(d)} · ${PERIODS[p]}`;
export const visitOk = (d: string, p: Period) => +windowStart(d, p) > Date.now() + CANCEL_LIMIT_HOURS * 3600e3;
export function VisitPicker({ date, period, onChange }: { date: string; period: Period | null; onChange(d: string, p: Period | null): void }) {
  const { c } = useTheme(), off = !date ? 'Escolha o dia primeiro.' : !visitOk(date, 'manha') ? `Manhã: só com ${CANCEL_LIMIT_HOURS} h de antecedência.` : '';
  const days = Array.from({ length: 8 }, (_, i) => dayInSP(new Date(Date.now() + i * 864e5))).filter((d) => visitOk(d, 'tarde')).slice(0, 7);
  return <><Chips label="Dia da visita" value={date || null} options={days.map((v) => ({ v, label: dayLabel(v) }))} onChange={(d) => onChange(d, period && visitOk(d, period) ? period : null)} />
    <Chips label="Período" value={period} options={(Object.keys(PERIODS) as Period[]).map((v) => ({ v, label: PERIODS[v], disabled: !date || !visitOk(date, v) }))} onChange={(p) => onChange(date, p)} />{off ? <T v="small" color={c.mute}>{off}</T> : null}</>;
}
