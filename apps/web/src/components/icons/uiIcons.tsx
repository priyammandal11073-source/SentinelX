import { createSentinelIcon } from './iconBase';
import {
  AdministrationIcon,
  AlertsIcon,
  DetectionRulesIcon,
  EndpointsIcon,
  EventsIcon,
  IncidentsIcon,
  LogSourcesIcon,
  MitreAttackIcon,
  PlaybooksIcon,
  ReportsIcon,
  SettingsIcon,
  ThreatIntelIcon,
  UiAuditIcon,
} from './socIcons';

// Re-export bespoke SOC icons under standard semantic names as well
export const Activity = EventsIcon;
export const TriangleAlert = AlertsIcon;
export const AlertTriangle = AlertsIcon;
export const ShieldAlert = IncidentsIcon;
export const Server = EndpointsIcon;
export const Database = LogSourcesIcon;
export const Globe = ThreatIntelIcon;
export const Layers = MitreAttackIcon;
export const Cpu = DetectionRulesIcon;
export const Workflow = PlaybooksIcon;
export const FileText = ReportsIcon;
export const Users = AdministrationIcon;
export const ShieldCheck = UiAuditIcon;
export const Settings = SettingsIcon;

// Navigation & Directional Arrows
export const ArrowDown = createSentinelIcon('ArrowDown', <><path d="M12 4V20" /><path d="M6 14L12 20L18 14" /></>);
export const ArrowUp = createSentinelIcon('ArrowUp', <><path d="M12 20V4" /><path d="M6 10L12 4L18 10" /></>);
export const ArrowLeft = createSentinelIcon('ArrowLeft', <><path d="M20 12H4" /><path d="M10 6L4 12L10 18" /></>);
export const ArrowRight = createSentinelIcon('ArrowRight', <><path d="M4 12H20" /><path d="M14 6L20 12L14 18" /></>);
export const ArrowUpRight = createSentinelIcon('ArrowUpRight', <><path d="M6 18L18 6" /><path d="M8 6H18V16" /></>);
export const ArrowDownRight = createSentinelIcon('ArrowDownRight', <><path d="M6 6L18 18" /><path d="M18 8V18H8" /></>);
export const ArrowUpDown = createSentinelIcon('ArrowUpDown', <><path d="M8 4V20" /><path d="M4 8L8 4L12 8" /><path d="M16 20V4" /><path d="M12 16L16 20L20 16" /></>);
export const CornerDownRight = createSentinelIcon('CornerDownRight', <><path d="M4 5V14H19" /><path d="M14 9L19 14L14 19" /></>);
export const ChevronDown = createSentinelIcon('ChevronDown', <path d="M6 9L12 15L18 9" />);
export const ChevronLeft = createSentinelIcon('ChevronLeft', <path d="M15 6L9 12L15 18" />);
export const ChevronRight = createSentinelIcon('ChevronRight', <path d="M9 6L15 12L9 18" />);

