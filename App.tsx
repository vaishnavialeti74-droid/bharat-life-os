import { Component, useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  CloudRain,
  Crosshair,
  Compass,
  Database,
  Droplets,
  ExternalLink,
  FileText,
  Gauge,
  HeartPulse,
  Home,
  Info,
  Layers3,
  LifeBuoy,
  ListFilter,
  LocateFixed,
  LockKeyhole,
  Map,
  MapPin,
  Menu,
  MessageSquareText,
  Navigation,
  PackageCheck,
  PhoneCall,
  Radio,
  RefreshCw,
  Route,
  Search,
  Send,
  Settings2,
  Shield,
  Siren,
  Sparkles,
  Target,
  Truck,
  Users,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { InteractiveIndiaMap, getSearchLocations, type MapLayer, type MapMarker } from '@/components/InteractiveIndiaMap';
import { loadReliefRequests, saveReliefRequest, type ReliefRequestRecord } from '@/lib/reliefRequests';

type Page = 'command' | 'map' | 'intelligence' | 'alerts' | 'shelters' | 'emergency' | 'citizen' | 'volunteer' | 'admin';
type AlertLevel = 'critical' | 'high' | 'watch';
type FloodRisk = 'critical' | 'high' | 'moderate';

type Region = {
  id: string;
  name: string;
  short: string;
  risk: FloodRisk;
  rainfall: string;
  river: string;
  affected: string;
  x: number;
  y: number;
};

type FloodAlert = {
  id: number;
  level: AlertLevel;
  title: string;
  location: string;
  time: string;
  detail: string;
  acknowledged: boolean;
};

type Shelter = {
  id: number;
  name: string;
  city: string;
  distance: string;
  capacity: number;
  available: number;
  type: string;
  tags: string[];
};

type ReliefRequest = ReliefRequestRecord;

type DataMode = 'demo' | 'live';

type LiveSource = {
  id: string;
  name: string;
  kind: 'official_alerts' | 'flood_forecast' | 'weather_forecast';
  url: string;
  status: 'available' | 'unavailable';
  message: string;
  lastUpdated: string | null;
  recordCount: number | null;
};

type LiveAlert = {
  id: string;
  headline: string;
  description: string;
  area: string;
  severity: string;
  urgency: string;
  sent: string;
  link: string;
  latitude: number | null;
  longitude: number | null;
};

type LiveData = {
  generatedAt: string;
  sources: LiveSource[];
  alerts: LiveAlert[];
};

const regions: Region[] = [
  { id: 'assam', name: 'Assam & Northeast', short: 'AS', risk: 'critical', rainfall: '248 mm', river: 'Brahmaputra +2.4m', affected: '1.42M', x: 78, y: 37 },
  { id: 'bengal', name: 'West Bengal', short: 'WB', risk: 'high', rainfall: '182 mm', river: 'Ganga +1.1m', affected: '620K', x: 65, y: 57 },
  { id: 'bihar', name: 'North Bihar', short: 'BR', risk: 'high', rainfall: '164 mm', river: 'Kosi +1.8m', affected: '410K', x: 55, y: 51 },
  { id: 'odisha', name: 'Odisha Coast', short: 'OD', risk: 'moderate', rainfall: '121 mm', river: 'Mahanadi stable', affected: '86K', x: 62, y: 69 },
  { id: 'kerala', name: 'Kerala', short: 'KL', risk: 'moderate', rainfall: '96 mm', river: 'Periyar stable', affected: '41K', x: 32, y: 88 },
  { id: 'up', name: 'East Uttar Pradesh', short: 'UP', risk: 'high', rainfall: '149 mm', river: 'Ghaghara +0.7m', affected: '218K', x: 46, y: 44 },
];

const demoMapMarkers: MapMarker[] = [
  { id: 'flood-assam', kind: 'floods', latitude: 27.4728, longitude: 94.912, title: 'Brahmaputra danger mark', detail: 'Dibrugarh, Assam · 2.4m above danger level', risk: 'red' },
  { id: 'flood-bihar', kind: 'floods', latitude: 25.5941, longitude: 85.1376, title: 'Kosi embankment watch', detail: 'Supaul, Bihar · pressure anomaly simulated', risk: 'orange' },
  { id: 'flood-bengal', kind: 'floods', latitude: 26.7271, longitude: 88.3953, title: 'Flash flood probability', detail: 'Siliguri, West Bengal · 72% simulated probability', risk: 'yellow' },
  { id: 'flood-odisha', kind: 'floods', latitude: 20.2961, longitude: 85.8245, title: 'Mahanadi catchment watch', detail: 'Bhubaneswar, Odisha · monitoring zone', risk: 'yellow' },
  { id: 'rainfall-assam', kind: 'rainfall', latitude: 26.1445, longitude: 91.7362, title: 'Rainfall intensity cell', detail: 'Guwahati, Assam · 118mm / 24h simulated', risk: 'orange' },
  { id: 'rainfall-kerala', kind: 'rainfall', latitude: 9.9312, longitude: 76.2673, title: 'Monsoon rainfall cell', detail: 'Kochi, Kerala · 96mm / 24h simulated', risk: 'yellow' },
  { id: 'shelter-dibrugarh', kind: 'shelters', latitude: 27.472, longitude: 94.895, title: 'Dibrugarh University Relief Hub', detail: '682 spaces available · food and medical support' },
  { id: 'shelter-guwahati', kind: 'shelters', latitude: 26.16, longitude: 91.77, title: 'Guwahati Civic Centre', detail: '1,044 spaces available · power and transport' },
  { id: 'shelter-supaul', kind: 'shelters', latitude: 25.93, longitude: 86.6, title: 'Supaul Sports Complex', detail: '274 spaces available · food and medical support' },
  { id: 'emergency-dibrugarh', kind: 'emergency', latitude: 27.49, longitude: 94.92, title: 'Response unit R-42', detail: 'Boat and medical team · 2 min response estimate' },
  { id: 'emergency-siliguri', kind: 'emergency', latitude: 26.74, longitude: 88.43, title: 'Response unit WB-08', detail: 'Evacuation transport · 4 min response estimate' },
];

const initialAlerts: FloodAlert[] = [
  { id: 1, level: 'critical', title: 'Brahmaputra crossing danger mark', location: 'Dibrugarh, Assam', time: '8 min ago', detail: 'River is 2.4m above danger level. Immediate evacuation recommended for low-lying wards.', acknowledged: false },
  { id: 2, level: 'high', title: 'Kosi embankment pressure detected', location: 'Supaul, Bihar', time: '24 min ago', detail: 'AI model detects rising pressure at chainage 42. Response teams are on standby.', acknowledged: false },
  { id: 3, level: 'high', title: 'Urban flash flood probability rising', location: 'Siliguri, West Bengal', time: '41 min ago', detail: '72% probability in the next 6 hours based on rainfall and drainage telemetry.', acknowledged: true },
  { id: 4, level: 'watch', title: 'Mahanadi catchment watch', location: 'Cuttack, Odisha', time: '1 hr ago', detail: 'Moderate rainfall cluster moving east. Monitoring 18 gauges across the basin.', acknowledged: false },
];

const shelters: Shelter[] = [
  { id: 1, name: 'Dibrugarh University Relief Hub', city: 'Dibrugarh, Assam', distance: '2.4 km', capacity: 1200, available: 682, type: 'Relief hub', tags: ['Food', 'Medical', 'Child safe'] },
  { id: 2, name: 'Guwahati Civic Centre', city: 'Guwahati, Assam', distance: '5.8 km', capacity: 2400, available: 1044, type: 'Evacuation centre', tags: ['Power', 'Water', 'Transport'] },
  { id: 3, name: 'Supaul Sports Complex', city: 'Supaul, Bihar', distance: '8.1 km', capacity: 850, available: 274, type: 'Relief hub', tags: ['Food', 'Medical'] },
  { id: 4, name: 'North Bengal Convention Hall', city: 'Siliguri, West Bengal', distance: '12.6 km', capacity: 1800, available: 901, type: 'Evacuation centre', tags: ['Family rooms', 'Power'] },
  { id: 5, name: 'Cuttack Municipal School 4', city: 'Cuttack, Odisha', distance: '18.3 km', capacity: 460, available: 109, type: 'Community shelter', tags: ['Food', 'Pet friendly'] },
];

const initialRequests: ReliefRequest[] = [
  { id: 'REQ-2084', title: 'Drinking water for 14 families', location: 'Moran, Assam', status: 'In progress', updated: '12 min ago' },
  { id: 'REQ-2076', title: 'Medicine pickup — insulin', location: 'Sivasagar, Assam', status: 'Received', updated: '1 hr ago' },
  { id: 'REQ-2042', title: 'Boat assistance for elderly couple', location: 'Jorhat, Assam', status: 'Resolved', updated: 'Yesterday' },
];

const navGroups: { label: string; items: { id: Page; label: string; icon: typeof Map }[] }[] = [
  { label: 'Operations', items: [{ id: 'command', label: 'Command center', icon: Gauge }, { id: 'map', label: 'India flood map', icon: Map }, { id: 'intelligence', label: 'AI intelligence', icon: Bot }, { id: 'alerts', label: 'Disaster alerts', icon: Siren }, { id: 'shelters', label: 'Safe shelters', icon: LifeBuoy }] },
  { label: 'Response', items: [{ id: 'emergency', label: 'Emergency help', icon: PhoneCall }, { id: 'citizen', label: 'Citizen dashboard', icon: Home }, { id: 'volunteer', label: 'Volunteer dashboard', icon: Users }, { id: 'admin', label: 'Administrator', icon: Shield }] },
];

const pageTitles: Record<Page, { eyebrow: string; title: string; description: string }> = {
  command: { eyebrow: 'National response grid / overview', title: 'Command center', description: 'A live operational view of flood risk, response capacity and citizen safety.' },
  map: { eyebrow: 'Geospatial intelligence / India', title: 'India flood map', description: 'Explore simulated river telemetry, rainfall intensity and response zones.' },
  intelligence: { eyebrow: 'Bharat AI / predictive layer', title: 'Flood intelligence', description: 'Model-generated forecasts and explainable recommendations for the next 24 hours.' },
  alerts: { eyebrow: 'Signal desk / 04 active', title: 'Disaster alerts', description: 'Prioritised warnings from the national flood sensing network.' },
  shelters: { eyebrow: 'Life safety network / 1,247 online', title: 'Safe shelter finder', description: 'Locate open relief hubs, evacuation centres and verified community shelters.' },
  emergency: { eyebrow: 'Rapid response / priority channel', title: 'Emergency help', description: 'Reach the right response service without navigating a maze.' },
  citizen: { eyebrow: 'Citizen layer / demo profile', title: 'Citizen dashboard', description: 'Request help, follow relief operations and keep your household visible to responders.' },
  volunteer: { eyebrow: 'Human response network / 8,420 active', title: 'Volunteer dashboard', description: 'Turn your availability, skills and location into meaningful action.' },
  admin: { eyebrow: 'Control layer / restricted demo', title: 'Administrator dashboard', description: 'Coordinate teams, resources and district-level response performance.' },
};

function severityToRisk(severity: string): 'green' | 'yellow' | 'orange' | 'red' {
  const normalized = severity.trim().toLowerCase();
  if (normalized.includes('extreme') || normalized.includes('severe')) return 'red';
  if (normalized.includes('moderate')) return 'orange';
  if (normalized.includes('minor')) return 'yellow';
  return 'yellow';
}

type ErrorBoundaryState = { message: string | null };

class PageErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { message: null };
  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { message: error instanceof Error ? error.message : 'An unexpected rendering error occurred.' };
  }
  render(): JSX.Element {
    if (this.state.message) {
      return <div className="page-error-fallback glass-card" role="alert"><div className="map-note-icon"><AlertTriangle size={18} /></div><div><h3>This page hit a rendering problem</h3><p>{this.state.message}</p><p>The rest of BHARAT LIFE OS keeps working. Use the sidebar to go back to another page.</p></div><button className="primary-button" type="button" onClick={() => this.setState({ message: null })}>Try again</button></div>;
    }
    return this.props.children as JSX.Element;
  }
}

