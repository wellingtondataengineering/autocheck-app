import Feather from '@expo/vector-icons/Feather';
import type { ItemStatus, OrderStatus } from '@autocheck/core';
import { ITEM_STATUS, STATUS_LABEL } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { F, useTheme } from './theme';

export type IconName = ComponentProps<typeof Feather>['name'];
export const Icon = ({ name, size = 18, color }: { name: IconName; size?: number; color?: string }) => { const { c } = useTheme(); return <Feather name={name} size={size} color={color ?? c.mute} aria-hidden importantForAccessibility="no" />; };
export const Mark = ({ size = 24, light }: { size?: number; light?: boolean }) => { const { c } = useTheme(); return (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z" fill={light ? '#fff' : c.main} /><Path d="M8 12.2l2.8 2.8L16.5 9" fill="none" stroke={light ? c.main : '#fff'} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>); };

const SIZES = { h1: [24, 30, F.d6], h2: [18, 24, F.d6], big: [32, 40, F.d7], body: [16, 23, F.b4], strong: [16, 23, F.b6], small: [14, 20, F.b4], label: [14, 20, F.b6] } as const;
export function T({ v = 'body', color, style, children, center, ...p }: { v?: keyof typeof SIZES; color?: string; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode } & ComponentProps<typeof Text>) {
  const { c } = useTheme(), [fontSize, lineHeight, fontFamily] = SIZES[v];
  return <Text {...(v === 'h1' || v === 'h2' ? { role: 'heading' as const } : {})} {...p} style={[{ fontSize, lineHeight, fontFamily, color: color ?? c.text, textAlign: center ? 'center' : 'left' }, style]}>{children}</Text>;
}
export function Button({ title, onPress, kind = 'main', icon, disabled, busy, style }: { title: string; onPress(): void; kind?: 'main' | 'ghost' | 'danger'; icon?: IconName; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme(), main = kind === 'main', fg = main ? c.onMain : kind === 'danger' ? c.crit : c.text;
  return (
    <Pressable role="button" aria-label={title} aria-disabled={disabled || busy} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ minHeight: 50, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: main ? c.main : 'transparent', borderWidth: main ? 0 : 1, borderColor: kind === 'danger' ? c.crit : c.line, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }, style]}>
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
export function Field({ label, error, hint, style, ...p }: { label: string; error?: string; hint?: string } & TextInputProps) {
  const { c } = useTheme(); const [on, setOn] = useState(false), ref = useAnchor(!!error);
  return (
    <View ref={ref} collapsable={false} style={{ gap: 6 }}>
      <T v="label" color={c.mute}>{label}</T>
      <TextInput aria-label={label} placeholderTextColor={c.mute} {...p} onFocus={(e) => { setOn(true); p.onFocus?.(e); }} onBlur={(e) => { setOn(false); p.onBlur?.(e); }}
        style={[{ minHeight: 48, borderWidth: on ? 2 : 1, borderColor: error ? c.crit : on ? c.main : c.line, borderRadius: 10, backgroundColor: c.card, color: c.text, fontFamily: F.b4, fontSize: 16, paddingHorizontal: 12, paddingVertical: 10 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null, p.multiline ? { minHeight: 92, textAlignVertical: 'top' } : null, style]} />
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
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 10, borderWidth: on ? 2 : 1, borderColor: on ? c.main : c.line, backgroundColor: on ? c.soft : c.card, opacity: off ? 0.4 : 1 }}>
            <Text style={{ fontFamily: F.b6, fontSize: 15, color: on ? c.text : c.mute }}>{tx}</Text></Pressable>; })}
      </View>
    </View>);
}
export function Check({ on, onChange, children }: { on: boolean; onChange(v: boolean): void; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable role="checkbox" aria-checked={on} onPress={() => onChange(!on)} style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: on ? c.main : c.line, backgroundColor: c.card }}>
      <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: on ? c.main : c.mute, backgroundColor: on ? c.main : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={16} color="#fff" /> : null}</View>
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T v="small">{children}</T> : children}</View>
    </Pressable>);
}
export function Card({ title, children, style, onPress, label }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle>; onPress?(): void; label?: string }) {
  const { c } = useTheme(), st: ViewStyle = { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 16, gap: 8 };
  const inner = <>{title ? <T v="label" color={c.mute}>{title}</T> : null}{children}</>;
  return onPress ? <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [st, { opacity: pressed ? 0.8 : 1 }, style]}>{inner}</Pressable> : <View style={[st, style]}>{inner}</View>;
}
export const Row = ({ k, v, strong }: { k: string; v: ReactNode; strong?: boolean }) => { const { c } = useTheme(); return (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 4 }}><T v={strong ? 'strong' : 'body'} color={strong ? c.text : c.mute}>{k}</T>{typeof v === 'string' || typeof v === 'number' ? <T v="strong" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T> : v}</View>); };
export const Bullet = ({ icon = 'check', color, children }: { icon?: IconName; color?: string; children: ReactNode }) => { const { c } = useTheme(); return (
  <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 3 }}><Icon name={icon} size={16} color={color ?? c.ok} /></View><T style={{ flex: 1 }}>{children}</T></View>); };
