import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  Shield,
  Server,
  Terminal,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';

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
  getSystemHealth,
  listAuditLogs,
} from '../services/api';

import {
  AdminUser,
  AdminRole,
  PermissionCatalogItem,
  SystemHealthData,
  AuditLogEntry,
  PaginationMeta,
} from '../types/admin';

import { UserDirectoryTab } from '../components/admin/UserDirectoryTab';
import { CreateEditUserModal } from '../components/admin/CreateEditUserModal';
import { ResetPasswordModal } from '../components/admin/ResetPasswordModal';
import { RolesPermissionsTab } from '../components/admin/RolesPermissionsTab';
import { CreateEditRoleModal } from '../components/admin/CreateEditRoleModal';
import { SystemHealthTab } from '../components/admin/SystemHealthTab';
import { AuditLogExplorerTab } from '../components/admin/AuditLogExplorerTab';
import { AuditMetadataDrawer } from '../components/admin/AuditMetadataDrawer';

export const SystemAdminPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Active Tab: 'users' | 'roles' | 'health' | 'audit'
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'health' | 'audit'>('users');

  // Data States
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userPagination, setUserPagination] = useState<PaginationMeta>({ page: 1, limit: 15, total: 0, pages: 1 });
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [userRoleFilter, setUserRoleFilter] = useState('');

  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionCatalogItem[]>([]);

  const [health, setHealth] = useState<SystemHealthData | null>(null);

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditPagination, setAuditPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, pages: 1 });
  const [auditSearch, setAuditSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('');

  // Loading States
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Modal / Drawer States
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<AdminUser | null>(null);

  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [selectedUserForReset, setSelectedUserForReset] = useState<AdminUser | null>(null);

  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRoleForEdit, setSelectedRoleForEdit] = useState<AdminRole | null>(null);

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

  // 3. Fetch Health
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

  // 4. Fetch Audit Logs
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
      toast.success('New user account provisioned successfully', 'User Created');
    }
    fetchUsers(userPagination.page);
  };

  const handleResetPassword = async (newPass: string) => {
    if (!selectedUserForReset) return;
    await resetAdminUserPassword(authFetch, selectedUserForReset._id, newPass);
    toast.success('User password reset and account unlocked', 'Password Reset');
    fetchUsers(userPagination.page);
  };

  const handleToggleUserStatus = async (targetUser: AdminUser) => {
    const newStatus = targetUser.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateAdminUser(authFetch, targetUser._id, { status: newStatus });
      toast.success(`User status changed to ${newStatus}`, 'Status Updated');
      fetchUsers(userPagination.page);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update user status', 'Update Error');
    }
  };

  // Handlers for Role Management
  const handleSaveRole = async (data: any) => {
    if (selectedRoleForEdit) {
      await updateAdminRole(authFetch, selectedRoleForEdit._id, data);
      toast.success('Role permissions updated successfully', 'Role Updated');
    } else {
      await createAdminRole(authFetch, data);
      toast.success('Custom role created successfully', 'Role Created');
    }
    fetchRolesAndCatalog();
  };

  const handleDeleteRole = async (role: AdminRole) => {
    await deleteAdminRole(authFetch, role._id);
    toast.success('Role deleted successfully', 'Role Removed');
    fetchRolesAndCatalog();
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: isReduced ? 0 : 12 },
    visible: (customDelay = 0) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  const totalUsersCount = userPagination.total || users.length;
  const activeUsersCount = users.filter((u) => u.status === 'ACTIVE').length;
  const totalRolesCount = roles.length;
  const auditEntriesCount = auditPagination.total || auditLogs.length;

  return (
    <div
      data-sx-scene="core"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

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
                <Users className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Platform Administration
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-[var(--line)]">
                Governance
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              User account lifecycle, RBAC access governance, platform health diagnostics, and immutable security audit logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => {
                fetchUsers(userPagination.page);
                fetchRolesAndCatalog();
                fetchHealth();
                fetchAuditLogs(auditPagination.page);
              }}
              className="h-9 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              title="Refresh Administration Data"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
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
        <div>
          <div className="relative inline-flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] select-none flex-wrap gap-1">
            <button
              onClick={() => setActiveTab('users')}
              className={cn(
                "relative rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                activeTab === 'users'
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Users className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Users & Directory</span>
              <span className={cn(
                "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-md",
                activeTab === 'users' ? "bg-white/15 text-primary-foreground" : "bg-[var(--card)] text-muted-foreground"
              )}>
                {totalUsersCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('roles')}
              className={cn(
                "relative rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                activeTab === 'roles'
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Shield className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Roles & Permissions</span>
              <span className={cn(
                "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-md",
                activeTab === 'roles' ? "bg-white/15 text-primary-foreground" : "bg-[var(--card)] text-muted-foreground"
              )}>
                {totalRolesCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('health')}
              className={cn(
                "relative rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                activeTab === 'health'
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Server className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Service Health & Storage</span>
            </button>

            <button
              onClick={() => setActiveTab('audit')}
              className={cn(
                "relative rounded-lg px-3.5 py-1.5 text-xs font-mono font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                activeTab === 'audit'
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Terminal className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Security Audit Explorer</span>
              <span className={cn(
                "ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-md",
                activeTab === 'audit' ? "bg-white/15 text-primary-foreground" : "bg-[var(--card)] text-muted-foreground"
              )}>
                {auditEntriesCount}
              </span>
            </button>
          </div>
        </div>

        {/* Tab Content Panes */}
        <div className="relative">
          {activeTab === 'users' && (
            <UserDirectoryTab
              users={users}
              roles={roles}
              pagination={userPagination}
              searchQuery={userSearch}
              setSearchQuery={setUserSearch}
              statusFilter={userStatusFilter}
              setStatusFilter={setUserStatusFilter}
              roleFilter={userRoleFilter}
              setRoleFilter={setUserRoleFilter}
              onPageChange={(p) => fetchUsers(p)}
              onOpenCreate={() => {
                setSelectedUserForEdit(null);
                setIsUserModalOpen(true);
              }}
              onOpenEdit={(u: AdminUser) => {
                setSelectedUserForEdit(u);
                setIsUserModalOpen(true);
              }}
              onOpenResetPassword={(u: AdminUser) => {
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
              onOpenEdit={(r: AdminRole) => {
                setSelectedRoleForEdit(r);
                setIsRoleModalOpen(true);
              }}
              onDeleteRole={handleDeleteRole}
              isLoading={isLoadingRoles}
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

      <AuditMetadataDrawer
        isOpen={!!selectedAuditLog}
        log={selectedAuditLog}
        onClose={() => setSelectedAuditLog(null)}
      />
    </div>
  );
};

export default SystemAdminPage;