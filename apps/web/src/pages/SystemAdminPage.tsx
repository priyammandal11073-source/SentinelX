import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  Shield,
  Sliders,
  Server,
  Terminal,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { useReducedMotionPreference } from '../lib/motion';

import {
  listAdminUsers,
  createAdminUser,
  updateAdminUser,
  resetAdminUserPassword,
  listAdminRoles,
  getPermissionCatalog,
  createAdminRole,
  updateAdminRole,
  deleteAdminRole,
  getAdminSettings,
  updateAdminSettings,
  executeRetentionCleanup,
  getSystemHealth,
  listAuditLogs,
} from '../services/api';

import {
  AdminUser,
  AdminRole,
  PermissionCatalogItem,
  AdminSystemSetting,
  SystemHealthData,
  RetentionSummaryData,
  AuditLogEntry,
  PaginationMeta,
} from '../types/admin';

import { UserDirectoryTab } from '../components/admin/UserDirectoryTab';
import { CreateEditUserModal } from '../components/admin/CreateEditUserModal';
import { ResetPasswordModal } from '../components/admin/ResetPasswordModal';
import { RolesPermissionsTab } from '../components/admin/RolesPermissionsTab';
import { CreateEditRoleModal } from '../components/admin/CreateEditRoleModal';
import { SystemSettingsRetentionTab } from '../components/admin/SystemSettingsRetentionTab';
import { RetentionPurgeModal } from '../components/admin/RetentionPurgeModal';
import { SystemHealthTab } from '../components/admin/SystemHealthTab';
import { AuditLogExplorerTab } from '../components/admin/AuditLogExplorerTab';
import { AuditMetadataDrawer } from '../components/admin/AuditMetadataDrawer';

export interface SystemAdminPageProps {
  initialTab?: 'users' | 'roles' | 'settings' | 'health' | 'audit';
}

