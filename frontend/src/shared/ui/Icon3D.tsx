import { useId } from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

export type Icon3DName =
  | 'plant'
  | 'truck'
  | 'wallet'
  | 'shield'
  | 'box'
  | 'location'
  | 'receipt'
  | 'store'
  | 'alarm'
  | 'camera'
  | 'heart'
  | 'heartMuted'
  | 'bell'
  | 'search'
  | 'book'
  | 'person'
  | 'back'
  | 'refresh'
  | 'check'
  | 'close'
  | 'flash'
  | 'qr'
  | 'bank'
  | 'tag'
  | 'phone'
  | 'home'
  | 'send'
  | 'gallery'
  | 'alert'
  | 'arrowRight'
  | 'cart'
  | 'cartPlus'
  | 'chat'
  | 'star'
  | 'filter'
  | 'chevronDown'
  | 'dots'
  | 'ticket'
  | 'grid';

export function Icon3D({ name, size = 32 }: { name: Icon3DName; size?: number }) {
  const rawId = useId().replace(/:/g, '');
  const g = (suffix: string) => `${rawId}_${suffix}`;

  switch (name) {
    case 'plant':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('pot')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#DF8352" />
              <Stop offset="0.55" stopColor="#B85D32" />
              <Stop offset="1" stopColor="#7C3819" />
            </LinearGradient>
            <LinearGradient id={g('rim')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ECA074" />
              <Stop offset="1" stopColor="#B4572D" />
            </LinearGradient>
            <LinearGradient id={g('leafL')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#84BA7A" />
              <Stop offset="1" stopColor="#3B613E" />
            </LinearGradient>
            <LinearGradient id={g('leafR')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#6EA566" />
              <Stop offset="1" stopColor="#2C4A2F" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="57" rx="16" ry="3.5" fill="#1C2A22" opacity={0.14} />
          <Path d="M32 34 C20 30, 11 20, 15 11 C24 12, 31 20, 32 34 Z" fill={`url(#${g('leafL')})`} />
          <Path d="M32 34 C44 29, 53 19, 49 10 C40 12, 33 20, 32 34 Z" fill={`url(#${g('leafR')})`} />
          <Path d="M32 35 C25 22, 26 9, 32 5 C38 9, 39 22, 32 35 Z" fill={`url(#${g('leafL')})`} />
          <Ellipse cx="29" cy="14" rx="2.5" ry="5" fill="#FFFFFF" opacity={0.22} />
          <Path d="M20 35 L44 35 L40 54 C39.6 55.8 36.2 57 32 57 C27.8 57 24.4 55.8 24 54 Z" fill={`url(#${g('pot')})`} />
          <Rect x="17" y="31" width="30" height="6" rx="3" fill={`url(#${g('rim')})`} />
          <Ellipse cx="27" cy="44" rx="2.2" ry="7" fill="#FFFFFF" opacity={0.18} />
        </Svg>
      );

    case 'box':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('top')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F5D39E" />
              <Stop offset="1" stopColor="#DBA867" />
            </LinearGradient>
            <LinearGradient id={g('left')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#D69E5B" />
              <Stop offset="1" stopColor="#A67137" />
            </LinearGradient>
            <LinearGradient id={g('right')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#B87E41" />
              <Stop offset="1" stopColor="#855525" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="57" rx="19" ry="4" fill="#1C2A22" opacity={0.15} />
          <Path d="M32 10 L54 21 L32 32 L10 21 Z" fill={`url(#${g('top')})`} />
          <Path d="M10 21 L32 32 L32 55 L10 44 Z" fill={`url(#${g('left')})`} />
          <Path d="M54 21 L32 32 L32 55 L54 44 Z" fill={`url(#${g('right')})`} />
          <Path d="M21 15.5 L43 26.5 L38 29 L16 18 Z" fill="#FBF7EC" opacity={0.75} />
          <Path d="M16 18 L21 15.5 L21 28 L16 25.5 Z" fill="#E8DFCA" opacity={0.85} />
        </Svg>
      );

    case 'truck':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('cargo')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#7BB274" />
              <Stop offset="1" stopColor="#3B6240" />
            </LinearGradient>
            <LinearGradient id={g('cab')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#E68B59" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
            <RadialGradient id={g('wheel')} cx="0.4" cy="0.4" r="0.6">
              <Stop offset="0" stopColor="#4F5D54" />
              <Stop offset="1" stopColor="#1C2A22" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="32" cy="54" rx="23" ry="3.5" fill="#1C2A22" opacity={0.14} />
          <Rect x="7" y="18" width="32" height="26" rx="4" fill={`url(#${g('cargo')})`} />
          <Path d="M39 24 L51 24 C53.5 24 56 27 57 32 L57 44 L39 44 Z" fill={`url(#${g('cab')})`} />
          <Path d="M42 27 L50 27 C52 27 53.5 29 54 33 L42 33 Z" fill="#E7F3EE" opacity={0.9} />
          <Rect x="10" y="21" width="24" height="4" rx="2" fill="#FFFFFF" opacity={0.22} />
          <Circle cx="18" cy="46" r="6.5" fill={`url(#${g('wheel')})`} />
          <Circle cx="18" cy="46" r="2.5" fill="#FBF7EC" />
          <Circle cx="47" cy="46" r="6.5" fill={`url(#${g('wheel')})`} />
          <Circle cx="47" cy="46" r="2.5" fill="#FBF7EC" />
        </Svg>
      );

    case 'wallet':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('body')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#DF7E4C" />
              <Stop offset="1" stopColor="#9A4520" />
            </LinearGradient>
            <LinearGradient id={g('flap')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F09A6A" />
              <Stop offset="1" stopColor="#BC5A2F" />
            </LinearGradient>
            <LinearGradient id={g('coin')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FCE07E" />
              <Stop offset="1" stopColor="#D19426" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="21" ry="3.5" fill="#1C2A22" opacity={0.14} />
          <Circle cx="42" cy="18" r="9" fill={`url(#${g('coin')})`} />
          <Circle cx="42" cy="18" r="6" fill="none" stroke="#FFF6CC" strokeWidth="1.5" opacity={0.7} />
          <Rect x="9" y="18" width="44" height="33" rx="7" fill={`url(#${g('body')})`} />
          <Path d="M12 18 L48 18 C51 18 53 20 53 23 L53 27 L9 27 L9 22 C9 19.5 10.5 18 12 18 Z" fill={`url(#${g('flap')})`} />
          <Rect x="36" y="30" width="19" height="11" rx="5.5" fill={`url(#${g('flap')})`} />
          <Circle cx="42" cy="35.5" r="2.8" fill={`url(#${g('coin')})`} />
          <Ellipse cx="21" cy="22" rx="8" ry="1.8" fill="#FFFFFF" opacity={0.25} />
        </Svg>
      );

    case 'shield':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('sh')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#7BB472" />
              <Stop offset="0.6" stopColor="#4A6B4C" />
              <Stop offset="1" stopColor="#263D29" />
            </LinearGradient>
            <LinearGradient id={g('rim')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#B8E0B1" />
              <Stop offset="1" stopColor="#4A6B4C" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="58" rx="14" ry="3" fill="#1C2A22" opacity={0.14} />
          <Path
            d="M32 6 L52 14 V30 C52 44 42 52 32 57 C22 52 12 44 12 30 V14 Z"
            fill={`url(#${g('rim')})`}
          />
          <Path
            d="M32 9.5 L48.5 16.2 V30 C48.5 41.8 40.2 48.8 32 53.2 C23.8 48.8 15.5 41.8 15.5 30 V16.2 Z"
            fill={`url(#${g('sh')})`}
          />
          <Path
            d="M23 31 L29.5 37.5 L42 24"
            fill="none"
            stroke="#FBF7EC"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Ellipse cx="24" cy="18" rx="5" ry="2.2" fill="#FFFFFF" opacity={0.22} />
        </Svg>
      );

    case 'location':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('pin')} cx="0.35" cy="0.3" r="0.7">
              <Stop offset="0" stopColor="#F29463" />
              <Stop offset="0.65" stopColor="#C1592E" />
              <Stop offset="1" stopColor="#7C2E12" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="13" ry="3.5" fill="#1C2A22" opacity={0.16} />
          <Path
            d="M32 8 C20.4 8 11 17.4 11 29 C11 43.2 28.8 54.4 31.1 55.8 C31.7 56.1 32.3 56.1 32.9 55.8 C35.2 54.4 53 43.2 53 29 C53 17.4 43.6 8 32 8 Z"
            fill={`url(#${g('pin')})`}
          />
          <Circle cx="32" cy="28" r="8.5" fill="#FBF7EC" />
          <Circle cx="32" cy="28" r="5" fill="#C1592E" opacity={0.25} />
          <Ellipse cx="23" cy="17" rx="4" ry="2.2" fill="#FFFFFF" opacity={0.32} />
        </Svg>
      );

    case 'receipt':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('paper')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFDF7" />
              <Stop offset="1" stopColor="#E6DCC6" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="57" rx="17" ry="3" fill="#1C2A22" opacity={0.13} />
          <Path
            d="M15 10 H49 V53 L43 49 L37.5 53 L32 49 L26.5 53 L21 49 L15 53 Z"
            fill={`url(#${g('paper')})`}
            stroke="#D1C5AC"
            strokeWidth="1.5"
          />
          <Rect x="22" y="18" width="20" height="4" rx="2" fill="#4A6B4C" />
          <Rect x="22" y="27" width="15" height="3" rx="1.5" fill="#7C8A78" opacity={0.7} />
          <Rect x="22" y="34" width="20" height="3" rx="1.5" fill="#7C8A78" opacity={0.7} />
          <Rect x="22" y="41" width="12" height="3.5" rx="1.75" fill="#A8532C" />
        </Svg>
      );

    case 'store':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('wall')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FBF7EC" />
              <Stop offset="1" stopColor="#DFD4BE" />
            </LinearGradient>
            <LinearGradient id={g('awning')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#E68A57" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="21" ry="3.5" fill="#1C2A22" opacity={0.14} />
          <Rect x="13" y="24" width="38" height="29" rx="3" fill={`url(#${g('wall')})`} stroke="#CFC2A9" strokeWidth="1.5" />
          <Path d="M9 14 H55 L58 26 C55 29 50 29 47 26 C44 29 39 29 36 26 C33 29 28 29 25 26 C22 29 17 29 14 26 C11 29 8 28 6 26 Z" fill={`url(#${g('awning')})`} />
          <Rect x="20" y="34" width="11" height="19" rx="2" fill="#4A6B4C" />
          <Rect x="35" y="34" width="11" height="11" rx="2" fill="#82AE85" opacity={0.6} />
        </Svg>
      );

    case 'alarm':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('clock')} cx="0.35" cy="0.3" r="0.7">
              <Stop offset="0" stopColor="#F49A67" />
              <Stop offset="1" stopColor="#A8532C" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="15" ry="3" fill="#1C2A22" opacity={0.14} />
          <Circle cx="16" cy="17" r="6" fill="#D98B5F" />
          <Circle cx="48" cy="17" r="6" fill="#D98B5F" />
          <Circle cx="32" cy="34" r="20" fill={`url(#${g('clock')})`} />
          <Circle cx="32" cy="34" r="15" fill="#FBF7EC" />
          <Path d="M32 23 V34 L40 39" fill="none" stroke="#1C2A22" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx="32" cy="34" r="2.5" fill="#A8532C" />
        </Svg>
      );

    case 'camera':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('cam')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#5C7463" />
              <Stop offset="1" stopColor="#1C2A22" />
            </LinearGradient>
            <RadialGradient id={g('lens')} cx="0.35" cy="0.35" r="0.65">
              <Stop offset="0" stopColor="#A7D4B6" />
              <Stop offset="0.6" stopColor="#4A6B4C" />
              <Stop offset="1" stopColor="#1D3024" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="32" cy="54" rx="20" ry="3.5" fill="#1C2A22" opacity={0.14} />
          <Path d="M22 14 H42 L45 20 H19 Z" fill="#46594C" />
          <Rect x="9" y="20" width="46" height="31" rx="7" fill={`url(#${g('cam')})`} />
          <Circle cx="32" cy="35.5" r="11" fill="#FBF7EC" />
          <Circle cx="32" cy="35.5" r="8.5" fill={`url(#${g('lens')})`} />
          <Circle cx="29" cy="32.5" r="2.2" fill="#FFFFFF" opacity={0.6} />
          <Circle cx="47" cy="26" r="2.2" fill="#E8B84B" />
        </Svg>
      );

    case 'heart':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('h')} cx="0.35" cy="0.3" r="0.7">
              <Stop offset="0" stopColor="#F58C64" />
              <Stop offset="0.65" stopColor="#C4532D" />
              <Stop offset="1" stopColor="#7C2A12" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="32" cy="55" rx="14" ry="3" fill="#1C2A22" opacity={0.14} />
          <Path
            d="M32 53 C32 53 10 39 10 23 C10 15.5 16 10 23 10 C27.5 10 30.8 12.4 32 15.4 C33.2 12.4 36.5 10 41 10 C48 10 54 15.5 54 23 C54 39 32 53 32 53 Z"
            fill={`url(#${g('h')})`}
          />
          <Ellipse cx="21" cy="20" rx="4.5" ry="2.5" fill="#FFFFFF" opacity={0.32} />
        </Svg>
      );

    case 'heartMuted':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('hm')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#EFE6D5" />
              <Stop offset="1" stopColor="#C9BEA8" />
            </LinearGradient>
          </Defs>
          <Path
            d="M32 53 C32 53 10 39 10 23 C10 15.5 16 10 23 10 C27.5 10 30.8 12.4 32 15.4 C33.2 12.4 36.5 10 41 10 C48 10 54 15.5 54 23 C54 39 32 53 32 53 Z"
            fill={`url(#${g('hm')})`}
            stroke="#9BA696"
            strokeWidth="2"
          />
        </Svg>
      );

    case 'bell':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('b')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F6CF6D" />
              <Stop offset="1" stopColor="#C88227" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="14" ry="3" fill="#1C2A22" opacity={0.14} />
          <Circle cx="32" cy="51" r="5" fill="#9A5B14" />
          <Path
            d="M32 10 C22 10 16 17 16 28 V40 L11 46 H53 L48 40 V28 C48 17 42 10 32 10 Z"
            fill={`url(#${g('b')})`}
          />
          <Ellipse cx="26" cy="23" rx="3" ry="6" fill="#FFFFFF" opacity={0.28} />
        </Svg>
      );

    case 'search':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('glass')} cx="0.35" cy="0.35" r="0.65">
              <Stop offset="0" stopColor="#F5FAF7" />
              <Stop offset="1" stopColor="#B8D5C0" />
            </RadialGradient>
            <LinearGradient id={g('ring')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#658868" />
              <Stop offset="1" stopColor="#263B2B" />
            </LinearGradient>
          </Defs>
          <Path d="M39 39 L54 54" stroke="#A8532C" strokeWidth="7" strokeLinecap="round" />
          <Circle cx="27" cy="27" r="17" fill={`url(#${g('ring')})`} />
          <Circle cx="27" cy="27" r="12" fill={`url(#${g('glass')})`} />
          <Ellipse cx="23" cy="22" rx="4" ry="2.2" fill="#FFFFFF" opacity={0.65} />
        </Svg>
      );

    case 'book':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('cov')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#72A46D" />
              <Stop offset="1" stopColor="#385B3C" />
            </LinearGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="18" ry="3" fill="#1C2A22" opacity={0.14} />
          <Rect x="14" y="10" width="36" height="44" rx="5" fill={`url(#${g('cov')})`} />
          <Rect x="14" y="10" width="8" height="44" rx="2" fill="#28422C" />
          <Rect x="26" y="19" width="18" height="5" rx="2.5" fill="#FBF7EC" />
          <Rect x="26" y="29" width="14" height="3" rx="1.5" fill="#E3D7BF" />
        </Svg>
      );

    case 'person':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('head')} cx="0.35" cy="0.3" r="0.7">
              <Stop offset="0" stopColor="#85B67E" />
              <Stop offset="1" stopColor="#3B613E" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="32" cy="56" rx="18" ry="3" fill="#1C2A22" opacity={0.14} />
          <Circle cx="32" cy="21" r="11" fill={`url(#${g('head')})`} />
          <Path d="M13 52 C13 40 21 34 32 34 C43 34 51 40 51 52 Z" fill={`url(#${g('head')})`} />
          <Ellipse cx="28" cy="17" rx="3" ry="1.8" fill="#FFFFFF" opacity={0.3} />
        </Svg>
      );

    case 'back':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('bg')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FBF7EC" />
              <Stop offset="1" stopColor="#DFD4BE" />
            </LinearGradient>
          </Defs>
          <Circle cx="32" cy="32" r="24" fill={`url(#${g('bg')})`} stroke="#CFC2A9" strokeWidth="2" />
          <Path
            d="M36 20 L23 32 L36 44"
            fill="none"
            stroke="#1C2A22"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'refresh':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('rf')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#72A46D" />
              <Stop offset="1" stopColor="#355839" />
            </LinearGradient>
          </Defs>
          <Circle cx="32" cy="32" r="24" fill={`url(#${g('rf')})`} />
          <Path
            d="M44 26 A14 14 0 1 0 45 36"
            fill="none"
            stroke="#FBF7EC"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <Path d="M46 17 V28 H35" fill="none" stroke="#FBF7EC" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );

    case 'check':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('ck')} cx="0.35" cy="0.3" r="0.7">
              <Stop offset="0" stopColor="#7BB472" />
              <Stop offset="1" stopColor="#385B3C" />
            </RadialGradient>
          </Defs>
          <Circle cx="32" cy="32" r="24" fill={`url(#${g('ck')})`} />
          <Path
            d="M21 33 L29 41 L44 24"
            fill="none"
            stroke="#FBF7EC"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'close':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={g('cl')} cx="0.35" cy="0.3" r="0.7">
              <Stop offset="0" stopColor="#DF8352" />
              <Stop offset="1" stopColor="#8E3B19" />
            </RadialGradient>
          </Defs>
          <Circle cx="32" cy="32" r="24" fill={`url(#${g('cl')})`} />
          <Path
            d="M22 22 L42 42 M42 22 L22 42"
            fill="none"
            stroke="#FBF7EC"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'flash':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('fl')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FCE07E" />
              <Stop offset="1" stopColor="#D18326" />
            </LinearGradient>
          </Defs>
          <Path d="M36 6 L14 35 H31 L27 58 L50 28 H33 Z" fill={`url(#${g('fl')})`} />
        </Svg>
      );

    case 'qr':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Rect x="10" y="10" width="44" height="44" rx="8" fill="#FBF7EC" stroke="#CFC2A9" strokeWidth="2" />
          <Rect x="16" y="16" width="12" height="12" rx="2" fill="#1C2A22" />
          <Rect x="36" y="16" width="12" height="12" rx="2" fill="#1C2A22" />
          <Rect x="16" y="36" width="12" height="12" rx="2" fill="#1C2A22" />
          <Rect x="36" y="36" width="6" height="6" rx="1" fill="#A8532C" />
          <Rect x="44" y="42" width="5" height="6" rx="1" fill="#4A6B4C" />
        </Svg>
      );

    case 'bank':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('bk')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#72A46D" />
              <Stop offset="1" stopColor="#355839" />
            </LinearGradient>
          </Defs>
          <Path d="M32 9 L54 21 H10 Z" fill={`url(#${g('bk')})`} />
          <Rect x="15" y="24" width="6" height="22" rx="2" fill="#4A6B4C" />
          <Rect x="29" y="24" width="6" height="22" rx="2" fill="#4A6B4C" />
          <Rect x="43" y="24" width="6" height="22" rx="2" fill="#4A6B4C" />
          <Rect x="10" y="48" width="44" height="6" rx="3" fill="#1C2A22" />
        </Svg>
      );

    case 'tag':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('tg')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F09A6A" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
          </Defs>
          <Path d="M12 12 H32 L54 34 L34 54 L12 32 Z" fill={`url(#${g('tg')})`} />
          <Circle cx="23" cy="23" r="4" fill="#FBF7EC" />
        </Svg>
      );

    case 'phone':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('ph')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#72A46D" />
              <Stop offset="1" stopColor="#2E4C32" />
            </LinearGradient>
          </Defs>
          <Rect x="18" y="8" width="28" height="48" rx="6" fill={`url(#${g('ph')})`} />
          <Rect x="22" y="14" width="20" height="32" rx="2" fill="#FBF7EC" />
          <Circle cx="32" cy="50.5" r="2.2" fill="#FBF7EC" />
        </Svg>
      );

    case 'home':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('roof')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#E68A57" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
          </Defs>
          <Path d="M8 30 L32 10 L56 30 H49 V52 H15 V30 Z" fill="#FBF7EC" stroke="#CFC2A9" strokeWidth="2" />
          <Path d="M8 30 L32 10 L56 30 L51 35 L32 19 L13 35 Z" fill={`url(#${g('roof')})`} />
          <Rect x="26" y="34" width="12" height="18" rx="2" fill="#4A6B4C" />
        </Svg>
      );

    case 'send':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('sd')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#84BA7A" />
              <Stop offset="1" stopColor="#3B613E" />
            </LinearGradient>
          </Defs>
          <Path d="M8 30 L56 12 L40 54 L30 37 Z" fill={`url(#${g('sd')})`} />
          <Path d="M56 12 L30 37 L20 34 Z" fill="#2A462D" opacity={0.4} />
        </Svg>
      );

    case 'gallery':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('gl')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#72A46D" />
              <Stop offset="1" stopColor="#385B3C" />
            </LinearGradient>
          </Defs>
          <Rect x="9" y="13" width="46" height="38" rx="6" fill={`url(#${g('gl')})`} />
          <Circle cx="23" cy="25" r="4.5" fill="#FCE07E" />
          <Path d="M14 45 L27 31 L36 40 L43 33 L51 45 Z" fill="#FBF7EC" opacity={0.9} />
        </Svg>
      );

    case 'alert':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('al')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F09A6A" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
          </Defs>
          <Path d="M32 9 L56 51 H8 Z" fill={`url(#${g('al')})`} />
          <Rect x="29.5" y="23" width="5" height="14" rx="2.5" fill="#FBF7EC" />
          <Circle cx="32" cy="43" r="3" fill="#FBF7EC" />
        </Svg>
      );

    case 'arrowRight':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Circle cx="32" cy="32" r="24" fill="#EFE6D5" stroke="#CFC2A9" strokeWidth="2" />
          <Path
            d="M27 20 L39 32 L27 44"
            fill="none"
            stroke="#1C2A22"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'cart':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('cart')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#5D875E" />
              <Stop offset="1" stopColor="#2F4D32" />
            </LinearGradient>
          </Defs>
          <Path
            d="M10 14 H18 L24 41 H49 L54 21 H20"
            fill="none"
            stroke="#1C2A22"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path d="M21 23 H51 L47 39 H25 Z" fill={`url(#${g('cart')})`} opacity={0.9} />
          <Circle cx="26" cy="50" r="4.2" fill="#A8532C" />
          <Circle cx="46" cy="50" r="4.2" fill="#A8532C" />
        </Svg>
      );

    case 'cartPlus':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Path
            d="M10 15 H18 L24 41 H47 L52 24"
            fill="none"
            stroke="#1C2A22"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle cx="46" cy="17" r="10" fill="#4A6B4C" />
          <Path d="M46 12 V22 M41 17 H51" stroke="#FBF7EC" strokeWidth="3" strokeLinecap="round" />
          <Circle cx="26" cy="50" r="4" fill="#A8532C" />
          <Circle cx="45" cy="50" r="4" fill="#A8532C" />
        </Svg>
      );

    case 'chat':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('ch')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#6D9B6E" />
              <Stop offset="1" stopColor="#3B5B3E" />
            </LinearGradient>
          </Defs>
          <Path
            d="M12 14 H52 C55 14 57 16 57 19 V41 C57 44 55 46 52 46 H26 L14 54 V46 H12 C9 46 7 44 7 41 V19 C7 16 9 14 12 14 Z"
            fill={`url(#${g('ch')})`}
          />
          <Circle cx="23" cy="30" r="3" fill="#FBF7EC" />
          <Circle cx="32" cy="30" r="3" fill="#FBF7EC" />
          <Circle cx="41" cy="30" r="3" fill="#FBF7EC" />
        </Svg>
      );

    case 'star':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('st')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#E5A24E" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
          </Defs>
          <Path
            d="M32 8 L39.2 22.8 L55.5 25.1 L43.7 36.5 L46.5 52.8 L32 45.1 L17.5 52.8 L20.3 36.5 L8.5 25.1 L24.8 22.8 Z"
            fill={`url(#${g('st')})`}
          />
        </Svg>
      );

    case 'filter':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Path d="M12 18 H52" stroke="#1C2A22" strokeWidth="4.2" strokeLinecap="round" />
          <Path d="M18 32 H46" stroke="#4A6B4C" strokeWidth="4.2" strokeLinecap="round" />
          <Path d="M26 46 H38" stroke="#A8532C" strokeWidth="4.2" strokeLinecap="round" />
          <Circle cx="23" cy="18" r="4.5" fill="#FBF7EC" stroke="#1C2A22" strokeWidth="3" />
          <Circle cx="40" cy="32" r="4.5" fill="#FBF7EC" stroke="#4A6B4C" strokeWidth="3" />
        </Svg>
      );

    case 'chevronDown':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Path
            d="M18 25 L32 39 L46 25"
            fill="none"
            stroke="#1C2A22"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'dots':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Circle cx="16" cy="32" r="4.5" fill="#1C2A22" />
          <Circle cx="32" cy="32" r="4.5" fill="#1C2A22" />
          <Circle cx="48" cy="32" r="4.5" fill="#1C2A22" />
        </Svg>
      );

    case 'ticket':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={g('tk')} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#DF8352" />
              <Stop offset="1" stopColor="#A8532C" />
            </LinearGradient>
          </Defs>
          <Path
            d="M10 18 H54 V27 C50.5 27 48 29.2 48 32 C48 34.8 50.5 37 54 37 V46 H10 V37 C13.5 37 16 34.8 16 32 C16 29.2 13.5 27 10 27 Z"
            fill={`url(#${g('tk')})`}
          />
          <Path d="M26 22 V42" stroke="#FBF7EC" strokeWidth="2.5" strokeDasharray="4 4" />
          <Circle cx="39" cy="27" r="2.8" fill="#FBF7EC" />
          <Circle cx="45" cy="37" r="2.8" fill="#FBF7EC" />
          <Path d="M37 38 L47 26" stroke="#FBF7EC" strokeWidth="2.8" strokeLinecap="round" />
        </Svg>
      );

    case 'grid':
      return (
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Rect x="11" y="11" width="18" height="18" rx="5" fill="#4A6B4C" />
          <Rect x="35" y="11" width="18" height="18" rx="5" fill="#1C2A22" />
          <Rect x="11" y="35" width="18" height="18" rx="5" fill="#A8532C" />
          <Rect x="35" y="35" width="18" height="18" rx="5" fill="#51624F" />
        </Svg>
      );
  }
}