type Tone = 'ok' | 'warn' | 'crit' | 'nv' | 'main';
export function Tag({ tone, children }: { tone: Tone; children: string }) {
  const { c } = useTheme(), m = { ok: [c.ok, c.okBg], warn: [c.warn, c.warnBg], crit: [c.crit, c.critBg], nv: [c.mute, c.nvBg], main: [c.main, c.soft] }[tone];
  return <View style={{ alignSelf: 'flex-start', backgroundColor: m[1], borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: m[0], fontFamily: F.b7, fontSize: 13 }}>{children}</Text></View>;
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
export const Empty = ({ icon, title, text }: { icon: IconName; title: string; text: string }) => { const { c } = useTheme(); return <View style={{ alignItems: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 12 }}><Icon name={icon} size={34} color={c.main} /><T v="h2" center>{title}</T><T center color={c.mute}>{text}</T></View>; };
export const Notice = ({ tone, title, children }: { tone: 'ok' | 'warn' | 'crit' | 'main'; title?: string; children: ReactNode }) => { const { c } = useTheme(), m = { ok: [c.ok, c.okBg], warn: [c.warn, c.warnBg], crit: [c.crit, c.critBg], main: [c.main, c.soft] }[tone]; return <View role={tone === 'crit' ? 'alert' : undefined} style={{ backgroundColor: m[1], borderRadius: 12, padding: 14, gap: 4 }}>{title ? <T v="strong" color={m[0]}>{title}</T> : null}{typeof children === 'string' ? <T>{children}</T> : children}</View>; };
export const Failure = ({ error, retry }: { error: unknown; retry(): void }) => <Notice tone="crit" title="Não foi possível carregar"><T>{(error as Error)?.message ?? 'Tente de novo.'}</T><Button kind="ghost" title="Tentar de novo" onPress={retry} /></Notice>;

export function Screen({ children, title, eyebrow, back, right, footer, wide, hero, nav, errorTick }: { children: ReactNode; title?: string; eyebrow?: string; back?: string | true | (() => void); right?: ReactNode; footer?: ReactNode; wide?: boolean; /** Menu fixo das telas principais. */ nav?: ReactNode; /** Cada aumento leva até o primeiro erro da tela. */ errorTick?: number; /** Abertura colorida no lugar do cabeçalho. */ hero?: ReactNode }) {
  const { c } = useTheme(), r = useRouter(), max = wide ? 1000 : 560, box: ViewStyle = { width: '100%', maxWidth: max, alignSelf: 'center' };
  const anchors = useRef(new Set<RefObject<Box | null>>()).current, scroll = useRef<ComponentRef<typeof ScrollView>>(null), inner = useRef<Box>(null);
  useEffect(() => {
    if (!errorTick) return;
    const at = (v: Box | null) => new Promise<number>((ok) => (v ? v.measureInWindow((_x, y) => ok(y)) : ok(Infinity)));
    const t = setTimeout(async () => { const top = await at(inner.current), ys = await Promise.all([...anchors].map((a) => at(a.current))), y = Math.min(...ys) - top; if (Number.isFinite(y)) scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }); }, 60);
    return () => clearTimeout(t);
  }, [errorTick, anchors]);
  useEffect(() => { if (Platform.OS === 'web') document.title = title ? `${title} · AutoCheck` : 'AutoCheck'; }, [title]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>{hero ? <SafeAreaView edges={['top']} style={{ backgroundColor: c.main }} /> : null}<SafeAreaView edges={hero ? ['left', 'right', 'bottom'] : undefined} style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {hero ? null : <View style={[box, { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66, paddingHorizontal: 18, paddingVertical: 10 }]}>
          {back ? <IconButton icon="chevron-left" label="Voltar" onPress={() => (typeof back === 'function' ? back() : typeof back === 'string' ? r.dismissTo(back as never) : r.canGoBack() ? r.back() : r.replace('/'))} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}><Mark /><Text style={{ fontFamily: F.d7, fontSize: 18, color: c.text }}>Auto<Text style={{ color: c.main }}>Check</Text></Text></View>
          {right}
        </View>}
        <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          {hero ? <View style={{ backgroundColor: c.main, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}><View style={[box, { padding: 22, paddingBottom: 28 }]}>{hero}</View></View> : null}
          <View ref={inner} collapsable={false} style={[box, { padding: 18, paddingTop: hero ? 22 : 6, paddingBottom: 32, gap: 14 }]}>
          {eyebrow || title ? <View style={{ gap: 4 }}>{eyebrow ? <T v="label" color={c.main}>{eyebrow}</T> : null}{title ? <T v="h1">{title}</T> : null}</View> : null}
          <Anchors.Provider value={anchors}>{children}</Anchors.Provider>
          </View>
        </ScrollView>
        {footer ? <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg }}><View style={[box, { paddingHorizontal: 18, paddingVertical: 12, gap: 8 }]}>{footer}</View></View> : null}
        {nav ? <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card }}><View style={box}>{nav}</View></View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView></View>);
}
export function IconButton({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress(): void; badge?: number }) {
  const { c } = useTheme();
  return <Pressable role="button" aria-label={badge ? `${label}, ${badge} novos` : label} onPress={onPress} hitSlop={4} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card }}><Icon name={icon} size={20} />
    {badge ? <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.crit, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Text style={{ color: c.card, fontSize: 12, fontFamily: F.b7 }}>{badge > 9 ? '9+' : badge}</Text></View> : null}</Pressable>;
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
  const close = (x: string | null) => { setA(null); res.current?.(x); };
  return (
    <U.Provider value={{ toast, ask }}>
      {children}
      {t ? <SafeAreaView pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 18, paddingTop: 8 }}><Pressable role="status" onPress={() => setT(null)} style={{ maxWidth: 520, width: '100%', flexDirection: 'row', gap: 10, backgroundColor: t.tone === 'ok' ? c.okBg : c.critBg, borderWidth: 1, borderColor: t.tone === 'ok' ? c.ok : c.crit, borderRadius: 12, padding: 14 }}><Icon name={t.tone === 'ok' ? 'check-circle' : 'alert-circle'} color={t.tone === 'ok' ? c.ok : c.crit} /><T v="strong" style={{ flex: 1 }}>{t.m}</T></Pressable></SafeAreaView> : null}
      <Modal visible={!!a} transparent animationType="fade" onRequestClose={() => close(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.shade, justifyContent: 'center', padding: 20 }}>
          {a ? <View role="dialog" aria-modal style={{ backgroundColor: c.card, borderRadius: 18, padding: 20, gap: 12, width: '100%', maxWidth: 440, alignSelf: 'center' }}>
            <T v="h2">{a.title}</T>{a.text ? <T color={c.mute}>{a.text}</T> : null}
            {a.input ? <Field label={a.input.label} placeholder={a.input.placeholder} value={v} onChangeText={setV} multiline maxLength={1000} hint={v.trim().length < a.input.min ? `Escreva pelo menos ${a.input.min} caracteres.` : undefined} autoFocus /> : null}
            <Button title={a.ok} kind={a.danger ? 'danger' : 'main'} disabled={!!a.input && v.trim().length < a.input.min} onPress={() => close(a.input ? v.trim() : 'ok')} /><Button title="Voltar" kind="ghost" onPress={() => close(null)} />
          </View> : null}
        </KeyboardAvoidingView>
      </Modal>
    </U.Provider>);
}