function riskLabel(risk: FloodRisk): string {
  return risk.charAt(0).toUpperCase() + risk.slice(1);
}

function levelLabel(level: AlertLevel): string {
  return level === 'watch' ? 'Watch' : level.charAt(0).toUpperCase() + level.slice(1);
}

function PageHeader({ page, action }: { page: Page; action?: ReactNode }): JSX.Element {
  const copy = pageTitles[page];
  return <div className="page-header"><div><div className="eyebrow"><span className="pulse-dot" />{copy.eyebrow}</div><h1>{copy.title}</h1><p>{copy.description}</p></div>{action && <div className="page-header-action">{action}</div>}</div>;
}

function MetricCard({ label, value, note, icon: Icon, trend, tone = 'blue' }: { label: string; value: string; note: string; icon: typeof Activity; trend?: 'up' | 'down'; tone?: string }): JSX.Element {
  return <div className={`metric-card tone-${tone}`}><div className="metric-card-top"><span>{label}</span><span className="metric-icon"><Icon size={16} /></span></div><strong>{value}</strong><div className="metric-note">{trend && (trend === 'up' ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />)}{note}</div></div>;
}

function FloodMap({ selectedRegion, onSelect, compact = false }: { selectedRegion: Region; onSelect: (region: Region) => void; compact?: boolean }): JSX.Element {
  const [activeTool, setActiveTool] = useState<'risk' | 'rain' | 'rivers'>('risk');
  return <div className={`flood-map ${compact ? 'compact-map' : ''}`}><div className="map-scanline" /><div className="map-grid" /><div className="map-toolbar"><div className="map-live"><span className="pulse-dot" />LIVE SIMULATION</div><div className="map-toolbar-actions"><button className={`map-tool ${activeTool === 'risk' ? 'active' : ''}`} type="button" onClick={() => setActiveTool('risk')}><Layers3 size={14} />Risk</button><button className={`map-tool ${activeTool === 'rain' ? 'active' : ''}`} type="button" onClick={() => setActiveTool('rain')}><CloudRain size={14} />Rain</button><button className={`map-tool ${activeTool === 'rivers' ? 'active' : ''}`} type="button" onClick={() => setActiveTool('rivers')}><Waves size={14} />Rivers</button></div></div><svg className="india-map-svg" viewBox="0 0 100 100" aria-label="Simulated India flood risk map" role="img"><path className="india-outline" d="M34 7 L44 12 48 20 57 23 62 31 74 34 81 43 75 49 79 57 69 60 65 69 59 73 56 82 49 92 42 84 36 73 29 67 28 57 20 53 24 43 21 33 28 25 28 17Z" /><path className="india-river" d="M29 27 C39 33 46 39 55 42 S69 45 78 51" /><path className="india-river secondary" d="M43 16 C46 29 51 40 54 52 S56 67 49 87" />{regions.map((region) => <g className={`region-marker ${selectedRegion.id === region.id ? 'selected' : ''} risk-${region.risk}`} key={region.id} onClick={() => onSelect(region)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onSelect(region); }}><circle cx={region.x} cy={region.y} r={selectedRegion.id === region.id ? 3.2 : 2.4} /><circle className="marker-ring" cx={region.x} cy={region.y} r={selectedRegion.id === region.id ? 6 : 4.6} /><text x={region.x + 3.5} y={region.y + 1.2}>{region.short}</text></g>)}</svg><div className="map-legend"><span><i className="legend-dot critical" />Critical</span><span><i className="legend-dot high" />High</span><span><i className="legend-dot moderate" />Moderate</span></div><div className="map-coordinates"><Crosshair size={12} /> 26.2006° N / 92.9376° E</div>{compact && <div className="map-selected-mini"><span className={`risk-badge ${selectedRegion.risk}`}>{riskLabel(selectedRegion.risk)} risk</span><strong>{selectedRegion.name}</strong><span>{selectedRegion.affected} people in monitored zones</span></div>}</div>;
}

function TrendChart(): JSX.Element {
  return <div className="trend-chart"><div className="chart-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><svg viewBox="0 0 520 180" preserveAspectRatio="none" role="img" aria-label="Response readiness trend"><defs><linearGradient id="areaGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#25d9ff" stopOpacity=".24" /><stop offset="100%" stopColor="#25d9ff" stopOpacity="0" /></linearGradient></defs>{[18, 54, 90, 126, 162].map((y) => <line className="chart-line-grid" key={y} x1="0" x2="520" y1={y} y2={y} />)}<polygon className="chart-area-fill" points="0,132 52,120 104,124 156,94 208,102 260,69 312,78 364,52 416,60 468,28 520,38 520,180 0,180" /><polyline className="chart-main-line" points="0,132 52,120 104,124 156,94 208,102 260,69 312,78 364,52 416,60 468,28 520,38" />{[[0, 132], [104, 124], [208, 102], [312, 78], [416, 60], [520, 38]].map(([x, y]) => <circle className="chart-node" key={x} cx={x} cy={y} r="3.5" />)}</svg><div className="chart-x-labels"><span>06:00</span><span>10:00</span><span>14:00</span><span>18:00</span><span>22:00</span><span>Now</span></div></div>;
}

