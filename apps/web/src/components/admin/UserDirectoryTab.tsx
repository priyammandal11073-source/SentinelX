import React from 'react';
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
} from 'lucide-react';
import { AdminUser, AdminRole, PaginationMeta } from '../../types/admin';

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
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            ACTIVE
          </span>
        );
      case 'LOCKED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/20">
            <Lock className="h-3 w-3" />
            LOCKED
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
            <AlertCircle className="h-3 w-3" />
            SUSPENDED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/20">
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

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="LOCKED">Locked</option>
            <option value="PENDING_SETUP">Pending Setup</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
          >
            <option value="">All Roles</option>
            {roles.map((r) => (
              <option key={r._id} value={r._id}>
                {r.display_name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onOpenCreate}
          className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm self-start sm:self-auto active:scale-[0.98]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Provision User</span>
        </button>
      </div>

      {/* User Directory Table */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b border-border text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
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
                          <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-bold text-[11px] flex items-center justify-center border border-primary/20 shrink-0">
                            {initials || 'U'}
                          </div>
                          <div>
                            <div className="font-bold text-foreground">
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
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            isAdmin
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                              : 'bg-muted text-muted-foreground border-border'
                          }`}
                        >
                          <Shield className="h-3 w-3" />
                          {u.role_id?.display_name || u.role_id?.name || 'Unassigned'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        <div>{u.profile?.title || '—'}</div>
                        <div className="text-[10px] text-muted-foreground/70">
                          {u.profile?.department || '—'}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {getStatusBadge(u.status)}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground text-[11px]">
                        {u.security?.failed_login_attempts ? (
                          <span className="text-amber-500 font-semibold">
                            {u.security.failed_login_attempts} failed
                          </span>
                        ) : (
                          <span className="text-emerald-500/80 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Healthy
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onOpenEdit(u)}
                            title="Edit User"
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            onClick={() => onOpenResetPassword(u)}
                            title="Reset Password"
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-amber-500 transition-colors"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </button>

                          <button
                            onClick={() => onToggleUserStatus(u)}
                            title={u.status === 'ACTIVE' ? 'Suspend Account' : 'Activate Account'}
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-primary transition-colors"
                          >
                            {u.status === 'ACTIVE' ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5" />
                            )}
                          </button>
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
            <button
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1 || isLoading}
              className="p-1.5 rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono font-medium text-[11px]">
              {pagination.page} / {pagination.pages || 1}
            </span>
            <button
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.pages || isLoading}
              className="p-1.5 rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
