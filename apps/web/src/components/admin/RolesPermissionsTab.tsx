import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Shield,
  Users,
  Plus,
  Edit2,
  Trash2,
  Lock,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react';
import { AdminRole, PermissionCatalogItem } from '../../types/admin';

interface RolesPermissionsTabProps {
  roles: AdminRole[];
  catalog: PermissionCatalogItem[];
  onOpenCreate: () => void;
  onOpenEdit: (role: AdminRole) => void;
  onDeleteRole: (role: AdminRole) => Promise<void>;
  isLoading?: boolean;
}

const ALL_ACTIONS = ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] as const;

export const RolesPermissionsTab: React.FC<RolesPermissionsTabProps> = ({
  roles,
  catalog,
  onOpenCreate,
  onOpenEdit,
  onDeleteRole,
}) => {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?._id || '');
  const [roleToDelete, setRoleToDelete] = useState<AdminRole | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const selectedRole = roles.find((r) => r._id === selectedRoleId) || roles[0];

  const permissionsMap = React.useMemo(() => {
    const map: Record<string, Set<string>> = {};
    if (selectedRole?.permissions) {
      selectedRole.permissions.forEach((p) => {
        map[p.module] = new Set(p.actions);
      });
    }
    return map;
  }, [selectedRole]);

  const handleDeleteConfirm = async () => {
    if (!roleToDelete) return;
    try {
      setIsDeleting(true);
      await onDeleteRole(roleToDelete);
      setRoleToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-foreground">Role & Permission Directory</h3>
          <p className="text-xs text-muted-foreground">
            Manage granular module privileges, system roles, and assignable access tiers.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.95 }}
          onClick={onOpenCreate}
          className="group relative overflow-hidden h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Plus className="h-3.5 w-3.5 relative z-10 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
          <span className="relative z-10">Create Role</span>
        </motion.button>
      </div>

      {/* Role Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {roles.map((r) => {
          const isSelected = r._id === selectedRole?._id;
          return (
            <div
              key={r._id}
              onClick={() => setSelectedRoleId(r._id)}
              className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between space-y-3 ${
                isSelected
                  ? 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/30'
                  : 'border-border bg-card hover:border-primary/40 hover:bg-muted/30 shadow-sm'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-1">
                    {r.is_system_role ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-muted text-muted-foreground border border-border flex items-center gap-1">
                        <Lock className="h-2.5 w-2.5" /> System
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                        Custom
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3">
                  <h4 className="font-bold text-sm text-foreground">{r.display_name}</h4>
                  <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                    {r.name}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5">
                    {r.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground font-semibold">
                  <Users className="h-3.5 w-3.5" />
                  <span>{r.user_count} assigned</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenEdit(r);
                    }}
                    title="Edit Role"
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>

                  {!r.is_system_role && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setRoleToDelete(r);
                      }}
                      title={r.user_count > 0 ? 'Cannot delete: users are assigned' : 'Delete Role'}
                      className={`p-1 rounded transition-colors ${
                        r.user_count > 0
                          ? 'text-muted-foreground/40 cursor-not-allowed'
                          : 'hover:bg-muted text-muted-foreground hover:text-destructive'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Role Permission Matrix View */}
      {selectedRole && (
        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-foreground">
                  Effective Permissions: {selectedRole.display_name}
                </h4>
                {selectedRole.is_system_role && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-muted text-muted-foreground border border-border">
                    Immutable
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Matrix overview of functional operations permitted for accounts assigned to this role.
              </p>
            </div>

            <div className="text-xs text-muted-foreground">
              Total Modules Configured:{' '}
              <span className="font-bold text-foreground">
                {selectedRole.permissions?.length || 0}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border text-[11px] font-bold text-muted-foreground uppercase">
                <tr>
                  <th className="py-3 px-4">Functional Module</th>
                  <th className="py-3 px-4">Description</th>
                  {ALL_ACTIONS.map((action) => (
                    <th key={action} className="py-3 px-3 text-center w-24">
                      {action}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {catalog.map((item) => {
                  const activeActions = permissionsMap[item.module] || new Set();

                  return (
                    <tr key={item.module} className="hover:bg-muted/30">
                      <td className="py-3 px-4 font-bold text-foreground capitalize">
                        {item.module}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground text-xs">
                        {item.description}
                      </td>
                      {ALL_ACTIONS.map((action) => {
                        const isGranted = activeActions.has(action);
                        return (
                          <td key={action} className="py-3 px-3 text-center">
                            {isGranted ? (
                              <span className="inline-flex items-center justify-center h-6 w-6 rounded-md bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 mx-auto">
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center h-6 w-6 rounded-md text-muted-foreground/30 mx-auto">
                                <X className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {roleToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border w-full max-w-md rounded-xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-destructive/10 text-destructive">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-foreground">Delete Custom Role</h3>
                <p className="text-xs text-muted-foreground">
                  Confirm permanent removal of role &quot;{roleToDelete.display_name}&quot;
                </p>
              </div>
            </div>

            {roleToDelete.user_count > 0 ? (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs">
                <strong>Cannot Delete:</strong> This role is currently assigned to{' '}
                {roleToDelete.user_count} user(s). Reassign these users before deleting.
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                This action is irreversible and will remove all associated permission definitions.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setRoleToDelete(null)}
                disabled={isDeleting}
                className="px-3.5 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeleting || roleToDelete.user_count > 0}
                className="px-4 py-2 rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-bold transition-colors shadow-sm disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