// Status, Severity & Feedback
export const AlertCircle = createSentinelIcon('AlertCircle', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M12 8V13" /><path d="M12 16.5V16.6" /></>);
export const AlertOctagon = createSentinelIcon('AlertOctagon', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M9.5 9.5L14.5 14.5" /><path d="M14.5 9.5L9.5 14.5" /></>);
export const Check = createSentinelIcon('Check', <path d="M5 12.5L9.5 17L19 7" />);
export const CheckCheck = createSentinelIcon('CheckCheck', <><path d="M2 12.5L6.5 17L15 8" /><path d="M9.5 17L11 15.5M14 12.5L21 5.5" /></>);
export const CheckCircle = createSentinelIcon('CheckCircle', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M8.5 12.5L11 15L15.5 9.5" /></>);
export const CheckCircle2 = CheckCircle;
export const CheckSquare = createSentinelIcon('CheckSquare', <><path d="M4 4H20V20H4V4Z" /><path d="M8 12.5L10.5 15L16 9" /></>);
export const Square = createSentinelIcon('Square', <path d="M4 4H20V20H4V4Z" />);
export const X = createSentinelIcon('X', <><path d="M5 5L19 19" /><path d="M19 5L5 19" /></>);
export const XCircle = createSentinelIcon('XCircle', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M9 9L15 15" /><path d="M15 9L9 15" /></>);
export const Info = createSentinelIcon('Info', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M12 11V16" /><path d="M12 8V8.1" /></>);
export const HelpCircle = createSentinelIcon('HelpCircle', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M9.5 9.5C9.5 8 10.7 7 12 7C13.5 7 14.5 8 14.5 9.3C14.5 10.6 13 11.2 12 12V13.5" /><path d="M12 16.5V16.6" /></>);
export const Ban = createSentinelIcon('Ban', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M6 6L18 18" /></>);
export const Loader2 = createSentinelIcon('Loader2', <><path d="M12 3V6" /><path d="M12 18V21" /><path d="M3 12H6" /><path d="M18 12H21" /><path d="M5.6 5.6L7.8 7.8" /><path d="M16.2 16.2L18.4 18.4" /><path d="M18.4 5.6L16.2 7.8" /></>);

// Security, Auth & IAM
export const Shield = createSentinelIcon('Shield', <path d="M12 2.5L20 6V12.5C20 17.2 16.4 20.5 12 22C7.6 20.5 4 17.2 4 12.5V6L12 2.5Z" />);
export const ShieldBan = createSentinelIcon('ShieldBan', <><path d="M12 2.5L20 6V12.5C20 17.2 16.4 20.5 12 22C7.6 20.5 4 17.2 4 12.5V6L12 2.5Z" /><path d="M7.5 8.5L16.5 16.5" /></>);
export const Lock = createSentinelIcon('Lock', <><path d="M5 11H19V21H5V11Z" /><path d="M8 11V7C8 4.8 9.8 3 12 3C14.2 3 16 4.8 16 7V11" /><path d="M12 15V17" /></>);
export const Unlock = createSentinelIcon('Unlock', <><path d="M5 11H19V21H5V11Z" /><path d="M8 11V7C8 4.8 9.8 3 12 3C14 3 15.6 4.4 15.9 6.3" /><path d="M12 15V17" /></>);
export const Key = createSentinelIcon('Key', <><path d="M8 6L12 10L8 14L4 10L8 6Z" /><path d="M12 10H21V14" /><path d="M17 10V13" /></>);
export const KeyRound = Key;
export const Fingerprint = createSentinelIcon('Fingerprint', <><path d="M12 11V14" /><path d="M8.5 15V11C8.5 9.1 10.1 7.5 12 7.5C13.9 7.5 15.5 9.1 15.5 11V15" /><path d="M5.5 16.5V11C5.5 7.4 8.4 4.5 12 4.5C15.6 4.5 18.5 7.4 18.5 11V16.5" /><path d="M12 17.5V20" /></>);
export const Eye = createSentinelIcon('Eye', <><path d="M2 12L6.5 6H17.5L22 12L17.5 18H6.5L2 12Z" /><path d="M12 9.5L14.5 12L12 14.5L9.5 12L12 9.5Z" /></>);
export const EyeOff = createSentinelIcon('EyeOff', <><path d="M3 12L7 6.5H17L21 12L17 17.5H7L3 12Z" /><path d="M4 4L20 20" /></>);
export const User = createSentinelIcon('User', <><path d="M12 4L15.5 7.5L12 11L8.5 7.5L12 4Z" /><path d="M5 20V16.5L7.5 14H16.5L19 16.5V20" /></>);
export const UserCheck = createSentinelIcon('UserCheck', <><path d="M10 4L13 7L10 10L7 7L10 4Z" /><path d="M4 20V16.5L6.5 14H13.5L15 15.5" /><path d="M15 18L17.5 20L21 15.5" /></>);
export const UserPlus = createSentinelIcon('UserPlus', <><path d="M10 4L13 7L10 10L7 7L10 4Z" /><path d="M4 20V16.5L6.5 14H13.5" /><path d="M18 14V20" /><path d="M15 17H21" /></>);
export const LogOut = createSentinelIcon('LogOut', <><path d="M10 4H4V20H10" /><path d="M10 12H20" /><path d="M15 7L20 12L15 17" /></>);
export const Mail = createSentinelIcon('Mail', <><path d="M3 5H21V19H3V5Z" /><path d="M3 7L12 13L21 7" /></>);
export const Briefcase = createSentinelIcon('Briefcase', <><path d="M3 7H21V20H3V7Z" /><path d="M8 7V4H16V7" /><path d="M3 12H21" /></>);
export const Building = createSentinelIcon('Building', <><path d="M4 21V4L6 2H14L16 4V21" /><path d="M16 9H20V21" /><path d="M8 7H12" /><path d="M8 11H12" /><path d="M8 15H12" /></>);

// Layout, Views & Controls
export const LayoutGrid = createSentinelIcon('LayoutGrid', <><path d="M3 3H10V10H3V3Z" /><path d="M14 3H21V10H14V3Z" /><path d="M3 14H10V21H3V14Z" /><path d="M14 14H21V21H14V14Z" /></>);
export const LayoutDashboard = createSentinelIcon('LayoutDashboard', <><path d="M3 3H10V12H3V3Z" /><path d="M14 3H21V8H14V3Z" /><path d="M14 12H21V21H14V12Z" /><path d="M3 16H10V21H3V16Z" /></>);
export const Menu = createSentinelIcon('Menu', <><path d="M4 6H20" /><path d="M4 12H20" /><path d="M4 18H20" /></>);
export const PanelLeftClose = createSentinelIcon('PanelLeftClose', <><path d="M3 4H21V20H3V4Z" /><path d="M9 4V20" /><path d="M16 9L13 12L16 15" /></>);
export const Maximize2 = createSentinelIcon('Maximize2', <><path d="M15 3H21V9" /><path d="M9 21H3V15" /><path d="M21 3L14 10" /><path d="M3 21L10 14" /></>);
export const Minimize2 = createSentinelIcon('Minimize2', <><path d="M14 10H20V4" /><path d="M10 14H4V20" /><path d="M20 4L14 10" /><path d="M4 20L10 14" /></>);
export const MoreVertical = createSentinelIcon('MoreVertical', <><path d="M12 5V5.5" /><path d="M12 12V12.5" /><path d="M12 19V19.5" /></>);
export const Search = createSentinelIcon('Search', <><path d="M8 3H14L18 7V13L14 17H8L4 13V7L8 3Z" /><path d="M16 15L21 20" /></>);
export const Filter = createSentinelIcon('Filter', <path d="M3 4H21L14 12.5V19L10 21V12.5L3 4Z" />);
export const ListFilter = createSentinelIcon('ListFilter', <><path d="M3 6H21" /><path d="M6 12H18" /><path d="M9 18H15" /></>);
export const Sliders = createSentinelIcon('Sliders', <><path d="M4 21V14M4 10V3M12 21V12M12 8V3M20 21V16M20 12V3M2 14H6M10 8H14M18 16H22" /></>);
export const SlidersHorizontal = createSentinelIcon('SlidersHorizontal', <><path d="M3 6H21M3 12H21M3 18H21" /><path d="M8 4V8M15 10V14M10 16V20" /></>);
export const Settings2 = SlidersHorizontal;
export const Sun = createSentinelIcon('Sun', <><path d="M12 7L15.5 8.5L17 12L15.5 15.5L12 17L8.5 15.5L7 12L8.5 8.5L12 7Z" /><path d="M12 2V4M12 20V22M2 12H4M20 12H22M4.9 4.9L6.4 6.4M17.6 17.6L19.1 19.1M19.1 4.9L17.6 6.4M6.4 17.6L4.9 19.1" /></>);
export const Moon = createSentinelIcon('Moon', <path d="M19.5 14.5C18.3 15 17 15.3 15.6 15.3C10.7 15.3 6.7 11.3 6.7 6.4C6.7 5 7 3.7 7.5 2.5C4.3 4.1 2.2 7.4 2.2 11.2C2.2 16.6 6.6 21 12 21C15.8 21 19.1 18.9 20.7 15.7L19.5 14.5Z" />);
export const Palette = createSentinelIcon('Palette', <><path d="M5 4H19L21 8V14L17 20H7L3 14V8L5 4Z" /><path d="M8.5 10H9" /><path d="M15 10H15.5" /><path d="M12 14.5L13.5 16L12 17.5L10.5 16L12 14.5Z" /></>);
export const Bell = createSentinelIcon('Bell', <><path d="M6 16V10C6 6.7 8.7 4 12 4C15.3 4 18 6.7 18 10V16L20 18H4L6 16Z" /><path d="M10 21H14" /></>);
export const Volume2 = createSentinelIcon('Volume2', <><path d="M4 9H8L13 5V19L8 15H4V9Z" /><path d="M17 9V15" /><path d="M20 7V17" /></>);
export const VolumeX = createSentinelIcon('VolumeX', <><path d="M4 9H8L13 5V19L8 15H4V9Z" /><path d="M16 9L21 15" /><path d="M21 9L16 15" /></>);
export const Keyboard = createSentinelIcon('Keyboard', <><path d="M2 6H22V18H2V6Z" /><path d="M6 10H7M10 10H11M14 10H15M18 10H18.5M7 14H17" /></>);

// Actions, Files & Data
export const Plus = createSentinelIcon('Plus', <><path d="M12 4V20" /><path d="M4 12H20" /></>);
export const PlusCircle = createSentinelIcon('PlusCircle', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M12 8V16" /><path d="M8 12H16" /></>);
export const Edit = createSentinelIcon('Edit', <><path d="M4 20H8L19 9L15 5L4 16V20Z" /><path d="M13 7L17 11" /></>);
export const Edit2 = Edit;
export const Edit3 = Edit;
export const Trash2 = createSentinelIcon('Trash2', <><path d="M4 6H20" /><path d="M9 6V3H15V6" /><path d="M6 6L7 20H17L18 6" /><path d="M10 10V16" /><path d="M14 10V16" /></>);
export const Copy = createSentinelIcon('Copy', <><path d="M8 8H20V20H8V8Z" /><path d="M4 16V4H16" /></>);
export const Save = createSentinelIcon('Save', <><path d="M4 4H17L20 7V20H4V4Z" /><path d="M8 4V9H15V4" /><path d="M8 20V14H16V20" /></>);
export const Download = createSentinelIcon('Download', <><path d="M12 3V15" /><path d="M7 10L12 15L17 10" /><path d="M4 19H20" /></>);
export const Upload = createSentinelIcon('Upload', <><path d="M12 15V3" /><path d="M7 8L12 3L17 8" /><path d="M4 19H20" /></>);
export const ExternalLink = createSentinelIcon('ExternalLink', <><path d="M14 4H20V10" /><path d="M20 4L11 13" /><path d="M18 14V20H4V6H10" /></>);
export const Share2 = createSentinelIcon('Share2', <><path d="M18 5L20 7L18 9L16 7L18 5Z" /><path d="M6 10L8 12L6 14L4 12L6 10Z" /><path d="M18 15L20 17L18 19L16 17L18 15Z" /><path d="M8 11L16 7" /><path d="M8 13L16 17" /></>);
export const Send = createSentinelIcon('Send', <><path d="M3 12L21 4L13 21L10.5 13.5L3 12Z" /><path d="M10.5 13.5L21 4" /></>);
export const RefreshCw = createSentinelIcon('RefreshCw', <><path d="M20 11A8 8 0 0 0 6.3 6.3L4 8.5" /><path d="M4 4V8.5H8.5" /><path d="M4 13A8 8 0 0 0 17.7 17.7L20 15.5" /><path d="M20 20V15.5H15.5" /></>);
export const RotateCcw = createSentinelIcon('RotateCcw', <><path d="M4 10A8 8 0 1 1 6.3 17.7" /><path d="M4 4V10H10" /></>);
export const Play = createSentinelIcon('Play', <path d="M6 4L20 12L6 20V4Z" />);
export const PlayCircle = createSentinelIcon('PlayCircle', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M10 8.5L16 12L10 15.5V8.5Z" /></>);
export const Pause = createSentinelIcon('Pause', <><path d="M6 4H10V20H6V4Z" /><path d="M14 4H18V20H14V4Z" /></>);
export const Power = createSentinelIcon('Power', <><path d="M12 3V11" /><path d="M7.5 6.5C5.4 8 4 10.4 4 13C4 17.4 7.6 21 12 21C16.4 21 20 17.4 20 13C20 10.4 18.6 8 16.5 6.5" /></>);
export const Printer = createSentinelIcon('Printer', <><path d="M6 8V4H18V8" /><path d="M4 8H20V16H17" /><path d="M7 16H4V8" /><path d="M7 13H17V20H7V13Z" /></>);
export const Camera = createSentinelIcon('Camera', <><path d="M4 7H8L10 4H14L16 7H20V19H4V7Z" /><path d="M12 10L15 13L12 16L9 13L12 10Z" /></>);
export const Bookmark = createSentinelIcon('Bookmark', <path d="M6 3H18V21L12 16.5L6 21V3Z" />);
export const BookOpen = createSentinelIcon('BookOpen', <><path d="M3 5H9L12 7L15 5H21V19H15L12 21L9 19H3V5Z" /><path d="M12 7V21" /></>);
export const MessageSquare = createSentinelIcon('MessageSquare', <path d="M4 4H20V16H9L4 20V4Z" />);

// Technical, Code, Telemetry & Infrastructure
export const Terminal = createSentinelIcon('Terminal', <><path d="M3 4H21V20H3V4Z" /><path d="M7 9L10.5 12L7 15" /><path d="M12.5 15H17" /></>);
export const Code = createSentinelIcon('Code', <><path d="M8 7L3 12L8 17" /><path d="M16 7L21 12L16 17" /><path d="M14 5L10 19" /></>);
export const Code2 = Code;
export const FileCode = createSentinelIcon('FileCode', <><path d="M5 3H15L19 7V21H5V3Z" /><path d="M15 3V7H19" /><path d="M10 12L8 14L10 16" /><path d="M14 12L16 14L14 16" /></>);
export const FileCheck2 = createSentinelIcon('FileCheck2', <><path d="M5 3H15L19 7V21H5V3Z" /><path d="M15 3V7H19" /><path d="M9 14L11 16L15.5 11.5" /></>);
export const FileSpreadsheet = createSentinelIcon('FileSpreadsheet', <><path d="M5 3H15L19 7V21H5V3Z" /><path d="M15 3V7H19" /><path d="M8 12H16M8 16H16M12 10V18" /></>);
export const FolderGit2 = createSentinelIcon('FolderGit2', <><path d="M3 5H9L11 7H21V19H3V5Z" /><path d="M10 12L12 14L10 16" /><path d="M14 14H16" /></>);
export const HardDrive = createSentinelIcon('HardDrive', <><path d="M4 13H20V19H4V13Z" /><path d="M4 13L6 5H18L20 13" /><path d="M15 16H17" /></>);
export const Network = createSentinelIcon('Network', <><path d="M9 3H15V8H9V3Z" /><path d="M3 16H9V21H3V16Z" /><path d="M15 16H21V21H15V16Z" /><path d="M12 8V12M6 16V12H18V16" /></>);
export const Radio = createSentinelIcon('Radio', <><path d="M12 10L14 12L12 14L10 12L12 10Z" /><path d="M7.5 7.5C5.5 9.5 5.5 14.5 7.5 16.5" /><path d="M16.5 7.5C18.5 9.5 18.5 14.5 16.5 16.5" /><path d="M4.5 4.5C1.5 8 1.5 16 4.5 19.5" /><path d="M19.5 4.5C22.5 8 22.5 16 19.5 19.5" /></>);
export const Rss = createSentinelIcon('Rss', <><path d="M5 18L6 19L5 20L4 19L5 18Z" /><path d="M4 11C9 11 13 15 13 20" /><path d="M4 4C12.8 4 20 11.2 20 20" /></>);
export const WifiOff = createSentinelIcon('WifiOff', <><path d="M4 4L20 20" /><path d="M4 9C6.5 7 9.2 6 12 6C14.8 6 17.5 7 20 9" /><path d="M7.5 13C9 11.8 10.5 11.2 12 11.2" /><path d="M12 18L13 19L12 20L11 19L12 18Z" /></>);
export const CloudOff = createSentinelIcon('CloudOff', <><path d="M4 4L20 20" /><path d="M17 18H6C4.3 18 3 16.7 3 15C3 13.5 4.1 12.2 5.6 12C5.9 9.2 8.2 7 11 7" /><path d="M15.5 8.5C17.8 9 19.5 11 19.5 13.5C19.5 14.3 19.3 15 19 15.6" /></>);
export const Crosshair = ThreatIntelIcon;
export const Hash = createSentinelIcon('Hash', <><path d="M4 9H20M4 15H20M10 3L8 21M16 3L14 21" /></>);
export const BarChart3 = createSentinelIcon('BarChart3', <><path d="M4 20H20" /><path d="M7 16V11" /><path d="M12 16V5" /><path d="M17 16V9" /></>);
export const Clock = createSentinelIcon('Clock', <><path d="M8 3H16L21 8V16L16 21H8L3 16V8L8 3Z" /><path d="M12 7V12L15.5 14" /></>);
export const Calendar = createSentinelIcon('Calendar', <><path d="M4 5H20V20H4V5Z" /><path d="M8 3V6M16 3V6M4 10H20" /></>);
export const History = createSentinelIcon('History', <><path d="M4 11A8 8 0 1 1 6.3 17.7" /><path d="M4 5V11H10" /><path d="M12 8V12L15 14" /></>);
export const Zap = createSentinelIcon('Zap', <path d="M13 2L4 14H11L10 22L20 10H13V2Z" />);
export const Flame = createSentinelIcon('Flame', <path d="M12 2L17 9L15 11L18 15C18 18.5 15.3 21 12 21C8.7 21 6 18.5 6 15C6 12 8 9 12 2Z" />);
export const Sparkles = createSentinelIcon('Sparkles', <><path d="M12 3L13.8 8.2L19 10L13.8 11.8L12 17L10.2 11.8L5 10L10.2 8.2L12 3Z" /><path d="M18 16L19 18L21 19L19 20L18 22L17 20L15 19L17 18L18 16Z" /></>);
export const Award = createSentinelIcon('Award', <><path d="M12 3L17 6V12L12 15L7 12V6L12 3Z" /><path d="M9 14L7 21L12 18.5L17 21L15 14" /></>);
export const Wrench = createSentinelIcon('Wrench', <><path d="M15 4C13 4 11.4 5.6 11.4 7.6C11.4 8.2 11.6 8.8 11.8 9.3L4.5 16.6L7.4 19.5L14.7 12.2C15.2 12.4 15.8 12.6 16.4 12.6C18.4 12.6 20 11 20 9L17 11L14 8L16 5C15.7 4.4 15.4 4 15 4Z" /></>);
export const Monitor = createSentinelIcon('Monitor', <><path d="M3 4H21V16H3V4Z" /><path d="M8 20H16M12 16V20" /></>);
export const Laptop = createSentinelIcon('Laptop', <><path d="M4 5H20V16H4V5Z" /><path d="M2 19H22" /></>);
export const Tablet = createSentinelIcon('Tablet', <><path d="M5 3H19V21H5V3Z" /><path d="M11 18H13" /></>);
export const Smartphone = createSentinelIcon('Smartphone', <><path d="M7 3H17V21H7V3Z" /><path d="M11 18H13" /></>);
export const ZoomIn = createSentinelIcon('ZoomIn', <><path d="M8 3H14L18 7V13L14 17H8L4 13V7L8 3Z" /><path d="M16 15L21 20" /><path d="M11 7V13" /><path d="M8 10H14" /></>);
export const ZoomOut = createSentinelIcon('ZoomOut', <><path d="M8 3H14L18 7V13L14 17H8L4 13V7L8 3Z" /><path d="M16 15L21 20" /><path d="M8 10H14" /></>);
