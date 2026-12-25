import Feather from '@expo/vector-icons/Feather';
import type { ItemStatus, OrderStatus } from '@autocheck/core';
import { ITEM_STATUS, STATUS_LABEL } from '@autocheck/core';
import { useRouter, usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, BackHandler, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useKeyboard } from '../lib/keyboard';
import { F, useTheme } from './theme';

export type IconName = ComponentProps<typeof Feather>['name'];
export const Icon = ({ name, size = 18, color }: { name: IconName; size?: number; color?: string }) => { const { c } = useTheme(); return <Feather name={name} size={size} color={color ?? c.mute} aria-hidden importantForAccessibility="no" />; };
export const Mark = ({ size = 24, light }: { size?: number; light?: boolean }) => { const { c } = useTheme(); return (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z" fill={light ? '#fff' : c.main} /><Path d="M8 12.2l2.8 2.8L16.5 9" fill="none" stroke={light ? c.hero : c.onMain} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>); };

/** Carro no mesmo traço dos outros ícones. */
export const CarIcon = ({ size = 22, color }: { size?: number; color?: string }) => { const { c } = useTheme(), k = color ?? c.main; return (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={k} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><Path d="M5 11l1.6-4.3A2.6 2.6 0 0 1 9 5h6a2.6 2.6 0 0 1 2.4 1.7L19 11" /><Path d="M3 17v-3.5A2.5 2.5 0 0 1 5.5 11h13a2.5 2.5 0 0 1 2.5 2.5V17z" /><Path d="M5.5 17v2M18.5 17v2M7 14h.01M17 14h.01" /></Svg>); };
export function IconTile({ icon, tone = 'main', size = 46 }: { icon: IconName | 'car'; tone?: 'main' | 'ok' | 'warn' | 'crit' | 'solid'; size?: number }) {
  const { c } = useTheme(), m = { main: [c.main, c.soft], ok: [c.ok, c.okBg], warn: [c.warn, c.warnBg], crit: [c.crit, c.critBg], solid: [c.onMain, c.main] }[tone];
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: m[1], alignItems: 'center', justifyContent: 'center' }}>{icon === 'car' ? <CarIcon size={size * 0.52} color={m[0]} /> : <Icon name={icon} size={size * 0.46} color={m[0]} />}</View>;
}
/** Fundo em degradê com formas suaves. */
function Gradient() {
  const { c } = useTheme(), id = `g${useId().replace(/\W/g, '')}`;
  return <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.hero} /><Stop offset="1" stopColor={c.hero2} /></LinearGradient></Defs><Rect width="100" height="100" fill={`url(#${id})`} /></Svg>
    <View style={{ position: 'absolute', right: -70, top: 50, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,.07)' }} /><View style={{ position: 'absolute', left: -60, bottom: -70, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,.06)' }} /></View>;
}
const SIZES = { h1: [26, 32, F.d6], h2: [18, 24, F.d6], big: [32, 40, F.d7], body: [16, 23, F.b4], strong: [16, 23, F.b6], small: [14, 20, F.b4], label: [14, 20, F.b6] } as const;
export function T({ v = 'body', color, style, children, center, ...p }: { v?: keyof typeof SIZES; color?: string; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode } & ComponentProps<typeof Text>) {
  const { c } = useTheme(), [fontSize, lineHeight, fontFamily] = SIZES[v];
  return <Text {...(v === 'h1' || v === 'h2' ? { role: 'heading' as const } : {})} {...p} style={[{ fontSize, lineHeight, fontFamily, color: color ?? c.text, textAlign: center ? 'center' : 'left' }, style]}>{children}</Text>;
}
/** Quantas letras faltam para o mínimo. */
export const short = (v: string, min: number) => { const n = min - v.trim().length; return n === min ? `mín. ${min} letras` : n === 1 ? 'mais 1 letra' : `mais ${n} letras`; };
export const listing = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} e ${x[x.length - 1]!}`);
/** O que falta, com nome. Quem já tem algo digitado, mas inválido, aparece como "(corrigir)". */
export const needs = (keys: readonly string[], errs: Record<string, string>, label: Record<string, string>, typed: Record<string, unknown> = {}) => keys.filter((k) => errs[k]).map((k) => `${label[k] ?? k}${typed[k] ? ' (corrigir)' : ''}`);
/** Cabe em uma linha: mostra os primeiros e conta o resto. */
function brief(x: string[]) {
  for (let n = x.length; n > 1; n--) { const t = n === x.length ? listing(x) : `${x.slice(0, n).join(', ')} e mais ${x.length - n}`; if (t.length <= 40) return t; }
  return x.length > 1 ? `${x[0]!} e mais ${x.length - 1}` : x.join('');
}
/** Uma linha curta acima do botão de avançar, com o que falta para liberar. */
export function Need({ items, text, crit }: { items?: string[]; text?: string; crit?: boolean }) {
  const { c } = useTheme(), msg = text ?? (items?.length ? `Falta: ${brief(items)}` : '');
  return msg ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}><Icon name="alert-circle" size={15} color={crit ? c.crit : c.warn} /><T v="label" color={crit ? c.crit : c.warn} style={{ flexShrink: 1 }}>{msg}</T></View> : null;
}
/** `need` lista o que falta: enquanto houver algo, o botão fica apagado com o aviso logo acima. */
export function Button({ need, style, ...p }: ButtonProps & { need?: string[] }) {
  if (!need) return <Press {...p} style={style} />;
  return <View style={[{ gap: 10 }, style]}><Need items={need} /><Press {...p} disabled={p.disabled || !!need.length} /></View>;
}
interface ButtonProps { title: string; onPress(): void; kind?: 'main' | 'ghost' | 'danger'; icon?: IconName; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> }
function Press({ title, onPress, kind = 'main', icon, disabled, busy, style }: ButtonProps) {
  const { c } = useTheme(), main = kind === 'main', fg = main ? c.onMain : kind === 'danger' ? c.crit : c.text;
  return (
    <Pressable role="button" aria-label={title} aria-disabled={disabled || busy} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ minHeight: 54, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: main ? c.main : c.card, borderWidth: main ? 0 : 1.5, borderColor: kind === 'danger' ? c.crit : c.line, boxShadow: main && !disabled ? c.glow : undefined, opacity: disabled ? 0.4 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: F.b7, fontSize: 16, textAlign: 'center', flexShrink: 1 }}>{title}</Text>
    </Pressable>);
}
export const Link = ({ title, onPress }: { title: string; onPress(): void }) => { const { c } = useTheme(); return <Pressable role="link" onPress={onPress} hitSlop={8} style={{ paddingVertical: 10 }}><Text style={{ color: c.main, fontFamily: F.b6, fontSize: 15, textDecorationLine: 'underline' }}>{title}</Text></Pressable>; };
type Box = ComponentRef<typeof View>;
/** Lugares com erro na tela, para levar a pessoa até o primeiro. */
const Anchors = createContext<Set<RefObject<Box | null>> | null>(null);
function useAnchor(on: boolean) {
  const set = useContext(Anchors), ref = useRef<Box>(null);
  useEffect(() => { if (!on || !set) return; set.add(ref); return () => { set.delete(ref); }; }, [on, set]);
  return ref;
}
/** Escolhas e marcações com a mensagem de erro junto. */
export function Group({ error, children }: { error?: string; children: ReactNode }) {
  const { c } = useTheme(), ref = useAnchor(!!error);
  return <View ref={ref} collapsable={false} style={{ gap: 6 }}>{children}{error ? <T v="small" color={c.crit} role="alert">{error}</T> : null}</View>;
}
export function Progress({ at, of, title }: { at: number; of: number; title: string }) {
  const { c } = useTheme();
  return <View style={{ gap: 8 }} role="progressbar" aria-label={`Etapa ${at} de ${of}: ${title}`} aria-valuenow={at} aria-valuemin={1} aria-valuemax={of}><View style={{ flexDirection: 'row', gap: 6 }}>{Array.from({ length: of }, (_, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < at ? c.main : c.line }} />)}</View><T v="label" color={c.mute}>Etapa {at} de {of}: {title}</T></View>;
}
/** O campo em uso avisa a tela, que rola até ele. `null` quando o campo perde o foco. */
const Typing = createContext<{ focus(v: Box | null): void; grow(): void } | null>(null);
export function Field({ label, error, hint, style, ...p }: { label: string; error?: string; hint?: string } & TextInputProps) {
  const { c } = useTheme(); const [on, setOn] = useState(false), ref = useAnchor(!!error), typing = useContext(Typing);
  return (
    <View ref={ref} collapsable={false} style={{ gap: 6 }}>
      <T v="label" color={c.mute}>{label}</T>
      {/* A moldura fica fora do campo: no Android, mudar sombra ou borda do próprio campo apaga a margem do texto. */}
      <View style={{ borderWidth: 1.5, borderColor: error ? c.crit : on ? c.main : c.line, borderRadius: 14, backgroundColor: c.card, boxShadow: on ? `0px 0px 0px 4px ${c.soft}` : undefined }}><TextInput aria-label={label} placeholderTextColor={c.mute} {...p} onFocus={(e) => { setOn(true); typing?.focus(ref.current); p.onFocus?.(e); }} onBlur={(e) => { setOn(false); typing?.focus(null); p.onBlur?.(e); }} onContentSizeChange={(e) => { if (on) typing?.grow(); p.onContentSizeChange?.(e); }}
        style={[{ minHeight: 51, color: c.text, fontFamily: F.b4, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null, p.multiline ? { minHeight: 92, maxHeight: 170, textAlignVertical: 'top' } : null, style]} /></View>
      {error ? <T v="small" color={c.crit} role="alert">{error}</T> : hint ? <T v="small" color={c.mute}>{hint}</T> : null}
    </View>);
}
export function Chips<V extends string>({ label, options, value, onChange, multi }: { label?: string; options: readonly (NoInfer<V> | { v: NoInfer<V>; label: string; disabled?: boolean })[]; value: V | V[] | null; onChange(v: NoInfer<V>): void; multi?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }} role={multi ? 'group' : 'radiogroup'} aria-label={label}>
      {label ? <T v="label" color={c.mute}>{label}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => { const v = typeof o === 'string' ? o : o.v, tx = typeof o === 'string' ? o : o.label, off = typeof o === 'string' ? false : !!o.disabled, on = Array.isArray(value) ? value.includes(v) : value === v;
          return <Pressable key={v} role={multi ? 'checkbox' : 'radio'} aria-checked={on} aria-disabled={off} disabled={off} aria-label={tx} onPress={() => onChange(v)}
            style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 23, borderWidth: 1.5, borderColor: on ? c.main : c.line, backgroundColor: on ? c.main : c.card, opacity: off ? 0.4 : 1 }}>
            <Text style={{ fontFamily: F.b6, fontSize: 15, color: on ? c.onMain : c.text }}>{tx}</Text></Pressable>; })}
      </View>
    </View>);
}
export function Check({ on, onChange, children }: { on: boolean; onChange(v: boolean): void; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable role="checkbox" aria-checked={on} onPress={() => onChange(!on)} style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: on ? c.main : c.line, backgroundColor: on ? c.soft : c.card }}>
      <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: on ? c.main : c.mute, backgroundColor: on ? c.main : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={16} color="#fff" /> : null}</View>
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T v="small">{children}</T> : children}</View>
    </Pressable>);
}
export function Card({ title, children, style, onPress, label }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle>; onPress?(): void; label?: string }) {
  const { c } = useTheme(), st: ViewStyle = { backgroundColor: c.card, borderWidth: 1, borderColor: c.edge, borderRadius: 22, padding: 18, gap: 8, boxShadow: c.shadow };
  const inner = <>{title ? <T v="label" color={c.mute}>{title}</T> : null}{children}</>;
  return onPress ? <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [st, { opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>{inner}</Pressable> : <View style={[st, style]}>{inner}</View>;
}
export const Row = ({ k, v, strong }: { k: string; v: ReactNode; strong?: boolean }) => { const { c } = useTheme(); return (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 4 }}><T v={strong ? 'strong' : 'body'} color={strong ? c.text : c.mute}>{k}</T>{typeof v === 'string' || typeof v === 'number' ? <T v="strong" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T> : v}</View>); };
export const Bullet = ({ icon = 'check', color, children }: { icon?: IconName; color?: string; children: ReactNode }) => { const { c } = useTheme(); return (
  <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 3 }}><Icon name={icon} size={16} color={color ?? c.ok} /></View><T style={{ flex: 1 }}>{children}</T></View>); };
type Tone = 'ok' | 'warn' | 'crit' | 'nv' | 'main';
export function Tag({ tone, children }: { tone: Tone; children: string }) {
  const { c } = useTheme(), m = { ok: [c.ok, c.okBg], warn: [c.warn, c.warnBg], crit: [c.crit, c.critBg], nv: [c.mute, c.nvBg], main: [c.main, c.soft] }[tone];
  return <View style={{ alignSelf: 'flex-start', backgroundColor: m[1], borderRadius: 12, paddingHorizontal: 11, paddingVertical: 4 }}><Text style={{ color: m[0], fontFamily: F.b7, fontSize: 13 }}>{children}</Text></View>;
}
export const ItemTag = ({ s }: { s: ItemStatus }) => <Tag tone={s}>{ITEM_STATUS[s]}</Tag>;
export const StatusTag = ({ s, label }: { s: OrderStatus; label?: string }) => <Tag tone={['entregue', 'repassado', 'autorizado'].includes(s) ? 'ok' : ['recusado', 'cancelado', 'estornado'].includes(s) ? 'nv' : ['contestado', 'em_revisao', 'criado'].includes(s) ? 'warn' : 'main'}>{label ?? STATUS_LABEL[s]}</Tag>;
export function Timeline({ steps }: { steps: { title: string; note?: string; state: 'done' | 'now' | 'next' }[] }) {
  const { c } = useTheme();
  return <View>{steps.map((s, i) => (
    <View key={s.title} style={{ flexDirection: 'row', gap: 12 }} aria-label={`${s.title}: ${s.state === 'done' ? 'concluído' : s.state === 'now' ? 'em andamento' : 'ainda não começou'}`}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: s.state === 'done' ? c.ok : s.state === 'now' ? c.main : c.line, backgroundColor: s.state === 'done' ? c.ok : s.state === 'now' ? c.soft : 'transparent' }}>{s.state === 'done' ? <Icon name="check" size={14} color={c.card} /> : null}</View>
        {i < steps.length - 1 ? <View style={{ flex: 1, width: 2, minHeight: 16, backgroundColor: s.state === 'done' ? c.ok : c.line }} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: 16 }}><T v="strong" color={s.state === 'next' ? c.mute : c.text}>{s.title}</T>{s.note ? <T v="small" color={c.mute}>{s.note}</T> : null}</View>
    </View>))}</View>;
}
export const Loading = () => { const { c } = useTheme(); return <View style={{ padding: 40, alignItems: 'center' }} aria-label="Carregando"><ActivityIndicator color={c.main} size="large" /></View>; };
export const Empty = ({ icon, title, text }: { icon: IconName; title: string; text: string }) => { const { c } = useTheme(); return <View style={{ alignItems: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 12 }}><IconTile icon={icon} size={68} /><T v="h2" center>{title}</T><T center color={c.mute}>{text}</T></View>; };
export const Notice = ({ tone, title, children }: { tone: 'ok' | 'warn' | 'crit' | 'main'; title?: string; children: ReactNode }) => { const { c } = useTheme(), m = { ok: [c.ok, c.okBg], warn: [c.warn, c.warnBg], crit: [c.crit, c.critBg], main: [c.main, c.soft] }[tone]; return <View role={tone === 'crit' ? 'alert' : undefined} style={{ backgroundColor: m[1], borderRadius: 18, padding: 16, gap: 6 }}>{title ? <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}><Icon name={({ ok: 'check-circle', warn: 'clock', crit: 'alert-circle', main: 'info' } as const)[tone]} size={19} color={m[0]} /><T v="strong" color={m[0]} style={{ flex: 1 }}>{title}</T></View> : null}{typeof children === 'string' ? <T>{children}</T> : children}</View>; };
export const Failure = ({ error, retry }: { error: unknown; retry(): void }) => <Notice tone="crit" title="Não foi possível carregar"><T>{(error as Error)?.message ?? 'Tente de novo.'}</T><Button kind="ghost" title="Tentar de novo" onPress={retry} /></Notice>;

export function Screen({ children, title, eyebrow, back, right, footer, wide, hero, overlap, nav, errorTick }: { children: ReactNode; title?: string; eyebrow?: string; back?: string | true | (() => void); right?: ReactNode; footer?: ReactNode; wide?: boolean; /** O primeiro cartão sobe sobre a abertura. */ overlap?: boolean; /** Menu fixo das telas principais. */ nav?: ReactNode; /** Cada aumento leva até o primeiro erro da tela. */ errorTick?: number; /** Abertura colorida no lugar do cabeçalho. */ hero?: ReactNode }) {
  const { c } = useTheme(), r = useRouter(), max = wide ? 1000 : 560, box: ViewStyle = { width: '100%', maxWidth: max, alignSelf: 'center' };
  const anchors = useRef(new Set<RefObject<Box | null>>()).current, scroll = useRef<ComponentRef<typeof ScrollView>>(null), inner = useRef<Box>(null);
  useEffect(() => {
    if (!errorTick) return;
    const at = (v: Box | null) => new Promise<number>((ok) => (v ? v.measureInWindow((_x, y) => ok(y)) : ok(Infinity)));
    const t = setTimeout(async () => { const top = await at(inner.current), ys = await Promise.all([...anchors].map((a) => at(a.current))), y = Math.min(...ys) - top; if (Number.isFinite(y)) scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }); }, 60);
    return () => clearTimeout(t);
  }, [errorTick, anchors]);
  // Teclado: a área de rolagem encolhe e o campo em uso sobe para dentro dela.
  const kb = useKeyboard(), field = useRef<Box | null>(null), offset = useRef(0), late = useRef<ReturnType<typeof setTimeout>>(undefined), last = useRef(kb), area = useRef<Box>(null);
  last.current = kb;
  const reveal = useCallback((wait: number, again = false) => {
    clearTimeout(late.current);
    late.current = setTimeout(() => {
      const f = field.current, a = area.current; if (!f || !a || !last.current.open) return;
      a.measureInWindow((_x, top, _w, h) => f.measureInWindow((_fx, y, _fw, fh) => {
        const over = y + fh + 16 - (top + h), above = y - 12 - top, by = over > 0 ? over : above < 0 ? above : 0;
        if (Math.abs(by) < 1) return;
        scroll.current?.scrollTo({ y: Math.max(0, offset.current + by), animated: !again });
        // Confere depois da animação: se algo a interrompeu, vai direto.
        if (!again) reveal(450, true);
      }));
    }, wait);
  }, []);
  useEffect(() => { if (kb.open) reveal(Platform.OS === 'ios' ? 280 : 60); }, [kb, reveal]);
  useEffect(() => () => clearTimeout(late.current), []);
  const typing = useRef({ focus: (v: Box | null) => { field.current = v; if (v) reveal(80); }, grow: () => reveal(30) }).current;
  // Telas de baixo da pilha continuam montadas: só a que está à vista define o título.
  const path = usePathname(), own = useRef(path);
  useEffect(() => { if (Platform.OS === 'web' && path === own.current) document.title = title ? `${title} · AutoCheck` : 'AutoCheck'; }, [title, path]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>{hero ? <SafeAreaView edges={['top']} style={{ backgroundColor: c.hero }} /> : null}<SafeAreaView edges={hero ? ['left', 'right', 'bottom'] : undefined} style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingBottom: kb.height }}>
        {hero ? null : <View style={[box, { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66, paddingHorizontal: 18, paddingVertical: 10 }]}>
          {back ? <IconButton icon="chevron-left" label="Voltar" onPress={() => (typeof back === 'function' ? back() : typeof back === 'string' ? r.dismissTo(back as never) : r.canGoBack() ? r.back() : r.replace('/'))} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}><Mark /><Text style={{ fontFamily: F.d7, fontSize: 18, color: c.text }}>Auto<Text style={{ color: c.main }}>Check</Text></Text></View>
          {right}
        </View>}
        <View ref={area} collapsable={false} style={{ flex: 1 }}><ScrollView ref={scroll} style={{ flex: 1 }} scrollEventThrottle={16} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          {hero ? <View style={{ backgroundColor: c.hero, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' }}><Gradient /><View style={[box, { padding: 22, paddingBottom: overlap ? 66 : 30 }]}>{hero}</View></View> : null}
          <View ref={inner} collapsable={false} style={[box, { padding: 18, paddingTop: hero ? 22 : 6, paddingBottom: 36, gap: 16 }, overlap ? { marginTop: -62 } : null]}>
          {eyebrow || title ? <View style={{ gap: 4 }}>{eyebrow ? <T v="label" color={c.main}>{eyebrow}</T> : null}{title ? <T v="h1">{title}</T> : null}</View> : null}
          <Typing.Provider value={typing}><Anchors.Provider value={anchors}>{children}</Anchors.Provider></Typing.Provider>
          </View>
        </ScrollView></View>
        {footer && kb.room >= 440 ? <View style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: c.up }}><View style={[box, { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, gap: 10 }]}>{footer}</View></View> : null}
        {nav && !kb.open ? <View style={{ backgroundColor: c.card, boxShadow: footer ? undefined : c.up, borderTopLeftRadius: footer ? 0 : 24, borderTopRightRadius: footer ? 0 : 24 }}><View style={box}>{nav}</View></View> : null}
      </View>
    </SafeAreaView></View>);
}
export function IconButton({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress(): void; badge?: number }) {
  const { c } = useTheme();
  return <Pressable role="button" aria-label={badge ? `${label}, ${badge} novos` : label} onPress={onPress} hitSlop={4} style={{ width: 44, height: 44, borderRadius: 16, borderWidth: 1, borderColor: c.edge, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card, boxShadow: c.shadow }}><Icon name={icon} size={22} color={c.text} />
    {badge ? <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.crit, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Text style={{ color: c.card, fontSize: 12, fontFamily: F.b7 }}>{badge > 9 ? '9+' : badge}</Text></View> : null}</Pressable>;
}

/** Janela por cima de tudo. No celular fica na mesma janela do app, para enxergar o teclado; no navegador, o Modal cuida do foco e do Esc. */
function Layer({ visible, onClose, children }: { visible: boolean; onClose(): void; children: ReactNode }) {
  const shut = useRef(onClose); shut.current = onClose;
  useEffect(() => { if (!visible || Platform.OS !== 'android') return; const s = BackHandler.addEventListener('hardwareBackPress', () => { shut.current(); return true; }); return () => s.remove(); }, [visible]);
  if (Platform.OS === 'web') return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>{children}</Modal>;
  return visible ? <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>{children}</View> : null;
}
interface Ask { title: string; text?: string; ok: string; danger?: boolean; input?: { label: string; placeholder?: string; min: number } }
interface UI { toast(m: string, tone?: 'ok' | 'crit'): void; ask(a: Ask): Promise<string | null> }
const U = createContext<UI>(null as never);
export const useUI = () => useContext(U);
export function UIProvider({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const [t, setT] = useState<{ m: string; tone: 'ok' | 'crit' } | null>(null), [a, setA] = useState<Ask | null>(null), [v, setV] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), res = useRef<(x: string | null) => void>(undefined);
  const toast = useCallback((m: string, tone: 'ok' | 'crit' = 'ok') => { clearTimeout(timer.current); setT({ m, tone }); timer.current = setTimeout(() => setT(null), tone === 'ok' ? 3000 : 5000); }, []);
  const ask = useCallback((x: Ask) => new Promise<string | null>((r) => { res.current = r; setV(''); setA(x); }), []);
  const kb = useKeyboard(), small = kb.room < 520;
  const close = (x: string | null) => { setA(null); res.current?.(x); };
  return (
    <U.Provider value={{ toast, ask }}>
      <View style={{ flex: 1 }} importantForAccessibility={a && Platform.OS === 'android' ? 'no-hide-descendants' : 'auto'}>{children}</View>
      {t ? <SafeAreaView pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 18, paddingTop: 8 }}><Pressable role="status" onPress={() => setT(null)} style={{ maxWidth: 520, width: '100%', flexDirection: 'row', gap: 10, backgroundColor: t.tone === 'ok' ? c.okBg : c.critBg, borderWidth: 1, borderColor: t.tone === 'ok' ? c.ok : c.crit, borderRadius: 18, padding: 16, boxShadow: c.shadow }}><Icon name={t.tone === 'ok' ? 'check-circle' : 'alert-circle'} color={t.tone === 'ok' ? c.ok : c.crit} /><T v="strong" style={{ flex: 1 }}>{t.m}</T></Pressable></SafeAreaView> : null}
      <Layer visible={!!a} onClose={() => close(null)}>
        <View style={{ flex: 1, backgroundColor: c.shade, justifyContent: 'center', padding: kb.open ? 12 : 20, paddingBottom: (kb.open ? 12 : 20) + kb.height, paddingTop: kb.open ? 36 : 20 }}>
          {a ? <View role="dialog" aria-modal style={{ backgroundColor: c.card, borderRadius: 26, padding: small ? 16 : 22, gap: 12, width: '100%', maxWidth: 440, maxHeight: '100%', alignSelf: 'center' }}>
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 12, padding: 4 }} keyboardShouldPersistTaps="handled"><T v="h2">{a.title}</T>{a.text && !small ? <T color={c.mute}>{a.text}</T> : null}
            {a.input ? <Field label={a.input.label} placeholder={a.input.placeholder} value={v} onChangeText={setV} multiline maxLength={1000} autoFocus /> : null}</ScrollView>
            <Button title={a.ok} kind={a.danger ? 'danger' : 'main'} need={a.input && v.trim().length < a.input.min ? [`texto (${short(v, a.input.min)})`] : []} onPress={() => close(a.input ? v.trim() : 'ok')} />{small ? null : <Button title="Voltar" kind="ghost" onPress={() => close(null)} />}
          </View> : null}
        </View>
      </Layer>
    </U.Provider>);
}