function AlertRow({ alert, onAcknowledge }: { alert: FloodAlert; onAcknowledge: (id: number) => void }): JSX.Element {
  return <div className={`alert-row ${alert.acknowledged ? 'acknowledged' : ''}`}><div className={`alert-severity ${alert.level}`}><AlertTriangle size={15} /></div><div className="alert-row-content"><div className="alert-row-top"><span className={`level-text ${alert.level}`}>{levelLabel(alert.level)} priority</span><span className="alert-time">{alert.time}</span></div><strong>{alert.title}</strong><span>{alert.location} · {alert.detail}</span></div>{alert.acknowledged ? <span className="acknowledged-label"><Check size={14} />Acknowledged</span> : <button className="small-action" type="button" onClick={() => onAcknowledge(alert.id)}>Acknowledge</button>}</div>;
}

function CommandCenter({ selectedRegion, onSelectRegion, alerts, onAcknowledge, onPage, showToast }: { selectedRegion: Region; onSelectRegion: (region: Region) => void; alerts: FloodAlert[]; onAcknowledge: (id: number) => void; onPage: (page: Page) => void; showToast: (message: string) => void }): JSX.Element {
  return <><PageHeader page="command" action={<><button className="ghost-button" type="button" onClick={() => showToast('Demo briefing exported to the response room')}><FileText size={15} />Export briefing</button><button className="primary-button" type="button" onClick={() => onPage('map')}><Map size={15} />Open live map</button></>} /><div className="status-banner"><div className="status-banner-icon"><Radio size={18} /></div><div><strong>National monsoon protocol active</strong><span>Telemetry synced across 14 states · Last model refresh 2 min ago</span></div><span className="status-banner-time"><RefreshCw size={13} />Auto-refresh 00:48</span></div><div className="metrics-grid"><MetricCard label="People in monitored zones" value="2.81M" note="+8.6% from yesterday" trend="up" icon={Users} tone="blue" /><MetricCard label="Critical risk districts" value="18" note="4 require immediate action" icon={AlertOctagon} tone="red" /><MetricCard label="Shelter capacity online" value="78.4K" note="92% readiness" trend="up" icon={LifeBuoy} tone="cyan" /><MetricCard label="Response readiness" value="86%" note="+4.2% in last 6 hours" trend="up" icon={Gauge} tone="purple" /></div><div className="command-grid"><section className="glass-card map-card"><div className="card-heading"><div><div className="card-kicker"><MapPin size={13} />Live geospatial layer</div><h2>India flood risk map</h2><p>Simulated network view · 2,418 active sensors</p></div><button className="icon-button" type="button" onClick={() => showToast('Map data refreshed from demo telemetry')} aria-label="Refresh map"><RefreshCw size={16} /></button></div><FloodMap selectedRegion={selectedRegion} onSelect={onSelectRegion} compact /><button className="card-footer-link" type="button" onClick={() => onPage('map')}>Explore all districts <ChevronRight size={14} /></button></section><section className="glass-card intelligence-card"><div className="card-heading"><div><div className="card-kicker purple"><Bot size={13} />Bharat AI / insight stream</div><h2>What needs attention?</h2><p>Explainable recommendations from the last model run</p></div><span className="ai-orb"><Sparkles size={15} /></span></div><div className="ai-primary-insight"><span className="insight-label">Priority signal 01</span><strong>Evacuate low-lying zones near the Brahmaputra before 18:00.</strong><p>Rainfall cells over Arunachal are tracking south-east. Model confidence <b>91%</b> based on 18 data sources.</p><button className="text-action" type="button" onClick={() => onPage('intelligence')}>Open full intelligence <ArrowUpRight size={14} /></button></div><div className="ai-mini-list"><div><span className="mini-index">02</span><span><strong>Kosi pressure anomaly</strong><small>Potential embankment stress · 6h window</small></span><span className="confidence">87%</span></div><div><span className="mini-index">03</span><span><strong>Siliguri drainage risk</strong><small>Flash flooding probable · 4h window</small></span><span className="confidence">72%</span></div></div></section></div><div className="command-grid lower"><section className="glass-card alert-card"><div className="card-heading"><div><div className="card-kicker red"><Siren size={13} />Live response feed</div><h2>Priority alerts</h2></div><button className="text-action" type="button" onClick={() => onPage('alerts')}>View all <ChevronRight size={14} /></button></div><div className="alert-list">{alerts.slice(0, 3).map((alert) => <AlertRow alert={alert} key={alert.id} onAcknowledge={onAcknowledge} />)}</div></section><section className="glass-card readiness-card"><div className="card-heading"><div><div className="card-kicker cyan"><Activity size={13} />Network performance</div><h2>Response readiness</h2><p>Last 24 hours · national average</p></div><span className="chart-metric">86<span>%</span></span></div><TrendChart /></section></div><div className="quick-actions"><button type="button" onClick={() => onPage('emergency')}><PhoneCall size={16} /><span><strong>Emergency help</strong><small>Reach rapid response</small></span><ChevronRight size={14} /></button><button type="button" onClick={() => onPage('shelters')}><LifeBuoy size={16} /><span><strong>Find safe shelter</strong><small>1,247 centres online</small></span><ChevronRight size={14} /></button><button type="button" onClick={() => onPage('volunteer')}><Users size={16} /><span><strong>Join response</strong><small>8,420 volunteers active</small></span><ChevronRight size={14} /></button></div></>;
}