export const SystemAdminPage: React.FC<SystemAdminPageProps> = ({ initialTab = 'users' }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Scroll tracking for SocAmbientBackdrop 60fps parallax
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [scrollY, setScrollY] = useState<number>(0);

  useEffect(() => {
    const scrollContainer = document.querySelector('main') || window;
    const handleScroll = () => {
      let progress = 0;
      let yOffset = 0;
      if (scrollContainer instanceof HTMLElement) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        yOffset = scrollTop;
        const maxScroll = scrollHeight - clientHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
      } else {
        const docElem = document.documentElement;
        yOffset = window.scrollY;
        const maxScroll = docElem.scrollHeight - window.innerHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  // Active Tab: 'users' | 'roles' | 'settings' | 'health' | 'audit'
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'settings' | 'health' | 'audit'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Data States
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userPagination, setUserPagination] = useState<PaginationMeta>({ page: 1, limit: 15, total: 0, pages: 1 });
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [userRoleFilter, setUserRoleFilter] = useState('');

  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionCatalogItem[]>([]);

  const [settings, setSettings] = useState<AdminSystemSetting[]>([]);
  const [health, setHealth] = useState<SystemHealthData | null>(null);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditPagination, setAuditPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, pages: 1 });
  const [auditSearch, setAuditSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('');

  // Loading States
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);
  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Modal / Drawer States
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<AdminUser | null>(null);

  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [selectedUserForReset, setSelectedUserForReset] = useState<AdminUser | null>(null);

  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRoleForEdit, setSelectedRoleForEdit] = useState<AdminRole | null>(null);

  const [retentionSummary, setRetentionSummary] = useState<RetentionSummaryData | null>(null);
  const [isRetentionModalOpen, setIsRetentionModalOpen] = useState(false);
  const [isRetentionLoading, setIsRetentionLoading] = useState(false);

  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogEntry | null>(null);

  // 1. Fetch Users
  const fetchUsers = useCallback(
    async (page = 1) => {
      try {
        setIsLoadingUsers(true);
        const res = await listAdminUsers(authFetch, {
          page,
          limit: 15,
          search: userSearch || undefined,
          status: userStatusFilter !== 'ALL' ? userStatusFilter : undefined,
          role_id: userRoleFilter || undefined,
        });
        setUsers(res.users);
        setUserPagination(res.pagination);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load user directory', 'User Management Error');
      } finally {
        setIsLoadingUsers(false);
      }
    },
    [authFetch, userSearch, userStatusFilter, userRoleFilter, toast]
  );

  // 2. Fetch Roles & Permissions
  const fetchRolesAndCatalog = useCallback(async () => {
    try {
      setIsLoadingRoles(true);
      const [rolesData, catalogData] = await Promise.all([
        listAdminRoles(authFetch),
        getPermissionCatalog(authFetch),
      ]);
      setRoles(rolesData);
      setPermissionCatalog(catalogData);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load roles & permissions', 'Role Error');
    } finally {
      setIsLoadingRoles(false);
    }
  }, [authFetch, toast]);

  // 3. Fetch Settings
  const fetchSettings = useCallback(async () => {
    try {
      setIsLoadingSettings(true);
      const data = await getAdminSettings(authFetch);
      setSettings(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load system settings', 'Settings Error');
    } finally {
      setIsLoadingSettings(false);
    }
  }, [authFetch, toast]);

  // 4. Fetch Health
  const fetchHealth = useCallback(async () => {
    try {
      setIsLoadingHealth(true);
      const data = await getSystemHealth(authFetch);
      setHealth(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load system health diagnostics', 'Diagnostics Error');
    } finally {
      setIsLoadingHealth(false);
    }
  }, [authFetch, toast]);

  // 5. Fetch Audit Logs
  const fetchAuditLogs = useCallback(
    async (page = 1) => {
      try {
        setIsLoadingAudit(true);
        const res = await listAuditLogs(authFetch, {
          page,
          limit: 20,
          search: auditSearch || undefined,
          status: auditStatusFilter || undefined,
          action: auditActionFilter || undefined,
        });
        setAuditLogs(res.logs);
        setAuditPagination(res.pagination);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load audit logs', 'Audit Explorer Error');
      } finally {
        setIsLoadingAudit(false);
      }
    },
    [authFetch, auditSearch, auditStatusFilter, auditActionFilter, toast]
  );

  // Initial load
  useEffect(() => {
    fetchUsers(1);
    fetchRolesAndCatalog();
    fetchSettings();
    fetchHealth();
    fetchAuditLogs(1);
  }, []);

  // Handlers for User Management
  const handleSaveUser = async (data: any) => {
    if (selectedUserForEdit) {
      await updateAdminUser(authFetch, selectedUserForEdit._id, data);
      toast.success('User details updated successfully', 'User Updated');
    } else {
      await createAdminUser(authFetch, data);
      toast.success('User account created and credentials provisioned', 'User Created');
    }
    fetchUsers(userPagination.page);
    fetchRolesAndCatalog(); // Refresh user counts on roles
    fetchHealth();
  };

  const handleResetPassword = async (newPassword: string) => {
    if (!selectedUserForReset) return;
    await resetAdminUserPassword(authFetch, selectedUserForReset._id, newPassword);
    toast.success(`Password for @${selectedUserForReset.username} has been reset`, 'Password Reset');
    fetchUsers(userPagination.page);
  };

  const handleToggleUserStatus = async (user: AdminUser) => {
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateAdminUser(authFetch, user._id, { status: nextStatus });
      toast.success(`Account @${user.username} is now ${nextStatus}`, 'Status Updated');
      fetchUsers(userPagination.page);
    } catch (err: any) {
      toast.error(err.message || 'Failed to change user status', 'Action Prohibited');
    }
  };

  // Handlers for Role Management
  const handleSaveRole = async (data: any) => {
    if (selectedRoleForEdit) {
      await updateAdminRole(authFetch, selectedRoleForEdit._id, data);
      toast.success(`Role '${data.display_name}' updated successfully`, 'Role Updated');
    } else {
      await createAdminRole(authFetch, data);
      toast.success(`Role '${data.display_name}' created successfully`, 'Role Created');
    }
    fetchRolesAndCatalog();
  };

  const handleDeleteRole = async (role: AdminRole) => {
    try {
      await deleteAdminRole(authFetch, role._id);
      toast.success(`Role '${role.display_name}' deleted`, 'Role Deleted');
      fetchRolesAndCatalog();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete role', 'Deletion Conflict');
      throw err;
    }
  };

  // Handlers for Settings & Retention
  const handleSaveSettings = async (updates: Array<{ key: string; value: any }>) => {
    try {
      const updated = await updateAdminSettings(authFetch, updates);
      setSettings(updated);
      toast.success('System configuration parameters saved and active', 'Settings Updated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update system settings', 'Save Error');
      throw err;
    }
  };

  const handleRunRetentionDryRun = async () => {
    try {
      setIsRetentionLoading(true);
      const summary = await executeRetentionCleanup(authFetch, { dryRun: true });
      setRetentionSummary(summary);
      setIsRetentionModalOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to run retention analysis', 'Retention Error');
    } finally {
      setIsRetentionLoading(false);
    }
  };

  const handleConfirmLiveRetention = async () => {
    try {
      setIsRetentionLoading(true);
      await executeRetentionCleanup(authFetch, { dryRun: false });
      toast.success('Data retention cleanup executed successfully', 'Purge Complete');
      fetchHealth(); // Update collection counts
      fetchAuditLogs(1); // Log recorded
    } catch (err: any) {
      toast.error(err.message || 'Retention purge failed', 'Purge Error');
      throw err;
    } finally {
      setIsRetentionLoading(false);
    }
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: isReduced ? 0 : 12 },
    visible: (customDelay = 0) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  const activeUsersCount = users.filter((u) => u.status === 'ACTIVE').length;
  const totalUsersCount = userPagination.total || users.length;
  const totalRolesCount = roles.length;
  const auditEntriesCount = auditPagination.total || auditLogs.length;

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* Real-time 3D Ambient Backdrop with 60fps parallax */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      <div className="relative z-10 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Sliders className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                System Administration & Governance
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Stage 18
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              User provisioning, RBAC matrix governance, global configuration, data retention lifecycle, and audit telemetry.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              onClick={() => {
                fetchUsers(userPagination.page);
                fetchRolesAndCatalog();
                fetchSettings();
                fetchHealth();
                fetchAuditLogs(auditPagination.page);
              }}
              className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              title="Refresh All Administration Data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </motion.div>

        {/* 4 Overview KPI Sparkline Cards */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.06}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <KpiSparklineCard
            title="Total Users"
            value={totalUsersCount}
            icon={Users}
            iconColor="#06B6D4"
            sparklineColor="#06B6D4"
            sparklineData={[
              Math.max(0, totalUsersCount - 3),
              Math.max(0, totalUsersCount - 2),
              totalUsersCount,
            ]}
            trend={{ value: `${activeUsersCount} active accounts`, isPositive: true }}
            supportingText="Registered security analysts"
            onClick={() => setActiveTab('users')}
          />

          <KpiSparklineCard
            title="Configured Roles"
            value={totalRolesCount}
            icon={Shield}
            iconColor="#8B5CF6"
            sparklineColor="#8B5CF6"
            sparklineData={[
              Math.max(0, totalRolesCount - 2),
              Math.max(0, totalRolesCount - 1),
              totalRolesCount,
            ]}
            trend={{ value: 'RBAC Access Tiers', isNeutral: true }}
            supportingText="Built-in & Custom roles"
            onClick={() => setActiveTab('roles')}
          />

          <KpiSparklineCard
            title="Service Health"
            value={health?.database.status === 'CONNECTED' ? 100 : 0}
            valueSuffix="%"
            icon={Server}
            iconColor="#10B981"
            sparklineColor="#10B981"
            sparklineData={[100, 100, 100, 100]}
            trend={{ value: health?.api.uptime_formatted || 'Online', isPositive: true }}
            supportingText="API Core & Database cluster"
            onClick={() => setActiveTab('health')}
          />

          <KpiSparklineCard
            title="Audit Trail Logs"
            value={auditEntriesCount}
            icon={Terminal}
            iconColor="#F59E0B"
            sparklineColor="#F59E0B"
            sparklineData={[
              Math.max(0, auditEntriesCount - 5),
              Math.max(0, auditEntriesCount - 2),
              auditEntriesCount,
            ]}
            trend={{ value: 'Immutable records', isNeutral: true }}
            supportingText="System mutations logged"
            onClick={() => setActiveTab('audit')}
          />
        </motion.div>

        {/* Sub-Navigation Tabs */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.12}
        >
          <div className="flex items-center gap-1 border-b border-border text-xs font-semibold relative overflow-x-auto">
            <button
              onClick={() => setActiveTab('users')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeTab === 'users' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Users & Directory</span>
              <span className="ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                {totalUsersCount}
              </span>
              {activeTab === 'users' && (
                <motion.div
                  layoutId="activeAdminTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>

            <button
              onClick={() => setActiveTab('roles')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeTab === 'roles' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span>Roles & Permissions</span>
              <span className="ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                {totalRolesCount}
              </span>
              {activeTab === 'roles' && (
                <motion.div
                  layoutId="activeAdminTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeTab === 'settings' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sliders className="h-4 w-4" />
              <span>System Configuration & Retention</span>
              {activeTab === 'settings' && (
                <motion.div
                  layoutId="activeAdminTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>

            <button
              onClick={() => setActiveTab('health')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeTab === 'health' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Server className="h-4 w-4" />
              <span>Service Health & Storage</span>
              {activeTab === 'health' && (
                <motion.div
                  layoutId="activeAdminTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>

            <button
              onClick={() => setActiveTab('audit')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors whitespace-nowrap ${
                activeTab === 'audit' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Terminal className="h-4 w-4" />
              <span>Audit Log Explorer</span>
              {activeTab === 'audit' && (
                <motion.div
                  layoutId="activeAdminTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>
          </div>
        </motion.div>

        {/* Tab Content Display */}
        <div className="pt-2">
          {activeTab === 'users' && (
            <UserDirectoryTab
              users={users}
              roles={roles}
              pagination={userPagination}
              searchQuery={userSearch}
              setSearchQuery={(q) => {
                setUserSearch(q);
                // Trigger debounced or quick search
              }}
              statusFilter={userStatusFilter}
              setStatusFilter={setUserStatusFilter}
              roleFilter={userRoleFilter}
              setRoleFilter={setUserRoleFilter}
              onPageChange={(p) => fetchUsers(p)}
              onOpenCreate={() => {
                setSelectedUserForEdit(null);
                setIsUserModalOpen(true);
              }}
              onOpenEdit={(u) => {
                setSelectedUserForEdit(u);
                setIsUserModalOpen(true);
              }}
              onOpenResetPassword={(u) => {
                setSelectedUserForReset(u);
                setIsResetPasswordModalOpen(true);
              }}
              onToggleUserStatus={handleToggleUserStatus}
              isLoading={isLoadingUsers}
            />
          )}

          {activeTab === 'roles' && (
            <RolesPermissionsTab
              roles={roles}
              catalog={permissionCatalog}
              onOpenCreate={() => {
                setSelectedRoleForEdit(null);
                setIsRoleModalOpen(true);
              }}
              onOpenEdit={(r) => {
                setSelectedRoleForEdit(r);
                setIsRoleModalOpen(true);
              }}
              onDeleteRole={handleDeleteRole}
              isLoading={isLoadingRoles}
            />
          )}

          {activeTab === 'settings' && (
            <SystemSettingsRetentionTab
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onRunRetentionDryRun={handleRunRetentionDryRun}
              isLoading={isLoadingSettings || isRetentionLoading}
            />
          )}

          {activeTab === 'health' && (
            <SystemHealthTab
              health={health}
              onRefresh={fetchHealth}
              isLoading={isLoadingHealth}
            />
          )}

          {activeTab === 'audit' && (
            <AuditLogExplorerTab
              logs={auditLogs}
              pagination={auditPagination}
              searchQuery={auditSearch}
              setSearchQuery={setAuditSearch}
              statusFilter={auditStatusFilter}
              setStatusFilter={setAuditStatusFilter}
              actionFilter={auditActionFilter}
              setActionFilter={setAuditActionFilter}
              onPageChange={(p) => fetchAuditLogs(p)}
              onSelectLog={(log) => setSelectedAuditLog(log)}
              isLoading={isLoadingAudit}
            />
          )}
        </div>
      </div>

      {/* Modals & Drawers */}
      <CreateEditUserModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        onSave={handleSaveUser}
        user={selectedUserForEdit}
        roles={roles}
      />

      <ResetPasswordModal
        isOpen={isResetPasswordModalOpen}
        onClose={() => setIsResetPasswordModalOpen(false)}
        onReset={handleResetPassword}
        user={selectedUserForReset}
      />

      <CreateEditRoleModal
        isOpen={isRoleModalOpen}
        onClose={() => setIsRoleModalOpen(false)}
        onSave={handleSaveRole}
        role={selectedRoleForEdit}
        catalog={permissionCatalog}
      />

      <RetentionPurgeModal
        isOpen={isRetentionModalOpen}
        onClose={() => setIsRetentionModalOpen(false)}
        summary={retentionSummary}
        onConfirmLivePurge={handleConfirmLiveRetention}
        isLoading={isRetentionLoading}
      />

      <AuditMetadataDrawer
        isOpen={!!selectedAuditLog}
        onClose={() => setSelectedAuditLog(null)}
        log={selectedAuditLog}
      />
    </div>
  );
};
export default SystemAdminPage;
