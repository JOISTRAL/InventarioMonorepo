import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Home as HomeIcon,
  Package,
  Trash2 ,
  FileText,
  Users as UsersIcon,
  Settings as SettingsIcon,
} from 'lucide-react';

import HomePage from '../pages/HomePage';
import ItemsPage from '../pages/ItemsPage';
import MovementsPage from '../pages/MovementsPage';
import AuditLogsPage from '../pages/AuditLogsPage';
import UsersPage from '../pages/UsersPage';
import SettingsPage from '../pages/SettingsPage';

export type TabId = 'home' | 'items' | 'movs' | 'audits' | 'users' | 'settings';

export type TabDef = {
  id: TabId;
  label: string;
  /** Icono SVG (lucide-react). Úsalo como <tab.Icon className="..." /> o con style/size */
  Icon: LucideIcon;
  /** Si true, solo visible para ADMIN en el sidebar */
  admin?: boolean;
  /** Componente de página */
  Comp: ComponentType<any>;
};

export const TABS: TabDef[] = [
  { id: 'home',    label: 'Inicio',      Icon: HomeIcon,  Comp: HomePage },
  { id: 'items',   label: 'Inventario',  Icon: Package,   Comp: ItemsPage },
  { id: 'movs', label: 'Solicitudes de eliminación', Icon: Trash2, Comp: MovementsPage, admin: true },
  { id: 'audits',  label: 'Auditoría',   Icon: FileText,  Comp: AuditLogsPage, admin: true },
  { id: 'users',   label: 'Usuarios',    Icon: UsersIcon, Comp: UsersPage,    admin: true },
  { id: 'settings',label: 'Ajustes',     Icon: SettingsIcon, Comp: SettingsPage, admin: true },
];

// (Opcional) helpers
export const DEFAULT_TAB: TabId = 'home';
export const TAB_MAP: Record<TabId, TabDef> = Object.fromEntries(
  TABS.map(t => [t.id, t])
) as Record<TabId, TabDef>;