function MapPage({ selectedRegion, showToast, dataMode, onDataModeChange, liveData, liveLoading, liveError, onRefreshLiveData, mapMarkers, layers, onToggleLayer, searchQuery, onSearchChange }: { selectedRegion: Region; showToast: (message: string) => void; dataMode: DataMode; onDataModeChange: (mode: DataMode) => void; liveData: LiveData | null; liveLoading: boolean; liveError: string; onRefreshLiveData: () => void; mapMarkers: MapMarker[]; layers: Record<MapLayer, boolean>; onToggleLayer: (layer: MapLayer) => void; searchQuery: string; onSearchChange: (query: string) => void }): JSX.Element {
  const suggestions = getSearchLocations(searchQuery);
  const officialSources = liveData?.sources ?? [
    { id: 'sachet', name: 'NDMA SACHET', kind: 'official_alerts' as const, url: 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml', status: 'unavailable' as const, message: 'Live mode has not been started.', lastUpdated: null, recordCount: 0 },
    { id: 'cwc', name: 'CWC FloodWatch', kind: 'flood_forecast' as const, url: 'https://ffs.india-water.gov.in', status: 'unavailable' as const, message: 'Live mode has not been started.', lastUpdated: null, recordCount: null },
    { id: 'imd', name: 'India Meteorological Department', kind: 'weather_forecast' as const, url: 'https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php', status: 'unavailable' as const, message: 'Live mode has not been started.', lastUpdated: null, recordCount: null },
  ];
  const layerOptions: { id: MapLayer; label: string; icon: typeof Waves; tone: string }[] = [{ id: 'floods', label: 'Flood risk', icon: Waves, tone: 'red' }, { id: 'rainfall', label: 'Rainfall', icon: CloudRain, tone: 'purple' }, { id: 'shelters', label: 'Safe shelters', icon: LifeBuoy, tone: 'cyan' }, { id: 'emergency', label: 'Emergency units', icon: Siren, tone: 'red' }];
  return <><PageHeader page="map" action={<><div className="mode-switch"><button className={dataMode === 'demo' ? 'active demo' : ''} type="button" onClick={() => onDataModeChange('demo')}>DEMO MODE</button><button className={dataMode === 'live' ? 'active live' : ''} type="button" onClick={() => onDataModeChange('live')}>LIVE DATA</button></div><button className="ghost-button" type="button" onClick={onRefreshLiveData} disabled={liveLoading}><RefreshCw size={15} className={liveLoading ? 'spin-icon' : ''} />{liveLoading ? 'Checking sources' : 'Refresh sources'}</button></>} /><div className={`data-mode-banner ${dataMode}`}><div className="data-mode-icon">{dataMode === 'live' ? <Radio size={17} /> : <Sparkles size={17} />}</div><div><strong>{dataMode === 'live' ? 'LIVE DATA MODE · official source gateway' : 'DEMO MODE · simulated layers only'}</strong><span>{dataMode === 'live' ? 'Official alerts and source status are shown separately from demo shelter and response layers.' : 'Flood markers, rainfall cells and response locations are simulated and never represent actual disasters.'}</span></div><span className="data-mode-updated">{dataMode === 'live' ? (liveData ? `Last checked ${new Date(liveData.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Awaiting source check') : 'No live requests'}</span></div><div className="map-page-grid"><section className="glass-card full-map-card"><div className="map-page-toolbar"><div className="map-tabs"><span className="map-tab-heading"><Map size={14} />Interactive India GIS</span>{layerOptions.map((layer) => { const Icon = layer.icon; return <button className={layers[layer.id] ? `active ${layer.tone}` : ''} type="button" key={layer.id} onClick={() => onToggleLayer(layer.id)}><Icon size={14} />{layer.label}</button>; })}</div><div className="map-simulation-label">{dataMode === 'live' ? <><span className="pulse-dot" />OFFICIAL FEED STATUS</> : <><span className="pulse-dot amber" />SIMULATION DATA</>}</div></div><div className="map-search-wrap"><label className="map-search"><Search size={16} /><input value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search an Indian city or state…" aria-label="Search an Indian city or state" />{searchQuery && <button type="button" onClick={() => onSearchChange('')} aria-label="Clear map search"><X size={14} /></button>}</label>{suggestions.length > 0 && <div className="map-search-results">{suggestions.map((suggestion) => <button type="button" key={suggestion.label} onClick={() => onSearchChange(suggestion.label)}><MapPin size={13} /><span><strong>{suggestion.label}</strong><small>{suggestion.detail}</small></span><ChevronRight size={13} /></button>)}</div>}</div><InteractiveIndiaMap markers={mapMarkers} layers={layers} searchQuery={searchQuery} onMarkerSelect={(marker) => showToast(`${marker.title} · ${marker.official ? 'Official source marker' : 'Demo marker only'}`)} /><div className="map-bottom-meta"><span><Compass size={13} />Zoom and pan the India map · cities, rivers and OSM geography</span><span>{mapMarkers.filter((marker) => marker.kind !== 'city').length} visible overlay locations</span></div></section><aside className="glass-card region-dossier"><div className="card-kicker"><Target size={13} />Selected demo region dossier</div><div className="dossier-title"><div><h2>{selectedRegion.name}</h2><p>District cluster · {selectedRegion.short}</p></div><span className={`risk-badge ${selectedRegion.risk}`}>{riskLabel(selectedRegion.risk)} risk</span></div><div className="dossier-stats"><div><span>Rainfall / 24h</span><strong>{selectedRegion.rainfall}</strong></div><div><span>People exposed</span><strong>{selectedRegion.affected}</strong></div><div><span>River status</span><strong>{selectedRegion.river}</strong></div></div><div className="dossier-section"><span className="section-label">AI recommendation</span><div className="recommendation"><Bot size={16} /><p>{selectedRegion.risk === 'critical' ? 'Open evacuation corridors now. Prioritise households within 2 km of the river.' : selectedRegion.risk === 'high' ? 'Stage boats and medical kits near low-lying wards. Review again in 90 minutes.' : 'Maintain watch coverage and keep community shelters on standby.'}</p></div></div><div className="dossier-section"><span className="section-label">Response coverage</span><div className="coverage-bar"><span style={{ width: selectedRegion.risk === 'critical' ? '64%' : selectedRegion.risk === 'high' ? '78%' : '92%' }} /></div><div className="coverage-meta"><span>Units ready</span><strong>{selectedRegion.risk === 'critical' ? '64%' : selectedRegion.risk === 'high' ? '78%' : '92%'}</strong></div></div><button className="primary-button wide" type="button" onClick={() => showToast(`Dispatch briefing opened for ${selectedRegion.name}`)}><Radio size={15} />Open region command</button></aside></div><div className="map-source-strip"><div className="source-strip-heading"><div><div className="card-kicker"><Database size={13} />Data provenance</div><h2>{dataMode === 'live' ? 'Official source health' : 'Live sources available when you switch modes'}</h2></div>{dataMode === 'live' && <button className="text-action" type="button" onClick={onRefreshLiveData}><RefreshCw size={13} />Check again</button>}</div><div className="source-cards">{officialSources.map((source) => <div className={`source-card ${source.status}`} key={source.id}><div className="source-card-top"><span className={`source-status-dot ${source.status}`} /><strong>{source.name}</strong><span>{source.status === 'available' ? 'Reachable' : 'Unavailable'}</span></div><p>{source.message}</p><div className="source-card-bottom"><span>{source.lastUpdated ? `Updated ${new Date(source.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }` : 'No live timestamp'}</span><a href={source.url} target="_blank" rel="noreferrer">Official portal <ExternalLink size={11} /></a></div></div>)}</div>{liveError && <div className="live-error"><AlertTriangle size={14} /><span>{liveError}</span></div>}{dataMode === 'live' && liveData && liveData.alerts.length === 0 && <div className="live-empty"><Info size={14} /><span>No structured official SACHET alerts were returned for this check. Demo flood markers remain hidden in LIVE DATA MODE.</span></div>}</div><div className="map-note-card glass-card"><div className="map-note-icon"><Info size={18} /></div><div><h3>Data safety boundary</h3><p>Official alerts are displayed only when returned by the source gateway. Demo markers are explicitly labelled and are never presented as real disasters.</p></div></div></>;
}

function IntelligencePage({ showToast }: { showToast: (message: string) => void }): JSX.Element {
  const [question, setQuestion] = useState('');
  const [submittedQuestion, setSubmittedQuestion] = useState('');
  const submitQuestion = (event: FormEvent<HTMLFormElement>): void => { event.preventDefault(); setSubmittedQuestion(question || 'What should response teams prioritise next?'); setQuestion(''); };
  return <><PageHeader page="intelligence" action={<button className="ghost-button" type="button" onClick={() => showToast('Forecast recalculated with demo data')}><RefreshCw size={15} />Run model refresh</button>} /><div className="ai-command-bar"><div className="ai-command-icon"><Bot size={20} /></div><form onSubmit={submitQuestion}><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask Bharat AI about flood risk, shelters or response capacity…" /><button className="primary-button" type="submit"><Send size={15} />Ask intelligence</button></form></div>{submittedQuestion && <div className="ai-answer"><div className="ai-answer-mark"><Sparkles size={15} /></div><div><span className="section-label">Bharat AI response · now</span><strong>For “{submittedQuestion}”</strong><p>Prioritise the Brahmaputra basin first. Three districts show converging signals: rising gauges, saturated soil and limited night-time shelter capacity. Move boat teams north-east before the next rainfall cell arrives.</p><div className="answer-tags"><span>91% confidence</span><span>3 districts</span><span>6 hour window</span></div></div></div>}<div className="ai-overview-grid"><div className="glass-card model-health"><div className="card-heading"><div><div className="card-kicker purple"><Activity size={13} />Model health</div><h2>Prediction confidence</h2><p>Across 18 active flood zones</p></div><span className="model-score">91.4</span></div><div className="confidence-ring"><div><strong>91%</strong><span>confidence</span></div></div><div className="model-facts"><span><i className="fact-dot cyan" />River telemetry <b>98%</b></span><span><i className="fact-dot blue" />Rainfall forecast <b>89%</b></span><span><i className="fact-dot purple" />Population data <b>94%</b></span></div></div><div className="glass-card forecast-card"><div className="card-heading"><div><div className="card-kicker cyan"><CloudRain size={13} />Forecast window</div><h2>Next 24 hours</h2><p>Aggregated rainfall intensity</p></div><span className="forecast-total">+38<span>mm</span></span></div><div className="forecast-bars">{[32, 48, 38, 72, 58, 84, 66, 51, 43, 35, 27, 22].map((height, index) => <div className="forecast-bar-wrap" key={index}><div className={`forecast-bar ${height > 70 ? 'hot' : ''}`} style={{ height: `${height}%` }} /><span>{index + 6}h</span></div>)}</div></div></div><div className="insight-grid"><div className="glass-card"><div className="card-heading"><div><div className="card-kicker red"><Zap size={13} />Priority recommendations</div><h2>Action queue</h2></div><span className="count-badge">03</span></div><div className="recommendation-list"><div className="recommendation-item"><span className="rec-number">01</span><div><strong>Pre-position medical kits</strong><p>Move 14 kits to Assam east bank shelters before 16:00.</p></div><span className="rec-confidence">94%</span></div><div className="recommendation-item"><span className="rec-number">02</span><div><strong>Open night transport corridor</strong><p>Keep NH-37 clear between Dibrugarh and Tinsukia.</p></div><span className="rec-confidence">88%</span></div><div className="recommendation-item"><span className="rec-number">03</span><div><strong>Broadcast Kosi preparedness notice</strong><p>Reach 186K residents before embankment risk increases.</p></div><span className="rec-confidence">83%</span></div></div></div><div className="glass-card signals-card"><div className="card-heading"><div><div className="card-kicker"><Radio size={13} />Signal sources</div><h2>Network pulse</h2></div></div><div className="signal-meter"><span>River sensors</span><div><span style={{ width: '87%' }} /></div><b>87%</b></div><div className="signal-meter"><span>Satellite weather</span><div><span style={{ width: '94%' }} /></div><b>94%</b></div><div className="signal-meter"><span>Citizen reports</span><div><span style={{ width: '68%' }} /></div><b>68%</b></div><div className="signal-meter"><span>Relief capacity</span><div><span style={{ width: '76%' }} /></div><b>76%</b></div><button className="card-footer-link" type="button" onClick={() => showToast('Source network diagnostics opened')}>View source diagnostics <ChevronRight size={14} /></button></div></div></>;
}

function AlertsPage({ alerts, onAcknowledge, showToast }: { alerts: FloodAlert[]; onAcknowledge: (id: number) => void; showToast: (message: string) => void }): JSX.Element {
  const [filter, setFilter] = useState<'all' | AlertLevel | 'unread'>('all');
  const visibleAlerts = alerts.filter((alert) => filter === 'all' || (filter === 'unread' ? !alert.acknowledged : alert.level === filter));
  return <><PageHeader page="alerts" action={<button className="primary-button" type="button" onClick={() => showToast('Demo broadcast sent to response coordinators')}><Send size={15} />Broadcast update</button>} /><div className="alert-summary-row"><div><span className="summary-number critical">02</span><span>critical / high priority</span></div><div><span className="summary-number">04</span><span>active alerts</span></div><div><span className="summary-number cyan">12</span><span>districts monitoring</span></div><div className="alert-auto"><Radio size={14} /> Auto-triage enabled</div></div><div className="section-toolbar"><div className="filter-pills"><button className={filter === 'all' ? 'active' : ''} type="button" onClick={() => setFilter('all')}>All alerts <span>04</span></button><button className={filter === 'unread' ? 'active' : ''} type="button" onClick={() => setFilter('unread')}>Unacknowledged <span>03</span></button><button className={filter === 'critical' ? 'active' : ''} type="button" onClick={() => setFilter('critical')}>Critical <span>01</span></button><button className={filter === 'high' ? 'active' : ''} type="button" onClick={() => setFilter('high')}>High <span>02</span></button></div><button className="ghost-button" type="button" onClick={() => showToast('Alert feed refreshed')}><RefreshCw size={14} />Refresh feed</button></div><div className="alerts-page-list">{visibleAlerts.map((alert) => <div className="glass-card alert-detail-card" key={alert.id}><div className={`alert-detail-icon ${alert.level}`}><AlertTriangle size={20} /></div><div className="alert-detail-main"><div className="alert-row-top"><span className={`level-text ${alert.level}`}>{levelLabel(alert.level)} priority</span><span className="alert-time">{alert.time}</span></div><h2>{alert.title}</h2><p><MapPin size={13} />{alert.location}</p><div className="alert-detail-copy">{alert.detail}</div><div className="alert-detail-tags"><span><Database size={12} />Telemetry verified</span><span><Bot size={12} />AI confidence {alert.level === 'critical' ? '91%' : alert.level === 'high' ? '87%' : '76%'}</span></div></div><div className="alert-detail-action">{alert.acknowledged ? <div className="acknowledged-large"><CheckCircle2 size={19} /><strong>Acknowledged</strong><span>Response teams notified</span></div> : <><button className="primary-button" type="button" onClick={() => onAcknowledge(alert.id)}><Check size={15} />Acknowledge alert</button><button className="text-action" type="button" onClick={() => showToast(`Response map centered on ${alert.location}`)}><MapPin size={14} />Center on map</button></>}</div></div>)}</div></>;
}

function SheltersPage({ showToast }: { showToast: (message: string) => void }): JSX.Element {
  const [search, setSearch] = useState('');
  const [reserved, setReserved] = useState<number[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const allTags = Array.from(new Set(shelters.flatMap((shelter) => shelter.tags)));
  const filteredShelters = shelters.filter((shelter) => {
    const matchesSearch = `${shelter.name} ${shelter.city}`.toLowerCase().includes(search.toLowerCase());
    const matchesTags = activeTags.length === 0 || activeTags.every((tag) => shelter.tags.includes(tag));
    return matchesSearch && matchesTags;
  });
  const reserve = (shelter: Shelter): void => { setReserved((current) => current.includes(shelter.id) ? current : [...current, shelter.id]); showToast(`Spot request sent to ${shelter.name}`); };
  return <><PageHeader page="shelters" action={<button className="primary-button" type="button" onClick={() => showToast('Location access simulated — showing Assam cluster')}><LocateFixed size={15} />Use my location</button>} /><div className="shelter-topline"><div className="location-chip"><MapPin size={14} /><span>Showing shelters near</span><strong>Assam cluster</strong><ChevronDown size={14} /></div><div className="shelter-stats"><span><b>1,247</b> centres online</span><span><b>78.4K</b> spaces open</span></div></div><div className="shelter-page-grid"><div className="shelter-list-column"><div className="search-filter-row"><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by city or shelter…" /></label><button className={`filter-button ${showFilters ? 'active' : ''}`} type="button" onClick={() => setShowFilters((current) => !current)}><ListFilter size={15} />Filters</button></div>{showFilters && <div className="filter-tag-row">{allTags.map((tag) => <button key={tag} type="button" className={activeTags.includes(tag) ? 'active' : ''} onClick={() => setActiveTags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])}>{tag}</button>)}</div>}{filteredShelters.map((shelter) => <div className="glass-card shelter-card" key={shelter.id}><div className="shelter-card-icon"><Building2 size={19} /></div><div className="shelter-main"><div className="shelter-title-row"><div><h2>{shelter.name}</h2><p><MapPin size={12} />{shelter.city} · {shelter.distance}</p></div><span className="open-label"><span />Open</span></div><div className="capacity-row"><div><span>Available capacity</span><strong>{shelter.available.toLocaleString()} <small>/ {shelter.capacity.toLocaleString()}</small></strong></div><div className="capacity-bar"><span style={{ width: `${Math.round((shelter.available / shelter.capacity) * 100)}%` }} /></div></div><div className="shelter-bottom-row"><div className="shelter-tags">{shelter.tags.map((tag) => <span key={tag}>{tag}</span>)}</div><button className={reserved.includes(shelter.id) ? 'small-action reserved' : 'small-action'} type="button" onClick={() => reserve(shelter)}>{reserved.includes(shelter.id) ? <><Check size={13} />Request sent</> : 'Reserve a spot'}</button></div></div></div>)}{filteredShelters.length === 0 && <div className="shelter-empty-state">No shelters match your search or filters.</div>}</div><div className="glass-card shelter-map-preview"><div className="card-heading"><div><div className="card-kicker"><Navigation size={13} />Nearby network</div><h2>Open shelter map</h2></div><span className="map-count">24 shown</span></div><div className="shelter-mini-map"><div className="map-grid" /><div className="mini-road road-a" /><div className="mini-road road-b" />{[ [28, 33], [43, 60], [63, 38], [74, 67], [57, 78], [33, 72] ].map(([left, top], index) => <button className={`shelter-pin ${index === 0 ? 'selected' : ''}`} style={{ left: `${left}%`, top: `${top}%` }} type="button" key={index} onClick={() => showToast(`Shelter ${index + 1} selected on map`)}><LifeBuoy size={13} /></button>)}</div><div className="selected-shelter"><span className="open-label"><span />Closest open</span><strong>Dibrugarh University Relief Hub</strong><span>2.4 km away · 682 spaces</span><button className="card-footer-link" type="button" onClick={() => showToast('Directions opened in demo navigation')}><Route size={14} />Get directions</button></div></div></div></>;
}

function EmergencyPage({ showToast }: { showToast: (message: string) => void }): JSX.Element {
  const [sosActive, setSosActive] = useState(false);
  return <><PageHeader page="emergency" action={<div className="secure-chip"><LockKeyhole size={13} />Encrypted demo channel</div>} /><div className="emergency-hero glass-card"><div className="emergency-radar"><div className="radar-ring ring-one" /><div className="radar-ring ring-two" /><div className="radar-ring ring-three" /><div className="radar-sweep" /><div className="radar-core"><Siren size={28} /></div></div><div className="emergency-hero-copy"><div className="card-kicker red"><AlertOctagon size={13} />Immediate response</div><h2>{sosActive ? 'Your SOS is active' : 'Need urgent help?'}</h2><p>{sosActive ? 'Demo dispatch has received your location. A response coordinator will contact you shortly.' : 'Use the priority channel for life-threatening situations. For non-urgent needs, request relief from your citizen dashboard.'}</p>{sosActive ? <div className="sos-active-state"><CheckCircle2 size={17} /><span><strong>Response request SOS-7742 created</strong><small>Estimated contact time: 4 minutes</small></span><button className="ghost-button" type="button" onClick={() => { setSosActive(false); showToast('SOS request cancelled in demo mode'); }}>Cancel request</button></div> : <button className="sos-button" type="button" onClick={() => setSosActive(true)}><Siren size={20} /><span>Activate emergency SOS</span><small>For immediate danger only</small></button>}</div></div><div className="emergency-options"><div className="glass-card emergency-option critical-option"><div className="emergency-option-icon"><PhoneCall size={19} /></div><div><h2>Call emergency services</h2><p>Connect to national disaster response, police and ambulance support.</p><div className="emergency-numbers"><button type="button" onClick={() => showToast('Calling 112 in demo mode')}><strong>112</strong><span>All emergencies</span></button><button type="button" onClick={() => showToast('Calling NDRF 011-24363260 in demo mode')}><strong>011-2436</strong><span>NDRF control room</span></button></div></div></div><div className="glass-card emergency-option"><div className="emergency-option-icon cyan"><MessageSquareText size={19} /></div><div><h2>Report a flood situation</h2><p>Share a verified location, photo or urgent need with response teams.</p><button className="text-action" type="button" onClick={() => showToast('Situation report composer opened')}>Start situation report <ChevronRight size={14} /></button></div></div><div className="glass-card emergency-option"><div className="emergency-option-icon purple"><LifeBuoy size={19} /></div><div><h2>Find immediate shelter</h2><p>See the closest verified shelter with capacity and accessibility information.</p><button className="text-action" type="button" onClick={() => showToast('Shelter finder opened')} >Open shelter finder <ChevronRight size={14} /></button></div></div></div><div className="safety-strip"><Shield size={16} /><span>Stay safe: move to higher ground, avoid moving water and follow official evacuation instructions.</span><button type="button" onClick={() => showToast('Safety checklist opened')}>View safety checklist <ChevronRight size={14} /></button></div></>;
}

function ReliefRequestModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (title: string) => void }): JSX.Element {
  const [title, setTitle] = useState('');
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="modal glass-card" role="dialog" aria-modal="true" aria-labelledby="relief-title"><div className="modal-heading"><div><div className="card-kicker cyan"><LifeBuoy size={13} />Citizen relief channel</div><h2 id="relief-title">Request help</h2><p>Share the most important need for your household.</p></div><button className="icon-button" type="button" onClick={onClose} aria-label="Close"><X size={17} /></button></div><form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSubmit(title || 'Household relief request'); }}><div className="field"><label htmlFor="request-type">What do you need?</label><select id="request-type"><option>Drinking water</option><option>Food supplies</option><option>Medicine</option><option>Evacuation assistance</option><option>Power or charging</option></select></div><div className="field"><label htmlFor="request-note">Short description</label><textarea id="request-note" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Tell response teams what would help most…" required /></div><div className="field"><label htmlFor="request-location">Location</label><input id="request-location" defaultValue="Moran, Assam" /></div><div className="modal-actions"><button className="ghost-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit"><Send size={15} />Submit request</button></div></form></div></div>;
}

function CitizenPage({ requests, onRequest, showToast, storageNote }: { requests: ReliefRequest[]; onRequest: () => void; showToast: (message: string) => void; storageNote: string }): JSX.Element {
  return <><PageHeader page="citizen" action={<button className="primary-button" type="button" onClick={onRequest}><PlusIcon />Request relief</button>} /><div className="citizen-welcome glass-card"><div className="citizen-avatar">AR</div><div><div className="card-kicker cyan"><Shield size={13} />Verified citizen profile</div><h2>Hello, Aditi Rao</h2><p>Your location is visible to Assam response coordinators. Household safety status is <strong>stable</strong>.</p></div><div className="citizen-location"><MapPin size={14} /><span>Near Moran, Assam</span><button type="button" onClick={() => showToast('Location sharing toggled in demo mode')}><Settings2 size={13} /></button></div>{storageNote && <div className="citizen-storage-note"><Info size={13} /><span>{storageNote}</span></div>}</div><div className="metrics-grid citizen-metrics"><MetricCard label="Household safety" value="Stable" note="Last checked 12 min ago" icon={HeartPulse} tone="cyan" /><MetricCard label="Relief requests" value="03" note="1 active request" icon={LifeBuoy} tone="purple" /><MetricCard label="Nearest shelter" value="2.4 km" note="682 spaces available" icon={Navigation} tone="blue" /></div><div className="citizen-grid"><section className="glass-card request-card"><div className="card-heading"><div><div className="card-kicker"><PackageCheck size={13} />Your relief requests</div><h2>Request status</h2></div><button className="text-action" type="button" onClick={onRequest}>New request <PlusIcon /></button></div><div className="request-list">{requests.map((request) => <div className="request-row" key={request.id}><div className={`request-status-dot ${request.status.toLowerCase().replace(' ', '-')}`} /><div><strong>{request.title}</strong><span>{request.id} · {request.location}</span></div><div className="request-row-end"><span className={`request-status ${request.status.toLowerCase().replace(' ', '-')}`}>{request.status}</span><small>{request.updated}</small></div></div>)}</div></section><section className="glass-card household-card"><div className="card-heading"><div><div className="card-kicker red"><HeartPulse size={13} />Household safety</div><h2>Family check-in</h2></div><span className="safe-chip"><CheckCircle2 size={13} />All safe</span></div><div className="family-list"><div><span className="family-avatar">AR</span><span><strong>Aditi Rao</strong><small>Account owner · Checked in</small></span><CheckCircle2 size={15} /></div><div><span className="family-avatar">VR</span><span><strong>Vikram Rao</strong><small>Household member · Checked in</small></span><CheckCircle2 size={15} /></div><button className="add-family" type="button" onClick={() => showToast('Family invite link copied')}><PlusIcon />Add household member</button></div></section></div><div className="citizen-footer-card glass-card"><div className="footer-card-icon"><Info size={17} /></div><div><strong>What happens after you request help?</strong><p>Your request is routed to the nearest available response team. You can continue to follow progress in this demo even with limited connectivity.</p></div><button className="text-action" type="button" onClick={() => showToast('Citizen help guide opened')}>Learn more <ChevronRight size={14} /></button></div></>;
}

function VolunteerPage({ showToast }: { showToast: (message: string) => void }): JSX.Element {
  const [available, setAvailable] = useState(true);
  const [accepted, setAccepted] = useState<number[]>([]);
  const missions = [{ id: 1, title: 'Water kit distribution', place: 'Moran Relief Hub', distance: '3.2 km', time: 'Today · 14:30', spots: '4 volunteers needed', icon: Droplets }, { id: 2, title: 'Medical transport support', place: 'Dibrugarh East Bank', distance: '8.8 km', time: 'Today · 17:00', spots: '2 volunteers needed', icon: HeartPulse }, { id: 3, title: 'Community situation mapping', place: 'Tinsukia Ward 6', distance: '14.2 km', time: 'Tomorrow · 09:00', spots: '8 volunteers needed', icon: Map }];
  return <><PageHeader page="volunteer" action={<div className={`availability-toggle ${available ? 'active' : ''}`}><span>{available ? 'Available for response' : 'Offline'}</span><button type="button" aria-label="Toggle availability" onClick={() => { setAvailable((current) => !current); showToast(available ? 'You are now offline' : 'You are available for response'); }}><span /></button></div>} /><div className="volunteer-hero glass-card"><div className="volunteer-symbol"><Users size={24} /></div><div><div className="card-kicker purple"><Sparkles size={13} />Your response profile</div><h2>Make your next hour matter.</h2><p>Based on your location, first-aid certification and vehicle access, these missions are a strong match.</p><div className="skill-pills"><span>First aid</span><span>Transport</span><span>Assam / Assamese</span></div></div><div className="volunteer-score"><strong>92</strong><span>match score</span></div></div><div className="volunteer-stats"><MetricCard label="Hours contributed" value="24.5" note="+6.2h this week" trend="up" icon={Clock3} tone="purple" /><MetricCard label="People supported" value="186" note="Across 9 missions" icon={Users} tone="cyan" /><MetricCard label="Trust score" value="4.9" note="Top 8% of network" icon={Sparkles} tone="blue" /></div><div className="volunteer-grid"><section className="glass-card mission-card"><div className="card-heading"><div><div className="card-kicker cyan"><Target size={13} />Nearby missions</div><h2>Recommended response work</h2></div><button className="ghost-button" type="button" onClick={() => showToast('Mission list refreshed')}><RefreshCw size={14} /></button></div><div className="mission-list">{missions.map((mission) => { const MissionIcon = mission.icon; return <div className={`mission-row ${accepted.includes(mission.id) ? 'accepted' : ''}`} key={mission.id}><span className="mission-icon"><MissionIcon size={17} /></span><div><strong>{mission.title}</strong><span><MapPin size={12} />{mission.place} · {mission.distance}</span><small><Clock3 size={11} />{mission.time} · {mission.spots}</small></div>{accepted.includes(mission.id) ? <span className="accepted-label"><Check size={13} />Joined</span> : <button className="small-action" type="button" onClick={() => { setAccepted((current) => [...current, mission.id]); showToast(`You joined ${mission.title}`); }}>Accept mission</button>}</div>; })}</div></section><section className="glass-card volunteer-status-card"><div className="card-heading"><div><div className="card-kicker"><Shield size={13} />Responder safety</div><h2>Before you deploy</h2></div></div><div className="safety-check"><CheckCircle2 size={17} /><span><strong>Emergency contact set</strong><small>Priya Rao · +91 98••••4421</small></span></div><div className="safety-check"><CheckCircle2 size={17} /><span><strong>Equipment checklist</strong><small>First aid kit · life jacket · torch</small></span></div><div className="safety-check"><CheckCircle2 size={17} /><span><strong>Signal coverage</strong><small>Strong connection in your area</small></span></div><button className="card-footer-link" type="button" onClick={() => showToast('Responder checklist opened')}>Open full checklist <ChevronRight size={14} /></button></section></div></>;
}

function AdminPage({ showToast }: { showToast: (message: string) => void }): JSX.Element {
  const [district, setDistrict] = useState('All active districts');
  return <><PageHeader page="admin" action={<><button className="ghost-button" type="button" onClick={() => showToast('Audit log downloaded in demo mode')}><FileText size={15} />Export audit log</button><button className="primary-button" type="button" onClick={() => showToast('New response unit composer opened')}><PlusIcon />Deploy unit</button></>} /><div className="restricted-banner"><div className="restricted-icon"><LockKeyhole size={16} /></div><div><strong>Administrator control layer</strong><span>Demo permissions: National command · Assam cluster · Safe simulation data</span></div><span className="admin-session">SESSION ADMIN-2070-04</span></div><div className="metrics-grid"><MetricCard label="Active response units" value="142" note="18 deploying now" icon={Truck} tone="blue" /><MetricCard label="Unresolved requests" value="286" note="-14% since 06:00" trend="down" icon={LifeBuoy} tone="red" /><MetricCard label="Shelter occupancy" value="61%" note="Within safe capacity" icon={Building2} tone="cyan" /><MetricCard label="Data freshness" value="98.8%" note="All systems nominal" icon={Database} tone="purple" /></div><div className="admin-grid"><section className="glass-card district-card"><div className="card-heading"><div><div className="card-kicker"><Gauge size={13} />District operations</div><h2>Response performance</h2></div><select className="dark-select" value={district} onChange={(event) => setDistrict(event.target.value)}><option>All active districts</option><option>Assam cluster</option><option>Bihar cluster</option><option>West Bengal cluster</option></select></div><div className="district-table"><div className="table-head"><span>District</span><span>Risk</span><span>Units</span><span>Readiness</span><span /></div>{regions.slice(0, 5).map((region) => <div className="table-row" key={region.id}><span><strong>{region.name}</strong><small>{region.affected} exposed</small></span><span className={`risk-badge ${region.risk}`}>{riskLabel(region.risk)}</span><span>{region.risk === 'critical' ? 28 : region.risk === 'high' ? 19 : 11}</span><span><div className="tiny-progress"><i style={{ width: region.risk === 'critical' ? '64%' : region.risk === 'high' ? '78%' : '92%' }} /></div></span><button className="row-link" type="button" onClick={() => showToast(`Opened ${region.name} operations`)}><ExternalLink size={14} /></button></div>)}</div></section><section className="glass-card admin-activity"><div className="card-heading"><div><div className="card-kicker red"><Activity size={13} />Control room activity</div><h2>Latest actions</h2></div><span className="live-pill"><span />LIVE</span></div><div className="admin-feed"><div><span className="feed-dot cyan" /><p><strong>Unit R-42 deployed</strong><span>to Dibrugarh East Bank · 2 min ago</span></p></div><div><span className="feed-dot purple" /><p><strong>Alert escalated</strong><span>North Bihar Kosi corridor · 8 min ago</span></p></div><div><span className="feed-dot green" /><p><strong>Shelter verified</strong><span>Guwahati Civic Centre · 14 min ago</span></p></div><div><span className="feed-dot amber" /><p><strong>Supply request approved</strong><span>Medical kits / Assam cluster · 21 min ago</span></p></div></div><button className="card-footer-link" type="button" onClick={() => showToast('Full activity log opened')}>View activity log <ChevronRight size={14} /></button></section></div><div className="admin-bottom-grid"><div className="glass-card admin-control"><span className="control-icon"><Radio size={17} /></span><div><strong>Broadcast control</strong><p>Send a verified operational update to response coordinators.</p></div><button className="small-action" type="button" onClick={() => showToast('Broadcast composer opened')}>Compose</button></div><div className="glass-card admin-control"><span className="control-icon purple"><Settings2 size={17} /></span><div><strong>Model configuration</strong><p>Last tuned 2 hours ago · all thresholds nominal.</p></div><button className="small-action" type="button" onClick={() => showToast('Model settings opened')}>Configure</button></div></div></>;
}

function CommandPalette({ options, onPick, onClose }: { options: { page: Page; label: string; icon: typeof Map }[]; onPick: (page: Page) => void; onClose: () => void }): JSX.Element {
  const [query, setQuery] = useState('');
  const visible = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="command-modal" role="dialog" aria-modal="true" aria-label="Command center search"><div className="command-input"><Search size={17} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search command center…" /><kbd>ESC</kbd></div><div className="command-results"><span className="command-label">Quick navigation</span>{visible.map((option) => { const Icon = option.icon; return <button type="button" key={option.page} onClick={() => onPick(option.page)}><Icon size={16} /><span>{option.label}</span><ChevronRight size={14} /></button>; })}{visible.length === 0 && <span className="command-empty">No matching destination</span>}</div><div className="command-hint"><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>ESC</kbd> Close</span></div></div>;
}

function PlusIcon(): JSX.Element { return <span className="plus-icon"><span /><span /></span>; }

function App(): JSX.Element {
  const [page, setPage] = useState<Page>('command');
  const [selectedRegion, setSelectedRegion] = useState<Region>(regions[0]);
  const [alerts, setAlerts] = useState<FloodAlert[]>(initialAlerts);
  const [requests, setRequests] = useState<ReliefRequest[]>(initialRequests);
  const [storageNote, setStorageNote] = useState('');
  const [showRequest, setShowRequest] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCommand, setShowCommand] = useState(false);
  const [toast, setToast] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dataMode, setDataMode] = useState<DataMode>('demo');
  const [liveData, setLiveData] = useState<LiveData | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [mapLayers, setMapLayers] = useState<Record<MapLayer, boolean>>({ floods: true, rainfall: true, shelters: true, emergency: true });
  const [mapSearch, setMapSearch] = useState('');

  const unreadAlerts = alerts.filter((alert) => !alert.acknowledged).length;
  const showToast = (message: string): void => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  useEffect(() => {
    let active = true;
    loadReliefRequests().then(({ requests: stored, source }) => {
      if (!active) return;
      if (stored.length > 0) setRequests(stored);
      if (source === 'local') setStorageNote('Saved on this device only');
    });
    return () => { active = false; };
  }, []);
  const acknowledgeAlert = (id: number): void => { setAlerts((current) => current.map((alert) => alert.id === id ? { ...alert, acknowledged: true } : alert)); showToast('Alert acknowledged by response desk'); };
  const submitRequest = (title: string): void => {
    const nextId = `REQ-${2085 + requests.length}`;
    const record: ReliefRequestRecord = { id: nextId, title, location: 'Moran, Assam', status: 'Received', updated: 'Just now' };
    setRequests((current) => [record, ...current]);
    setShowRequest(false);
    saveReliefRequest(record).then((where) => { setStorageNote(where === 'local' ? 'Saved on this device only' : ''); });
    showToast('Relief request received by the demo response desk');
  };
  const commandOptions = useMemo(() => [{ page: 'command' as Page, label: 'Open command center', icon: Gauge }, { page: 'map' as Page, label: 'Open India flood map', icon: Map }, { page: 'intelligence' as Page, label: 'Ask flood intelligence', icon: Bot }, { page: 'shelters' as Page, label: 'Find safe shelter', icon: LifeBuoy }, { page: 'emergency' as Page, label: 'Get emergency help', icon: PhoneCall }], []);

  const loadLiveData = useCallback(async (): Promise<void> => {
    setLiveLoading(true);
    setLiveError('');
    try {
      const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? import.meta.env.SUPABASE_URL ?? '') as string;
      if (!supabaseUrl) throw new Error('Live gateway address is not configured in this environment.');
      const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/india-disaster-live`);
      if (!response.ok) throw new Error(`The official source gateway responded with status ${response.status}.`);
      const payload: unknown = await response.json();
      if (typeof payload !== 'object' || payload === null || !Array.isArray((payload as LiveData).sources) || !Array.isArray((payload as LiveData).alerts)) {
        throw new Error('The gateway reply did not have the expected structure, so no live information was loaded.');
      }
      setLiveData(payload as LiveData);
    } catch (error) {
      setLiveData(null);
      setLiveError(`Live data is unavailable: ${error instanceof Error ? error.message : 'unknown error'}. No invented information is shown — switch back to DEMO MODE for the simulated layers.`);
    } finally {
      setLiveLoading(false);
    }
  }, []);

  const mapMarkers: MapMarker[] = useMemo(() => {
    if (dataMode === 'demo') return demoMapMarkers;
    const demoLocationMarkers = demoMapMarkers.filter((marker) => marker.kind !== 'floods' && marker.kind !== 'rainfall');
    if (!liveData) return demoLocationMarkers;
    const officialMarkers: MapMarker[] = liveData.alerts
      .filter((alert) => alert.latitude !== null && alert.longitude !== null)
      .map((alert) => ({
        id: `live-${alert.id}`,
        kind: 'floods' as const,
        latitude: alert.latitude as number,
        longitude: alert.longitude as number,
        title: alert.headline,
        detail: alert.area || alert.description,
        risk: severityToRisk(alert.severity),
        official: true,
        source: 'NDMA SACHET',
      }));
    return [...officialMarkers, ...demoLocationMarkers];
  }, [dataMode, liveData]);

  const toggleMapLayer = useCallback((layer: MapLayer): void => {
    setMapLayers((current) => ({ ...current, [layer]: !current[layer] }));
  }, []);

  return <div className="life-os-shell"><aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}><div className="sidebar-brand"><div className="bharat-mark"><Shield size={20} /></div><div><strong>BHARAT</strong><span>LIFE OS</span></div><span className="beta-tag">2070</span></div><div className="demo-chip"><span className="pulse-dot" />DEMO SIMULATION<span>●</span></div><nav className="sidebar-nav">{navGroups.map((group) => <div className="nav-group" key={group.label}><span className="nav-group-label">{group.label}</span>{group.items.map((item) => { const Icon = item.icon; return <button className={`sidebar-link ${page === item.id ? 'active' : ''}`} type="button" key={item.id} onClick={() => { setPage(item.id); setSidebarOpen(false); }}><Icon size={16} /><span>{item.label}</span>{item.id === 'alerts' && unreadAlerts > 0 && <b>{unreadAlerts.toString().padStart(2, '0')}</b>}</button>; })}</div>)}</nav><div className="sidebar-bottom"><div className="network-status"><span className="network-orb"><Activity size={14} /></span><span><strong>Network nominal</strong><small>2,418 sensors online</small></span><span className="green-dot" /></div><button className="sidebar-link" type="button" onClick={() => showToast('System preferences opened')}><Settings2 size={16} /><span>System settings</span></button></div><div className="sidebar-footer"><span>BHARAT LIFE OS</span><span>v2.7.0 · SIMULATION</span></div></aside><div className="life-os-main"><header className="os-topbar"><button className="mobile-menu" type="button" onClick={() => setSidebarOpen((current) => !current)} aria-label="Toggle navigation"><Menu size={18} /></button><div className="breadcrumb"><span>BHARAT LIFE OS</span><ChevronRight size={13} /><strong>{pageTitles[page].title.toUpperCase()}</strong></div><div className="topbar-actions"><div className="topbar-location"><LocateFixed size={13} /><span>ASSAM CLUSTER</span><span className="location-live" /></div><button className="topbar-search" type="button" onClick={() => setShowCommand(true)}><Search size={15} /><span>Search command center</span><kbd>⌘ K</kbd></button><div className="notification-holder"><button className="topbar-icon" type="button" onClick={() => setShowNotifications((current) => !current)} aria-label="Open notifications"><Bell size={17} />{unreadAlerts > 0 && <i />}</button>{showNotifications && <div className="notification-panel"><div className="notification-panel-head"><div><strong>Response notifications</strong><span>{unreadAlerts} require attention</span></div><button type="button" onClick={() => setShowNotifications(false)}><X size={15} /></button></div>{alerts.filter((alert) => !alert.acknowledged).slice(0, 3).map((alert) => <div className="notification-item" key={alert.id}><span className={`notification-level ${alert.level}`} /><div><strong>{alert.title}</strong><span>{alert.location} · {alert.time}</span></div></div>)}<button className="notification-footer" type="button" onClick={() => { setPage('alerts'); setShowNotifications(false); }}>Open alert desk <ArrowUpRight size={13} /></button></div>}</div><div className="operator-avatar">A<span className="avatar-status" /></div></div></header><main className="os-content"><PageErrorBoundary key={page}>{page === 'command' && <CommandCenter selectedRegion={selectedRegion} onSelectRegion={setSelectedRegion} alerts={alerts} onAcknowledge={acknowledgeAlert} onPage={setPage} showToast={showToast} />}{page === 'map' && <MapPage selectedRegion={selectedRegion} showToast={showToast} dataMode={dataMode} onDataModeChange={setDataMode} liveData={liveData} liveLoading={liveLoading} liveError={liveError} onRefreshLiveData={loadLiveData} mapMarkers={mapMarkers} layers={mapLayers} onToggleLayer={toggleMapLayer} searchQuery={mapSearch} onSearchChange={setMapSearch} />}{page === 'intelligence' && <IntelligencePage showToast={showToast} />}{page === 'alerts' && <AlertsPage alerts={alerts} onAcknowledge={acknowledgeAlert} showToast={showToast} />}{page === 'shelters' && <SheltersPage showToast={showToast} />}{page === 'emergency' && <EmergencyPage showToast={showToast} />}{page === 'citizen' && <CitizenPage requests={requests} onRequest={() => setShowRequest(true)} showToast={showToast} storageNote={storageNote} />}{page === 'volunteer' && <VolunteerPage showToast={showToast} />}{page === 'admin' && <AdminPage showToast={showToast} />}</PageErrorBoundary></main></div>{showCommand && <div className="command-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCommand(false); }}><div className="command-modal" role="dialog" aria-modal="true" aria-label="Command center search"><CommandPalette options={commandOptions} onPick={(target) => { setPage(target); setShowCommand(false); }} onClose={() => setShowCommand(false)} /><div className="command-hint"><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>ESC</kbd> Close</span></div></div></div>}{showRequest && <ReliefRequestModal onClose={() => setShowRequest(false)} onSubmit={submitRequest} />}{toast && <div className="os-toast"><CheckCircle2 size={16} />{toast}</div>}</div>;
}

export default App;
