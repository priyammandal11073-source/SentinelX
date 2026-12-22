import React from 'react';
import { motion } from 'motion/react';
import {
  Search,
  UserPlus,
  Shield,
  KeyRound,
  Edit2,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
} from '../icons';
import { AdminUser, AdminRole, PaginationMeta } from '../../types/admin';
import { AnimatedSelect } from '../common';

interface UserDirectoryTabProps {
  users: AdminUser[];
  roles: AdminRole[];
  pagination: PaginationMeta;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  roleFilter: string;
  setRoleFilter: (r: string) => void;
  onPageChange: (p: number) => void;
  onOpenCreate: () => void;
  onOpenEdit: (u: AdminUser) => void;
  onOpenResetPassword: (u: AdminUser) => void;
  onToggleUserStatus: (u: AdminUser) => void;
  isLoading: boolean;
}

export const UserDirectoryTab: React.FC<UserDirectoryTabProps> = ({
  users,
  roles,
  pagination,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  roleFilter,
  setRoleFilter,
  onPageChange,
  onOpenCreate,
  onOpenEdit,
  onOpenResetPassword,
  onToggleUserStatus,
  isLoading,
}) => {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-[rgba(74,17,26,0.08)] text-[#4A111A] dark:bg-[#FFF0DC]/[0.10] dark:text-[#FFF0DC]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] dark:bg-[#FFF0DC]" />
            ACTIVE
          </span>
        );
      case 'LOCKED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-[rgba(121,11,19,0.12)] text-[#790B13] dark:bg-[rgba(121,11,19,0.38)] dark:text-[#FFF0DC]">
            <Lock className="h-3 w-3" />
            LOCKED
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-[rgba(74,17,26,0.10)] text-[#4A111A] dark:bg-[rgba(74,17,26,0.38)] dark:text-[#FFF0DC]">
            <AlertCircle className="h-3 w-3" />
            SUSPENDED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-[rgba(74,17,26,0.08)] text-[#4A111A] dark:bg-[#FFF0DC]/[0.08] dark:text-[#FFF0DC]/85">
            <Clock className="h-3 w-3" />
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by username, name, email..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
            />
          </div>

          <AnimatedSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'SUSPENDED', label: 'Suspended' },
              { value: 'LOCKED', label: 'Locked' },
              { value: 'PENDING_SETUP', label: 'Pending Setup' },
            ]}
            className="w-36"
            size="md"
          />

          <AnimatedSelect
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { value: '', label: 'All Roles' },
              ...roles.map((r) => ({ value: r._id, label: r.display_name })),
            ]}
            className="w-40"
            size="md"
          />
        </div>

        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={{ duration: 0.11, ease: [0.23, 1, 0.32, 1] }}
          onClick={onOpenCreate}
          className="relative overflow-hidden h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm self-start sm:self-auto cursor-pointer leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          <UserPlus className="h-3.5 w-3.5 shrink-0 relative z-10" />
          <span className="relative z-10">Provision User</span>
        </motion.button>
      </div>

      {/* User Directory Table */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b border-border text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Corporate Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Department / Title</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Security</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      <span>Loading user directory...</span>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const initials = `${u.profile?.first_name?.[0] || ''}${u.profile?.last_name?.[0] || ''}`.toUpperCase();
                  const isAdmin = u.role_id?.name === 'ADMIN';

                  return (
                    <tr
                      key={u._id}
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-[#790B13] text-[#FFF0DC] shadow-[inset_0_1px_0_rgba(255,240,220,0.28)] dark:bg-[rgba(121,11,19,0.34)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.52)] font-bold text-[11px] flex items-center justify-center shrink-0">
                            {initials || 'U'}
                          </div>
                          <div>
                            <div className="font-bold text-foreground group-hover:text-primary transition-colors">
                              {u.profile?.first_name} {u.profile?.last_name}
                            </div>
                            <div className="text-[11px] font-mono text-muted-foreground">
                              @{u.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-foreground/90 font-mono text-[11px]">
                        {u.email}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${isAdmin
                              ? 'bg-[rgba(121,11,19,0.12)] text-[#790B13] dark:bg-[rgba(121,11,19,0.36)] dark:text-[#FFF0DC]'
                              : 'bg-[rgba(74,17,26,0.06)] text-[#4A111A]/85 dark:bg-[#FFF0DC]/[0.07] dark:text-[#FFF0DC]/80'
                            }`}
                        >
                          <Shield className="h-3 w-3" />
                          {u.role_id?.display_name || u.role_id?.name || 'Unassigned'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        <div>{u.profile?.title || '—'}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {u.profile?.department || '—'}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {getStatusBadge(u.status)}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground text-[11px]">
                        {u.security?.failed_login_attempts ? (
                          <span className="text-[#790B13] dark:text-[#FFF0DC] font-semibold">
                            {u.security.failed_login_attempts} failed
                          </span>
                        ) : (
                          <span className="text-[#4A111A] dark:text-[#FFF0DC] flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Healthy
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {u.status === 'PENDING_SETUP' && (
                            <motion.button
                              whileTap={{ scale: 0.955 }}
                              onClick={() => onToggleUserStatus(u)}
                              title="Approve & Activate Operator"
                              className="h-7 px-2.5 mr-1 rounded-md bg-[#790B13] hover:bg-[#4A111A] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/90 dark:text-[#0B090A] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3 shrink-0" />
                              Approve
                            </motion.button>
                          )}

                          <motion.button
                            whileTap={{ scale: 0.955 }}
                            onClick={() => onOpenEdit(u)}
                            title="Edit User"
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </motion.button>

                          <motion.button
                            whileTap={{ scale: 0.955 }}
                            onClick={() => onOpenResetPassword(u)}
                            title="Reset Password"
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-[#790B13] dark:hover:text-[#FFF0DC] transition-colors cursor-pointer"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </motion.button>

                          <motion.button
                            whileTap={{ scale: 0.955 }}
                            onClick={() => onToggleUserStatus(u)}
                            title={u.status === 'ACTIVE' ? 'Suspend Account' : 'Activate Account'}
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                          >
                            {u.status === 'ACTIVE' ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5" />
                            )}
                          </motion.button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20 text-xs text-muted-foreground">
          <div>
            Showing{' '}
            <span className="font-semibold text-foreground">
              {users.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-foreground">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{' '}
            of <span className="font-semibold text-foreground">{pagination.total}</span> users
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              whileTap={{ scale: 0.955 }}
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1 || isLoading}
              className="p-1.5 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Previous page"
              title="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </motion.button>
            <span className="px-2 font-mono font-medium text-[11px]">
              {pagination.page} / {pagination.pages || 1}
            </span>
            <motion.button
              whileTap={{ scale: 0.955 }}
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.pages || isLoading}
              className="p-1.5 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Next page"
              title="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};
