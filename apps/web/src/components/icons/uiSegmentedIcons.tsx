import { createAdaptiveSegmentedIcon } from './iconBase';

// Semantic plane fills resolve to distinct Light Mode (Burgundy/Crimson/Wine)
// and Dark Mode (Ivory/Muted Ivory/Lifted Crimson) palettes via --sx-ui-a/b/c,
// and automatically switch to currentColor inside buttons, tabs, sliders & status badges.

// ─── Navigation & Directional Arrows ──────────────────────────────────────────

export const ArrowDown = createAdaptiveSegmentedIcon(
  'ArrowDown',
  <>
    <rect x="116" y="56" width="24" height="92" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="128,198 66,136 86,116 128,158" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,198 190,136 170,116 128,158" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ArrowUp = createAdaptiveSegmentedIcon(
  'ArrowUp',
  <>
    <rect x="116" y="108" width="24" height="92" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="128,58 66,120 86,140 128,98" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,58 190,120 170,140 128,98" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ArrowLeft = createAdaptiveSegmentedIcon(
  'ArrowLeft',
  <>
    <rect x="108" y="116" width="92" height="24" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="58,128 120,66 140,86 98,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="58,128 120,190 140,170 98,128" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ArrowRight = createAdaptiveSegmentedIcon(
  'ArrowRight',
  <>
    <rect x="56" y="116" width="92" height="24" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="198,128 136,66 116,86 158,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="198,128 136,190 116,170 158,128" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ArrowUpRight = createAdaptiveSegmentedIcon(
  'ArrowUpRight',
  <>
    <polygon points="74,166 164,76 180,92 90,182" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="94,68 188,68 188,92 94,92" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="188,68 188,162 164,162 164,92" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ArrowDownRight = createAdaptiveSegmentedIcon(
  'ArrowDownRight',
  <>
    <polygon points="90,74 180,164 164,180 74,90" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="188,94 188,188 164,188 164,94" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="94,188 188,188 188,164 94,164" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ArrowUpDown = createAdaptiveSegmentedIcon(
  'ArrowUpDown',
  <>
    <rect x="86" y="92" width="18" height="104" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="95,58 58,95 74,111 95,90 116,111 132,95" fill="var(--sx-ui-a, currentColor)" />
    <rect x="152" y="60" width="18" height="104" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="161,198 124,161 140,145 161,166 182,145 198,161" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const CornerDownRight = createAdaptiveSegmentedIcon(
  'CornerDownRight',
  <>
    <polygon points="62,62 86,62 86,128 158,128 158,152 62,152" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="196,140 148,92 132,108 164,140" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="196,140 148,188 132,172 164,140" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ChevronDown = createAdaptiveSegmentedIcon(
  'ChevronDown',
  <>
    <polygon points="64,106 86,84 128,126 128,170" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="192,106 170,84 128,126 128,170" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ChevronLeft = createAdaptiveSegmentedIcon(
  'ChevronLeft',
  <>
    <polygon points="150,64 172,86 130,128 86,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="150,192 172,170 130,128 86,128" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ChevronRight = createAdaptiveSegmentedIcon(
  'ChevronRight',
  <>
    <polygon points="106,64 84,86 126,128 170,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="106,192 84,170 126,128 170,128" fill="var(--sx-ui-b, currentColor)" />
  </>
);

// ─── Status, Severity & Feedback ──────────────────────────────────────────────

export const AlertCircle = createAdaptiveSegmentedIcon(
  'AlertCircle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M118 86 H138 L134 136 H122 Z M128 148 L140 160 L128 172 L116 160 Z"
    />
    <polygon points="128,60 160,60 196,96 196,160 160,196 128,196 128,172 140,160 128,148 128,136 134,136 138,86 128,86" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const AlertOctagon = createAdaptiveSegmentedIcon(
  'AlertOctagon',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M102 88 L88 102 L114 128 L88 154 L102 168 L128 142 L154 168 L168 154 L142 128 L168 102 L154 88 L128 114 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Check = createAdaptiveSegmentedIcon(
  'Check',
  <>
    <polygon points="62,130 82,110 112,140 112,180" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="112,180 112,140 174,78 194,98" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const CheckCheck = createAdaptiveSegmentedIcon(
  'CheckCheck',
  <>
    <polygon points="54,132 70,116 96,142 144,94 160,110 96,174" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="108,166 124,150 132,158 186,104 202,120 132,190" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const CheckCircle = createAdaptiveSegmentedIcon(
  'CheckCircle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M88 128 L104 112 L118 126 L152 92 L168 108 L118 158 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const CheckSquare = createAdaptiveSegmentedIcon(
  'CheckSquare',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M76 60 H180 L196 76 V180 L180 196 H76 L60 180 V76 Z M88 128 L104 112 L118 126 L152 92 L168 108 L118 158 Z"
    />
    <polygon points="60,76 76,60 180,60 196,76 196,84 60,84" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Square = createAdaptiveSegmentedIcon(
  'Square',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M76 60 H180 L196 76 V180 L180 196 H76 L60 180 V76 Z M88 88 V168 H168 V88 Z"
    />
    <polygon points="168,88 196,76 196,180 180,196 76,196 88,168 168,168" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const X = createAdaptiveSegmentedIcon(
  'X',
  <>
    <polygon points="72,92 92,72 184,164 164,184" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="164,72 184,92 92,184 72,164" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const XCircle = createAdaptiveSegmentedIcon(
  'XCircle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M102 88 L88 102 L114 128 L88 154 L102 168 L128 142 L154 168 L168 154 L142 128 L168 102 L154 88 L128 114 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Info = createAdaptiveSegmentedIcon(
  'Info',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M128 82 L140 94 L128 106 L116 94 Z M118 118 H138 V170 H118 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const HelpCircle = createAdaptiveSegmentedIcon(
  'HelpCircle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M100 86 H156 V126 L136 138 V146 H120 V124 L138 116 V104 H118 V112 H100 Z M128 154 L140 166 L128 178 L116 166 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Ban = createAdaptiveSegmentedIcon(
  'Ban',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M104 86 L86 104 L152 170 L170 152 Z"
    />
    <polygon points="96,60 160,60 196,96 196,128 166,128 166,104 152,90 104,90" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Loader2 = createAdaptiveSegmentedIcon(
  'Loader2',
  <>
    <rect x="116" y="56" width="24" height="32" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="164,74 182,92 162,112 144,94" fill="var(--sx-ui-a, currentColor)" />
    <rect x="168" y="116" width="32" height="24" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="162,144 182,164 164,182 144,162" fill="var(--sx-ui-b, currentColor)" />
    <rect x="116" y="168" width="24" height="32" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="94,144 112,162 92,182 74,164" fill="var(--sx-ui-c, currentColor)" />
    <rect x="56" y="116" width="32" height="24" fill="var(--sx-ui-c, currentColor)" />
  </>
);

// ─── Security, Auth & IAM ─────────────────────────────────────────────────────

export const Shield = createAdaptiveSegmentedIcon(
  'Shield',
  <>
    <path d="M128 58 L70 84 V132 C70 162 94 186 128 198 V58 Z" fill="var(--sx-ui-a, currentColor)" />
    <path d="M128 58 L186 84 V132 C186 162 162 186 128 198 V58 Z" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="128,58 186,84 176,98 128,76 80,98 70,84" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const ShieldBan = createAdaptiveSegmentedIcon(
  'ShieldBan',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M128 58 L70 84 V132 C70 162 94 186 128 198 C162 186 186 162 186 132 V84 Z M96 98 L82 112 L144 174 L158 160 Z"
    />
    <polygon points="128,58 186,84 176,98 128,76 80,98 70,84" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Lock = createAdaptiveSegmentedIcon(
  'Lock',
  <>
    <path d="M92 112 V88 L112 68 H144 L164 88 V112 H144 V94 L138 88 H118 L112 94 V112 Z" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M74 112 H182 L196 126 V182 L182 196 H74 L60 182 V126 Z M128 134 L142 148 L134 156 V174 H122 V156 L114 148 Z"
    />
    <polygon points="128,112 182,112 196,126 196,182 182,196 128,196 128,174 134,174 134,156 142,148 128,134" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Unlock = createAdaptiveSegmentedIcon(
  'Unlock',
  <>
    <path d="M92 112 V86 L112 66 H146 L166 86 V96 H146 V92 L140 86 H118 L112 92 V112 Z" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M74 112 H182 L196 126 V182 L182 196 H74 L60 182 V126 Z M128 134 L142 148 L134 156 V174 H122 V156 L114 148 Z"
    />
  </>
);

export const Key = createAdaptiveSegmentedIcon(
  'Key',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 86 L136 126 L96 166 L56 126 Z M96 108 L114 126 L96 144 L78 126 Z"
    />
    <rect x="128" y="114" width="72" height="24" fill="var(--sx-ui-b, currentColor)" />
    <rect x="156" y="138" width="16" height="24" fill="var(--sx-ui-c, currentColor)" />
    <rect x="180" y="138" width="16" height="18" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Fingerprint = createAdaptiveSegmentedIcon(
  'Fingerprint',
  <>
    <path d="M128 60 L82 78 L66 118 V162 H86 V122 L98 92 L128 80 L158 92 L170 122 V162 H190 V118 L174 78 Z" fill="var(--sx-ui-c, currentColor)" />
    <path d="M128 94 L100 106 L94 128 V178 H114 V130 L118 118 L128 114 L138 118 L142 130 V178 H162 V128 L156 106 Z" fill="var(--sx-ui-b, currentColor)" />
    <rect x="120" y="130" width="16" height="58" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Eye = createAdaptiveSegmentedIcon(
  'Eye',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M56 128 L94 78 H162 L200 128 L162 178 H94 Z M128 96 L160 128 L128 160 L96 128 Z"
    />
    <polygon points="128,110 146,128 128,146 110,128" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const EyeOff = createAdaptiveSegmentedIcon(
  'EyeOff',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-b, currentColor)"
      d="M56 128 L94 78 H162 L200 128 L162 178 H94 Z M128 100 L156 128 L128 156 L100 128 Z"
    />
    <polygon points="74,90 90,74 182,166 166,182" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const User = createAdaptiveSegmentedIcon(
  'User',
  <>
    <polygon points="128,60 128,120 98,90" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,60 158,90 128,120" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="68,196 68,158 92,134 128,134 128,196" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,134 164,134 188,158 188,196 128,196" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const UserCheck = createAdaptiveSegmentedIcon(
  'UserCheck',
  <>
    <polygon points="110,60 110,116 82,88" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="110,60 138,88 110,116" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="58,196 58,156 80,134 140,134 140,196" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="142,138 158,122 168,132 192,108 206,122 168,160" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const UserPlus = createAdaptiveSegmentedIcon(
  'UserPlus',
  <>
    <polygon points="110,60 110,116 82,88" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="110,60 138,88 110,116" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="58,196 58,156 80,134 140,134 140,196" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="164,104 180,104 180,126 202,126 202,142 180,142 180,164 164,164 164,142 142,142 142,126 164,126" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const LogOut = createAdaptiveSegmentedIcon(
  'LogOut',
  <>
    <polygon points="60,76 74,62 124,62 124,84 60,84" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="60,84 124,84 124,106 86,106 86,150 124,150 124,172 60,172" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,172 124,172 124,194 74,194 60,180" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="106,118 158,118 158,94 196,128 106,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="106,128 196,128 158,162 158,138 106,138" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Mail = createAdaptiveSegmentedIcon(
  'Mail',
  <>
    <polygon points="60,88 74,74 182,74 196,88 128,136" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="60,88 128,136 60,182" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="196,88 196,182 128,136" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="60,182 128,136 196,182 182,190 74,190" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Briefcase = createAdaptiveSegmentedIcon(
  'Briefcase',
  <>
    <path d="M98 94 V72 L110 60 H146 L158 72 V94 H140 V78 H116 V94 Z" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="60,108 74,94 182,94 196,108 196,134 60,134" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,134 196,134 196,182 182,196 74,196 60,182" fill="var(--sx-ui-b, currentColor)" />
    <rect x="116" y="122" width="24" height="24" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Building = createAdaptiveSegmentedIcon(
  'Building',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M66 196 V72 L80 58 H148 L162 72 V196 Z M90 84 H110 V102 H90 Z M118 84 H138 V102 H118 Z M90 118 H110 V136 H90 Z M118 118 H138 V136 H118 Z M102 156 H126 V196 H102 Z"
    />
    <polygon points="162,108 182,108 196,122 196,196 162,196" fill="var(--sx-ui-b, currentColor)" />
  </>
);

// ─── Layout, Views & Controls ─────────────────────────────────────────────────

export const LayoutGrid = createAdaptiveSegmentedIcon(
  'LayoutGrid',
  <>
    <polygon points="60,74 74,60 120,60 120,120 60,120" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="136,60 182,60 196,74 196,120 136,120" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="60,136 120,136 120,196 74,196 60,182" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="136,136 196,136 196,182 182,196 136,196" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const LayoutDashboard = createAdaptiveSegmentedIcon(
  'LayoutDashboard',
  <>
    <polygon points="60,74 74,60 120,60 120,132 60,132" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="136,60 182,60 196,74 196,108 136,108" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="136,124 196,124 196,182 182,196 136,196" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="60,148 120,148 120,196 74,196 60,182" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Menu = createAdaptiveSegmentedIcon(
  'Menu',
  <>
    <polygon points="60,82 74,68 100,68 100,96 60,96" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="100,68 182,68 196,82 196,96 100,96" fill="var(--sx-ui-a, currentColor)" />
    <rect x="60" y="114" width="90" height="28" fill="var(--sx-ui-b, currentColor)" />
    <rect x="150" y="114" width="46" height="28" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,160 112,160 112,188 74,188 60,174" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="112,160 196,160 196,174 182,188 112,188" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const PanelLeftClose = createAdaptiveSegmentedIcon(
  'PanelLeftClose',
  <>
    <polygon points="60,76 74,62 108,62 108,86 60,86" fill="var(--sx-ui-c, currentColor)" />
    <path fillRule="evenodd" fill="var(--sx-ui-a, currentColor)" d="M60 86 H108 V194 H74 L60 180 Z M72 107 H96 V119 H72 Z M72 160 H92 V172 H72 Z" />
    <path fillRule="evenodd" fill="var(--sx-ui-b, currentColor)" d="M122 62 H182 L196 76 V180 L182 194 H122 Z M134 128 L166 96 L178 108 L158 128 L178 148 L166 160 Z" />
  </>
);

export const Maximize2 = createAdaptiveSegmentedIcon(
  'Maximize2',
  <>
    <polygon points="134,62 194,62 194,122 172,122 172,100 144,128 128,112 156,84 134,84" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="122,194 62,194 62,134 84,134 84,156 112,128 128,144 100,172 122,172" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Minimize2 = createAdaptiveSegmentedIcon(
  'Minimize2',
  <>
    <polygon points="184,56 200,72 168,104 190,104 190,126 130,126 130,66 152,66 152,88" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="72,200 56,184 88,152 66,152 66,130 126,130 126,190 104,190 104,168" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const MoreVertical = createAdaptiveSegmentedIcon(
  'MoreVertical',
  <>
    <polygon points="128,60 148,80 128,100 108,80" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,108 148,128 128,148 108,128" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="128,156 148,176 128,196 108,176" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Search = createAdaptiveSegmentedIcon(
  'Search',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M84 60 H134 L158 84 V134 L134 158 H84 L60 134 V84 Z M94 84 L84 94 V124 L94 134 H124 L134 124 V94 L124 84 Z"
    />
    <polygon points="138,154 154,138 172,156 156,172" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="156,172 172,156 196,180 180,196" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Filter = createAdaptiveSegmentedIcon(
  'Filter',
  <>
    <polygon points="58,66 198,66 198,86 142,142 142,196 114,178 114,142 58,86" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="58,66 198,66 184,82 72,82" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const ListFilter = createAdaptiveSegmentedIcon(
  'ListFilter',
  <>
    <polygon points="60,82 74,68 182,68 196,82 196,94 60,94" fill="var(--sx-ui-a, currentColor)" />
    <rect x="80" y="114" width="96" height="26" fill="var(--sx-ui-b, currentColor)" />
    <rect x="102" y="160" width="52" height="26" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Sliders = createAdaptiveSegmentedIcon(
  'Sliders',
  <>
    <rect x="74" y="60" width="16" height="136" fill="var(--sx-ui-c, currentColor)" />
    <rect x="60" y="128" width="44" height="22" fill="var(--sx-ui-a, currentColor)" />
    <rect x="120" y="60" width="16" height="136" fill="var(--sx-ui-c, currentColor)" />
    <rect x="106" y="84" width="44" height="22" fill="var(--sx-ui-b, currentColor)" />
    <rect x="166" y="60" width="16" height="136" fill="var(--sx-ui-c, currentColor)" />
    <rect x="152" y="148" width="44" height="22" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const SlidersHorizontal = createAdaptiveSegmentedIcon(
  'SlidersHorizontal',
  <>
    <rect x="60" y="74" width="136" height="16" fill="var(--sx-ui-c, currentColor)" />
    <rect x="84" y="60" width="22" height="44" fill="var(--sx-ui-a, currentColor)" />
    <rect x="60" y="120" width="136" height="16" fill="var(--sx-ui-c, currentColor)" />
    <rect x="148" y="106" width="22" height="44" fill="var(--sx-ui-b, currentColor)" />
    <rect x="60" y="166" width="136" height="16" fill="var(--sx-ui-c, currentColor)" />
    <rect x="96" y="152" width="22" height="44" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Sun = createAdaptiveSegmentedIcon(
  'Sun',
  <>
    <rect x="120" y="56" width="16" height="24" fill="var(--sx-ui-a, currentColor)" />
    <rect x="120" y="176" width="16" height="24" fill="var(--sx-ui-a, currentColor)" />
    <rect x="56" y="120" width="24" height="16" fill="var(--sx-ui-a, currentColor)" />
    <rect x="176" y="120" width="24" height="16" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="74,84 84,74 100,90 90,100" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="172,74 182,84 166,100 156,90" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="166,156 182,172 172,182 156,166" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="90,156 100,166 84,182 74,172" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-b, currentColor)"
      d="M110 90 H146 L166 110 V146 L146 166 H110 L90 146 V110 Z M128 110 L146 128 L128 146 L110 128 Z"
    />
  </>
);

export const Moon = createAdaptiveSegmentedIcon(
  'Moon',
  <>
    <polygon points="138,60 96,60 64,92 64,132 104,132 104,104 126,82" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="64,132 64,164 96,196 160,196 192,164 192,134 156,134 142,148 118,148 104,132" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="164,70 180,86 164,102 148,86" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="184,106 194,116 184,126 174,116" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Palette = createAdaptiveSegmentedIcon(
  'Palette',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M84 60 H172 L196 84 V142 L162 196 H94 L60 142 V84 Z M92 100 H108 V116 H92 Z M148 100 H164 V116 H148 Z M128 138 L146 156 L128 174 L110 156 Z"
    />
    <polygon points="84,60 172,60 188,76 68,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Bell = createAdaptiveSegmentedIcon(
  'Bell',
  <>
    <rect x="114" y="58" width="28" height="16" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 74 H160 L178 92 V140 L196 158 V172 H60 V158 L78 140 V92 Z M120 104 H136 L132 146 H124 Z"
    />
    <polygon points="108,180 148,180 138,198 118,198" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Volume2 = createAdaptiveSegmentedIcon(
  'Volume2',
  <>
    <polygon points="60,104 92,104 128,70 128,186 92,152 60,152" fill="var(--sx-ui-a, currentColor)" />
    <rect x="148" y="96" width="18" height="64" fill="var(--sx-ui-b, currentColor)" />
    <rect x="178" y="74" width="18" height="108" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const VolumeX = createAdaptiveSegmentedIcon(
  'VolumeX',
  <>
    <polygon points="60,104 92,104 128,70 128,186 92,152 60,152" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="150,96 164,82 200,118 186,132" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="186,82 200,96 164,132 150,118" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Keyboard = createAdaptiveSegmentedIcon(
  'Keyboard',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M72 78 H184 L198 92 V164 L184 178 H72 L58 164 V92 Z M80 102 H98 V118 H80 Z M108 102 H126 V118 H108 Z M136 102 H154 V118 H136 Z M164 102 H178 V118 H164 Z M92 138 H164 V156 H92 Z"
    />
    <polygon points="58,92 72,78 184,78 198,92 198,96 58,96" fill="var(--sx-ui-c, currentColor)" />
  </>
);

// ─── Actions, Files & Data ────────────────────────────────────────────────────

export const Plus = createAdaptiveSegmentedIcon(
  'Plus',
  <>
    <rect x="114" y="60" width="28" height="136" fill="var(--sx-ui-a, currentColor)" />
    <rect x="60" y="114" width="136" height="28" fill="var(--sx-ui-b, currentColor)" />
    <rect x="114" y="114" width="28" height="28" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const PlusCircle = createAdaptiveSegmentedIcon(
  'PlusCircle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M116 88 H140 V116 H168 V140 H140 V168 H116 V140 H88 V116 H116 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Edit = createAdaptiveSegmentedIcon(
  'Edit',
  <>
    <polygon points="64,192 64,152 146,70 186,110 104,192" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="154,62 174,62 194,82 194,102 186,110 146,70" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="64,192 64,152 104,192" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Trash2 = createAdaptiveSegmentedIcon(
  'Trash2',
  <>
    <polygon points="62,82 194,82 180,96 76,96" fill="var(--sx-ui-a, currentColor)" />
    <rect x="102" y="60" width="52" height="22" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-b, currentColor)"
      d="M76 96 H180 L168 196 H88 Z M104 116 H120 V174 H104 Z M136 116 H152 V174 H136 Z"
    />
  </>
);

export const Copy = createAdaptiveSegmentedIcon(
  'Copy',
  <>
    <polygon points="62,74 76,60 156,60 156,82 84,82 84,156 62,156" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 96 H180 L194 110 V182 L180 196 H110 L96 182 Z M120 120 V172 H170 V120 Z"
    />
  </>
);

export const Save = createAdaptiveSegmentedIcon(
  'Save',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M60 74 L74 60 H168 L196 88 V182 L182 196 H74 L60 182 Z M90 74 V108 H154 V74 Z M92 138 V182 H164 V138 Z"
    />
    <rect x="134" y="78" width="12" height="26" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Download = createAdaptiveSegmentedIcon(
  'Download',
  <>
    <rect x="116" y="58" width="24" height="72" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="128,158 76,106 94,88 128,122 162,88 180,106" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,170 196,170 196,184 182,198 74,198 60,184" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Upload = createAdaptiveSegmentedIcon(
  'Upload',
  <>
    <rect x="116" y="102" width="24" height="62" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="128,58 76,110 94,128 128,94 162,128 180,110" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,170 196,170 196,184 182,198 74,198 60,184" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ExternalLink = createAdaptiveSegmentedIcon(
  'ExternalLink',
  <>
    <polygon points="60,86 74,72 120,72 120,94 82,94 82,174 162,174 162,136 184,136 184,182 170,196 74,196 60,182" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="134,60 196,60 196,122 174,122 174,98 126,146 110,130 158,82 134,82" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Share2 = createAdaptiveSegmentedIcon(
  'Share2',
  <>
    <polygon points="84,120 164,78 172,94 92,136" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="92,120 172,162 164,178 84,136" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="82,102 108,128 82,154 56,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="174,58 200,84 174,110 148,84" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="174,146 200,172 174,198 148,172" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Send = createAdaptiveSegmentedIcon(
  'Send',
  <>
    <polygon points="56,124 196,60 140,140 116,124" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="140,140 196,60 132,196 116,124" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const RefreshCw = createAdaptiveSegmentedIcon(
  'RefreshCw',
  <>
    <path d="M128 60 H164 L192 88 V116 H170 V96 L154 80 H128 L96 80 L84 92 L98 106 L58 106 L58 66 L70 78 L86 62 Z" fill="var(--sx-ui-a, currentColor)" />
    <path d="M128 196 H92 L64 168 V140 H86 V160 L102 176 H128 L160 176 L172 164 L158 150 L198 150 L198 190 L186 178 L170 194 Z" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const RotateCcw = createAdaptiveSegmentedIcon(
  'RotateCcw',
  <>
    <path d="M60 108 L60 64 L76 80 L94 62 H158 L194 98 V158 L158 194 H98 L66 162 L84 144 L106 166 H150 L170 146 V106 L150 86 H102 L90 98 L108 116 Z" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Play = createAdaptiveSegmentedIcon(
  'Play',
  <>
    <polygon points="82,62 192,128 82,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="82,128 192,128 82,194" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const PlayCircle = createAdaptiveSegmentedIcon(
  'PlayCircle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M108 94 L164 128 L108 162 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Pause = createAdaptiveSegmentedIcon(
  'Pause',
  <>
    <polygon points="74,64 114,64 114,192 88,192 74,178" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="142,64 168,64 182,78 182,192 142,192" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Power = createAdaptiveSegmentedIcon(
  'Power',
  <>
    <rect x="116" y="56" width="24" height="68" fill="var(--sx-ui-a, currentColor)" />
    <path d="M98 78 L112 96 L88 114 V146 L112 170 H144 L168 146 V114 L144 96 L158 78 L192 106 V156 L152 196 H104 L64 156 V106 Z" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Printer = createAdaptiveSegmentedIcon(
  'Printer',
  <>
    <rect x="86" y="60" width="84" height="32" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="60,104 74,90 182,90 196,104 196,158 170,158 170,136 86,136 86,158 60,158" fill="var(--sx-ui-a, currentColor)" />
    <rect x="86" y="144" width="84" height="52" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Camera = createAdaptiveSegmentedIcon(
  'Camera',
  <>
    <polygon points="98,62 158,62 168,80 88,80" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M74 80 H182 L196 94 V174 L182 188 H74 L60 174 V94 Z M112 102 L96 118 V150 L112 166 H144 L160 150 V118 L144 102 Z M166 96 H180 V106 H166 Z"
    />
    <polygon points="128,118 144,134 128,150 112,134" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Bookmark = createAdaptiveSegmentedIcon(
  'Bookmark',
  <>
    <polygon points="74,74 88,60 128,60 128,162 74,196" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,60 168,60 182,74 182,196 128,162" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const BookOpen = createAdaptiveSegmentedIcon(
  'BookOpen',
  <>
    <polygon points="60,72 104,72 124,90 124,190 104,174 60,174" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="196,72 152,72 132,90 132,190 152,174 196,174" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const MessageSquare = createAdaptiveSegmentedIcon(
  'MessageSquare',
  <>
    <polygon points="60,78 74,64 182,64 196,78 196,158 106,158 60,196" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,78 74,64 182,64 196,78 196,88 60,88" fill="var(--sx-ui-c, currentColor)" />
  </>
);

// ─── Technical, Code, Telemetry & Infrastructure ──────────────────────────────

export const Terminal = createAdaptiveSegmentedIcon(
  'Terminal',
  <>
    <polygon points="60,80 74,66 182,66 196,80 196,96 60,96" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M60 96 H196 V176 L182 190 H74 L60 176 Z M84 118 L96 106 L126 136 L96 166 L84 154 L102 136 Z M130 154 H174 V166 H130 Z"
    />
  </>
);

export const Code = createAdaptiveSegmentedIcon(
  'Code',
  <>
    <polygon points="56,128 96,88 110,102 84,128 110,154 96,168" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="200,128 160,88 146,102 172,128 146,154 160,168" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="132,68 150,68 124,188 106,188" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const FileCode = createAdaptiveSegmentedIcon(
  'FileCode',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M70 60 H148 L186 98 V196 H70 Z M92 138 L112 118 L122 128 L112 138 L122 148 L112 158 Z M164 138 L144 118 L134 128 L144 138 L134 148 L144 158 Z"
    />
    <polygon points="148,60 186,98 148,98" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const FileCheck2 = createAdaptiveSegmentedIcon(
  'FileCheck2',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M70 60 H148 L186 98 V196 H70 Z M92 140 L106 126 L120 140 L152 108 L166 122 L120 168 Z"
    />
    <polygon points="148,60 186,98 148,98" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const FileSpreadsheet = createAdaptiveSegmentedIcon(
  'FileSpreadsheet',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M70 60 H148 L186 98 V196 H70 Z M90 116 H122 V136 H90 Z M134 116 H166 V136 H134 Z M90 148 H122 V168 H90 Z M134 148 H166 V168 H134 Z"
    />
    <polygon points="148,60 186,98 148,98" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const FolderGit2 = createAdaptiveSegmentedIcon(
  'FolderGit2',
  <>
    <polygon points="60,82 74,68 112,68 128,86 196,86 196,104 60,104" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M60 104 H196 V176 L182 190 H74 L60 176 Z M90 142 L112 120 L122 130 L110 142 L122 154 L112 164 Z M132 146 H164 V158 H132 Z"
    />
  </>
);

export const HardDrive = createAdaptiveSegmentedIcon(
  'HardDrive',
  <>
    <polygon points="78,74 178,74 196,128 60,128" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M60 128 H196 V176 L182 190 H74 L60 176 Z M84 152 H122 V166 H84 Z M158 148 L170 160 L158 172 L146 160 Z"
    />
  </>
);

export const Network = createAdaptiveSegmentedIcon(
  'Network',
  <>
    <rect x="120" y="102" width="16" height="32" fill="var(--sx-ui-c, currentColor)" />
    <rect x="86" y="126" width="84" height="16" fill="var(--sx-ui-c, currentColor)" />
    <rect x="86" y="138" width="16" height="22" fill="var(--sx-ui-c, currentColor)" />
    <rect x="154" y="138" width="16" height="22" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="104,60 152,60 152,102 104,102" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="62,154 114,154 114,196 74,196 62,184" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="142,154 194,154 194,184 182,196 142,196" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Radio = createAdaptiveSegmentedIcon(
  'Radio',
  <>
    <polygon points="128,104 152,128 128,152 104,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="82,88 96,102 96,154 82,168 68,154 68,102" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="174,88 188,102 188,154 174,168 160,154 160,102" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Rss = createAdaptiveSegmentedIcon(
  'Rss',
  <>
    <polygon points="78,154 102,178 78,202 54,178" fill="var(--sx-ui-a, currentColor)" />
    <path d="M62 110 H96 L146 160 V194 H122 V170 L86 134 H62 Z" fill="var(--sx-ui-b, currentColor)" />
    <path d="M62 62 H116 L194 140 V194 H170 V150 L106 86 H62 Z" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const WifiOff = createAdaptiveSegmentedIcon(
  'WifiOff',
  <>
    <polygon points="60,106 94,78 162,78 196,106 180,124 154,102 102,102 76,124" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="128,154 148,174 128,194 108,174" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="72,88 88,72 184,168 168,184" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const CloudOff = createAdaptiveSegmentedIcon(
  'CloudOff',
  <>
    <polygon points="78,118 98,86 154,86 178,114 196,132 196,164 178,182 78,182 60,164 60,136" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="72,88 88,72 184,168 168,184" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Hash = createAdaptiveSegmentedIcon(
  'Hash',
  <>
    <rect x="60" y="92" width="136" height="22" fill="var(--sx-ui-b, currentColor)" />
    <rect x="60" y="142" width="136" height="22" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="104,60 126,60 108,196 86,196" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="148,60 170,60 152,196 130,196" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const BarChart3 = createAdaptiveSegmentedIcon(
  'BarChart3',
  <>
    <rect x="60" y="176" width="136" height="20" fill="var(--sx-ui-c, currentColor)" />
    <rect x="72" y="114" width="28" height="62" fill="var(--sx-ui-b, currentColor)" />
    <rect x="114" y="64" width="28" height="112" fill="var(--sx-ui-a, currentColor)" />
    <rect x="156" y="96" width="28" height="80" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Clock = createAdaptiveSegmentedIcon(
  'Clock',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M96 60 H160 L196 96 V160 L160 196 H96 L60 160 V96 Z M118 88 H138 V124 L164 150 L150 164 L118 132 Z"
    />
    <polygon points="96,60 160,60 176,76 80,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Calendar = createAdaptiveSegmentedIcon(
  'Calendar',
  <>
    <rect x="86" y="56" width="20" height="28" fill="var(--sx-ui-a, currentColor)" />
    <rect x="150" y="56" width="20" height="28" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,86 74,72 182,72 196,86 196,104 60,104" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M60 104 H196 V182 L182 196 H74 L60 182 Z M86 124 H110 V146 H86 Z M146 124 H170 V146 H146 Z M86 158 H110 V176 H86 Z"
    />
  </>
);

export const History = createAdaptiveSegmentedIcon(
  'History',
  <>
    <path d="M60 108 L60 64 L76 80 L94 62 H158 L194 98 V158 L158 194 H98 L66 162 L84 144 L106 166 H150 L170 146 V106 L150 86 H102 L90 98 L108 116 Z" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="122,94 140,94 140,126 160,146 148,158 122,132" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Zap = createAdaptiveSegmentedIcon(
  'Zap',
  <>
    <polygon points="140,56 68,136 128,136" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,120 188,120 116,200" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Flame = createAdaptiveSegmentedIcon(
  'Flame',
  <>
    <path d="M128 56 L174 114 V160 L146 196 H110 L82 160 V114 Z" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="128,108 152,140 128,178 104,140" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Sparkles = createAdaptiveSegmentedIcon(
  'Sparkles',
  <>
    <polygon points="116,56 134,106 184,124 134,142 116,192 98,142 48,124 98,106" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="178,138 188,162 212,172 188,182 178,206 168,182 144,172 168,162" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Award = createAdaptiveSegmentedIcon(
  'Award',
  <>
    <polygon points="98,140 128,158 98,198 76,184" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="158,140 180,184 158,198 128,158" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M100 60 H156 L180 84 V126 L156 150 H100 L76 126 V84 Z M128 86 L146 104 L128 122 L110 104 Z"
    />
  </>
);

export const Wrench = createAdaptiveSegmentedIcon(
  'Wrench',
  <>
    <polygon points="62,172 126,108 148,130 84,194" fill="var(--sx-ui-b, currentColor)" />
    <path d="M118 96 L118 74 L138 58 H168 L184 74 L162 96 L170 104 L192 82 L198 96 V126 L178 142 H148 L126 120 Z" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Monitor = createAdaptiveSegmentedIcon(
  'Monitor',
  <>
    <polygon points="60,78 74,64 182,64 196,78 196,154 60,154" fill="var(--sx-ui-a, currentColor)" />
    <rect x="82" y="84" width="92" height="50" fill="var(--sx-ui-c, currentColor)" />
    <rect x="114" y="154" width="28" height="24" fill="var(--sx-ui-b, currentColor)" />
    <rect x="86" y="178" width="84" height="16" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Laptop = createAdaptiveSegmentedIcon(
  'Laptop',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M84 72 H172 L184 84 V156 H72 V84 Z M92 92 V138 H164 V92 Z"
    />
    <polygon points="56,164 200,164 190,186 66,186" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const Tablet = createAdaptiveSegmentedIcon(
  'Tablet',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M82 60 H174 L186 72 V184 L174 196 H82 L70 184 V72 Z M92 82 V162 H164 V82 Z M118 174 H138 V184 H118 Z"
    />
    <polygon points="70,72 82,60 174,60 186,72 186,76 70,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Smartphone = createAdaptiveSegmentedIcon(
  'Smartphone',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M94 60 H162 L174 72 V184 L162 196 H94 L82 184 V72 Z M102 82 V162 H154 V82 Z M120 174 H136 V184 H120 Z"
    />
    <polygon points="82,72 94,60 162,60 174,72 174,76 82,76" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const ZoomIn = createAdaptiveSegmentedIcon(
  'ZoomIn',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M84 60 H134 L158 84 V134 L134 158 H84 L60 134 V84 Z M101 86 H117 V101 H132 V117 H117 V132 H101 V117 H86 V101 H101 Z"
    />
    <polygon points="138,154 154,138 172,156 156,172" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="156,172 172,156 196,180 180,196" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ZoomOut = createAdaptiveSegmentedIcon(
  'ZoomOut',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M84 60 H134 L158 84 V134 L134 158 H84 L60 134 V84 Z M86 101 H132 V117 H86 Z"
    />
    <polygon points="138,154 154,138 172,156 156,172" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="156,172 172,156 196,180 180,196" fill="var(--sx-ui-b, currentColor)" />
  </>
);

// ─── Adaptive In-Page SOC Semantic Icons (respect text-* on ANY background) ───

export const Activity = createAdaptiveSegmentedIcon(
  'Activity',
  <>
    <polygon points="60,64 88,64 88,78 74,78 74,128 60,128" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,128 74,128 74,178 88,178 88,192 60,192" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="168,64 196,64 196,128 182,128 182,78 168,78" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="182,128 196,128 196,192 168,192 168,178 182,178" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="82,121 98,121 114,80 124,80 106,135 82,135" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="114,80 124,80 142,176 132,176" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="132,176 142,176 158,121 174,121 174,135 164,135 149,176" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const AlertTriangle = createAdaptiveSegmentedIcon(
  'AlertTriangle',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M128 58 L142 72 L200 174 L188 188 H68 L56 174 L114 72 Z M118 94 H138 L134 136 H122 Z M128 144 L138 154 L128 164 L118 154 Z"
    />
    <polygon points="128,58 142,72 200,174 128,168 128,164 138,154 128,144 128,136 134,136 138,94 128,94" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ShieldAlert = createAdaptiveSegmentedIcon(
  'ShieldAlert',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M128 58 L70 84 V132 C70 162 94 186 128 198 C162 186 186 162 186 132 V84 Z M128 96 L156 124 L128 152 L100 124 Z M121 160 H135 L132 176 H124 Z"
    />
    <polygon points="128,58 186,84 176,98 128,76 80,98 70,84" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Server = createAdaptiveSegmentedIcon(
  'Server',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M74 68 H182 L196 82 V116 H60 V82 Z M80 86 H114 V98 H80 Z M150 86 H176 V98 H150 Z"
    />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-b, currentColor)"
      d="M60 136 H196 V174 L182 188 H74 L60 174 Z M80 156 H118 V168 H80 Z M162 146 L178 162 L162 178 L146 162 Z"
    />
  </>
);

export const Database = createAdaptiveSegmentedIcon(
  'Database',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M74 62 H182 L196 76 V98 H60 V76 Z M156 74 H178 V86 H156 Z"
    />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-b, currentColor)"
      d="M60 110 H196 V146 H60 Z M156 122 H178 V134 H156 Z"
    />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M60 158 H196 V180 L182 194 H74 L60 180 Z M167 164 L179 176 L167 188 L155 176 Z"
    />
  </>
);

export const Globe = createAdaptiveSegmentedIcon(
  'Globe',
  <>
    <polygon points="78,94 94,78 116,78 116,92 100,92 92,100 92,116 78,116" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="140,78 162,78 178,94 178,116 164,116 164,100 156,92 140,92" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="178,140 178,162 162,178 140,178 140,164 156,164 164,156 164,140" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="116,178 94,178 78,162 78,140 92,140 92,156 100,164 116,164" fill="var(--sx-ui-b, currentColor)" />
    <rect x="122" y="58" width="12" height="30" fill="var(--sx-ui-a, currentColor)" />
    <rect x="122" y="168" width="12" height="30" fill="var(--sx-ui-a, currentColor)" />
    <rect x="58" y="122" width="30" height="12" fill="var(--sx-ui-a, currentColor)" />
    <rect x="168" y="122" width="30" height="12" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="128,100 128,156 100,128" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="128,100 156,128 128,156" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Layers = createAdaptiveSegmentedIcon(
  'Layers',
  <>
    <polygon points="64,76 76,64 102,64 102,102 64,102" fill="var(--sx-ui-a, currentColor)" />
    <rect x="109" y="64" width="38" height="38" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="154,64 180,64 192,76 192,102 154,102" fill="var(--sx-ui-c, currentColor)" />
    <rect x="64" y="109" width="38" height="38" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="128,106 150,128 128,150 106,128" fill="var(--sx-ui-a, currentColor)" />
    <rect x="154" y="109" width="38" height="38" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="64,154 102,154 102,192 76,192 64,180" fill="var(--sx-ui-c, currentColor)" />
    <rect x="109" y="154" width="38" height="38" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="154,154 192,154 192,180 180,192 154,192" fill="var(--sx-ui-a, currentColor)" />
  </>
);

export const Cpu = createAdaptiveSegmentedIcon(
  'Cpu',
  <>
    <rect x="98" y="58" width="12" height="20" fill="var(--sx-ui-c, currentColor)" />
    <rect x="146" y="58" width="12" height="20" fill="var(--sx-ui-c, currentColor)" />
    <rect x="98" y="178" width="12" height="20" fill="var(--sx-ui-c, currentColor)" />
    <rect x="146" y="178" width="12" height="20" fill="var(--sx-ui-c, currentColor)" />
    <rect x="58" y="98" width="20" height="12" fill="var(--sx-ui-c, currentColor)" />
    <rect x="58" y="146" width="20" height="12" fill="var(--sx-ui-c, currentColor)" />
    <rect x="178" y="98" width="20" height="12" fill="var(--sx-ui-c, currentColor)" />
    <rect x="178" y="146" width="20" height="12" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M90 78 H178 V166 L166 178 H78 V90 Z M128 98 L158 128 L128 158 L98 128 Z"
    />
  </>
);

export const Workflow = createAdaptiveSegmentedIcon(
  'Workflow',
  <>
    <rect x="106" y="86" width="44" height="12" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="122,98 134,98 134,158 150,158 150,170 122,170" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="62,76 74,64 110,64 110,116 62,116" fill="var(--sx-ui-a, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M146 64 H182 L194 76 V116 H146 Z M170 76 L184 90 L170 104 L156 90 Z"
    />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-b, currentColor)"
      d="M146 140 H194 V180 L182 192 H146 Z M170 152 L184 166 L170 180 L156 166 Z"
    />
  </>
);

export const FileText = createAdaptiveSegmentedIcon(
  'FileText',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M70 60 H148 L186 98 V196 H70 Z M88 134 H104 V174 H88 Z M120 108 H136 V174 H120 Z M152 146 H168 V174 H152 Z"
    />
    <polygon points="144,60 186,98 144,98" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Users = createAdaptiveSegmentedIcon(
  'Users',
  <>
    <polygon points="104,64 104,116 78,90" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="104,64 130,90 104,116" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="60,192 60,152 78,134 104,134 104,192" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="104,134 130,134 148,152 148,192 104,192" fill="var(--sx-ui-b, currentColor)" />
    <polygon points="158,72 184,96 158,120 148,110 164,96 148,82" fill="var(--sx-ui-a, currentColor)" />
    <polygon points="158,138 180,138 196,154 196,192 158,192" fill="var(--sx-ui-b, currentColor)" />
  </>
);

export const ShieldCheck = createAdaptiveSegmentedIcon(
  'ShieldCheck',
  <>
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M128 58 L70 84 V132 C70 162 94 186 128 198 C162 186 186 162 186 132 V84 Z M90 130 L102 118 L118 134 L154 98 L166 110 L118 158 Z"
    />
    <polygon points="128,58 186,84 176,98 128,76 80,98 70,84" fill="var(--sx-ui-c, currentColor)" />
  </>
);

export const Settings = createAdaptiveSegmentedIcon(
  'Settings',
  <>
    <rect x="116" y="58" width="24" height="26" fill="var(--sx-ui-c, currentColor)" />
    <rect x="116" y="172" width="24" height="26" fill="var(--sx-ui-c, currentColor)" />
    <rect x="58" y="116" width="26" height="24" fill="var(--sx-ui-c, currentColor)" />
    <rect x="172" y="116" width="26" height="24" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="76,88 88,76 106,94 94,106" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="168,76 180,88 162,106 150,94" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="162,150 180,168 168,180 150,162" fill="var(--sx-ui-c, currentColor)" />
    <polygon points="94,150 106,162 88,180 76,168" fill="var(--sx-ui-c, currentColor)" />
    <path
      fillRule="evenodd"
      fill="var(--sx-ui-a, currentColor)"
      d="M106 80 H150 L176 106 V150 L150 176 H106 L80 150 V106 Z M128 102 L154 128 L128 154 L102 128 Z"
    />
  </>
);
