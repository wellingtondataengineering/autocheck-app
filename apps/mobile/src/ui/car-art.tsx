import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path } from 'react-native-svg';
import { useTheme } from './theme';
const BODY = 'M28 86C22 86 19 78 20 70 20 63 21 59 25 57L32 55C46 51 56 44 68 38 80 33 96 32 110 32 128 32 141 38 153 47L161 53C184 54 205 58 214 66 220 71 221 77 220 82 219 85 216 86 212 86H194A17 17 0 1 0 161 86H75A17 17 0 1 0 42 86z';
const SKIRT = 'M20 73C80 68 160 69 220 76 221 83 217 86 212 86H194A17 17 0 0 0 161 86H75A17 17 0 0 0 42 86H28C22 86 20 80 20 73z';
const BLUE = { lens: '#2650c4', glass: '#14265c', dark: '#0b1531', shade: '#cfdaf4', line: '#9db0dc', rim: '#e4eaf8' }, BLACK: typeof BLUE = { lens: '#1c1c1c', glass: '#33373d', dark: '#3a3a3a', shade: '#c4c4c4', line: '#8f8f8f', rim: '#efefef' };
const Wheel = ({ x, d, k }: { x: number; d: string; k: typeof BLUE }) => <G><Circle cx={x} cy={82} r={14.5} fill={k.dark} /><Circle cx={x} cy={82} r={9.9} fill={k.rim} /><Path d={d} stroke={k.dark} strokeWidth={2.8} /><Circle cx={x} cy={82} r={2.5} fill={k.rim} /></G>;
const Car = ({ k }: { k: typeof BLUE }) => <G>
  <Path d={BODY} fill="#fff" /><Path d={SKIRT} fill={k.shade} /><Path d="M58 53C68 45 79 38 96 37H110C126 37 136 43 148 53z" fill={k.glass} />
  <Path d="M116 37.5L126 41 116 53H104zM84 39.5L90 38 78 53H70z" fill="#fff" opacity={0.22} /><Path d="M103 36H107L109 54H104z" fill="#fff" />
  <Path d="M105 54C104 64 105 74 107 82M152 53C156 60 156 68 153 74M62 54C64 62 72 66 77 74M24 63C80 58 150 58 208 65" fill="none" stroke={k.line} strokeWidth={1.2} />
  <Path d="M86 62h10v2.4H86zM128 62h10v2.4h-10z" fill={k.line} /><Path d="M143 48c5-3 10-2 11 2v4h-9z" fill={k.shade} />
  <Path d="M196 60C206 61 214 65 217 71L205 70C201 67 198 64 196 60z" fill="#ffd66b" /><Path d="M22 60L34 58 33 64 20 67z" fill="#ff5a4f" /><Path d="M78 86H158L155 82H81z" fill={k.dark} />
  <Wheel x={58.5} k={k} d="M58.5 82L63.6 75.0M58.5 82L66.8 84.7M58.5 82L58.5 90.7M58.5 82L50.2 84.7M58.5 82L53.4 75.0" /><Wheel x={177.5} k={k} d="M177.5 82L182.6 75.0M177.5 82L185.8 84.7M177.5 82L177.5 90.7M177.5 82L169.2 84.7M177.5 82L172.4 75.0" /></G>;
/** Carro com a lupa ampliando a frente: o desenho da capa e do início. */
export function CarArt({ width = 200 }: { width?: number }) {
  const { dark } = useTheme(), k = dark ? BLACK : BLUE, id = `l${useId().replace(/\W/g, '')}`;
  return <Svg width={width} height={width * 0.405} viewBox="16 20 222 90" aria-hidden>
    <Defs><ClipPath id={id}><Circle cx={194} cy={56} r={32} /></ClipPath></Defs>
    <Ellipse cx={120} cy={98} rx={102} ry={4} fill="#000" opacity={0.22} /><Car k={k} />
    <Path d="M213.7 81.2L219.2 88.3" stroke="#fff" strokeWidth={6} /><Path d="M219.9 89.1L229.7 101.7" stroke="#ffc94d" strokeWidth={10} strokeLinecap="round" />
    <Circle cx={194} cy={56} r={32} fill={k.lens} /><G clipPath={`url(#${id})`}><G transform="translate(194 56) scale(1.75) translate(-199 -66)"><Car k={k} /></G></G>
    <Path d="M169.9 49.5A25 25 0 0 1 185.5 32.5" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.55} /><Circle cx={194} cy={56} r={32} fill="none" stroke="#ffc94d" strokeWidth={5} /></Svg>;
}
