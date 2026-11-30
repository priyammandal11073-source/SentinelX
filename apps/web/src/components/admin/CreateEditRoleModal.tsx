import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Shield, Check } from 'lucide-react';
import { AdminRole, PermissionCatalogItem } from '../../types/admin';

interface CreateEditRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (roleData: any) => Promise<void>;
  role: AdminRole | null;
  catalog: PermissionCatalogItem[];
}

const ALL_ACTIONS = ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] as const;

export const CreateEditRoleModal: React.FC<CreateEditRoleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  role,
  catalog,
}) => {
  const isEditing = !!role;

  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [permissionsMap, setPermissionsMap] = useState<Record<string, Set<string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDisplayName(role.display_name);
      setDescription(role.description);

      const map: Record<string, Set<string>> = {};
      role.permissions?.forEach((p) => {
        map[p.module] = new Set(p.actions);
      });
      setPermissionsMap(map);
      setError(null);
    } else {
      setName('');
      setDisplayName('');
      setDescription('');

      const map: Record<string, Set<string>> = {};
      // Default give READ on dashboard and alerts
      map['dashboard'] = new Set(['READ']);
      map['alerts'] = new Set(['READ']);
      setPermissionsMap(map);
      setError(null);
    }
  }, [role, isOpen]);

  if (!isOpen) return null;

  const toggleAction = (module: string, action: string) => {
    if (role?.is_system_role) return; // Prevent modifying built-in permissions

    setPermissionsMap((prev) => {
      const next = { ...prev };
      const currentSet = new Set(next[module] || []);

      if (currentSet.has(action)) {
        currentSet.delete(action);
      } else {
        currentSet.add(action);
      }

      if (currentSet.size === 0) {
        delete next[module];
      } else {
        next[module] = currentSet;
      }
      return next;
    });
  };

  const toggleRowAll = (module: string) => {
    if (role?.is_system_role) return;

    setPermissionsMap((prev) => {
      const next = { ...prev };
      const currentSet = next[module] || new Set();

      if (currentSet.size === ALL_ACTIONS.length) {
        delete next[module];
      } else {
        next[module] = new Set(ALL_ACTIONS);
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!displayName.trim() || !description.trim()) {
      setError('Display name and description are required');
      return;
    }

    if (!isEditing && !name.trim()) {
      setError('Role system name is required');
      return;
    }

    // Format permissions payload
    const permissionsPayload = Object.entries(permissionsMap).map(([module, actionSet]) => ({
      module,
      actions: Array.from(actionSet),
    }));

    try {
      setIsSubmitting(true);
      if (isEditing) {
        await onSave({
          display_name: displayName,
          description,
          permissions: role?.is_system_role ? undefined : permissionsPayload,
        });
      } else {
        await onSave({
          name: name.trim().toUpperCase(),
          display_name: displayName,
          description,
          permissions: permissionsPayload,
        });
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save role');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {isEditing ? `Edit Role: ${role?.display_name}` : 'Create Custom RBAC Role'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {role?.is_system_role
                  ? 'Built-in system role. Core permissions are immutable.'
                  : 'Configure role metadata and fine-grained functional privileges'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close modal"
          >
            <X className="h-5 w-5 shrink-0" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Role Name (Uppercase Identifier) *
              </label>
              <input
                type="text"
                disabled={isEditing}
                value={name}
                onChange={(e) => setName(e.target.value.toUpperCase())}
                required
                className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="TIER1_ANALYST"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Display Name *
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Tier 1 SOC Analyst"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Description *</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full p-2.5 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="Responsibilities and access scope of this role..."
            />
          </div>

          {/* Permission Matrix */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground">Functional Permission Matrix</label>
              {role?.is_system_role && (
                <span className="text-[11px] font-semibold text-amber-500">
                  Built-in role permissions are locked
                </span>
              )}
            </div>

            <div className="border border-border rounded-lg overflow-hidden bg-background">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-[11px] font-bold text-muted-foreground">
                  <tr>
                    <th className="py-2.5 px-3">Module</th>
                    {ALL_ACTIONS.map((action) => (
                      <th key={action} className="py-2.5 px-2 text-center w-16">
                        {action}
                      </th>
                    ))}
                    {!role?.is_system_role && (
                      <th className="py-2.5 px-2 text-center w-14">All</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-[11px]">
                  {catalog.map((item) => {
                    const activeActions = permissionsMap[item.module] || new Set();
                    const isRowAll = activeActions.size === ALL_ACTIONS.length;

                    return (
                      <tr key={item.module} className="hover:bg-muted/30">
                        <td className="py-2 px-3 font-sans font-medium text-foreground">
                          <div>{item.module}</div>
                          <div className="text-[10px] text-muted-foreground font-normal font-sans">
                            {item.description}
                          </div>
                        </td>
                        {ALL_ACTIONS.map((action) => {
                          const isGranted = activeActions.has(action);
                          return (
                            <td key={action} className="py-2 px-2 text-center">
                              <motion.button
                                whileHover={role?.is_system_role ? undefined : { scale: 1.15 }}
                                whileTap={role?.is_system_role ? undefined : { scale: 0.9 }}
                                type="button"
                                disabled={role?.is_system_role}
                                onClick={() => toggleAction(item.module, action)}
                                className={`h-6 w-6 rounded flex items-center justify-center mx-auto transition-colors ${isGranted
                                  ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                                  : 'border border-border text-transparent hover:border-[var(--glass-border-highlight)]'
                                  } ${role?.is_system_role ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                              >
                                {isGranted && <Check className="h-3.5 w-3.5" />}
                              </motion.button>
                            </td>
                          );
                        })}
                        {!role?.is_system_role && (
                          <td className="py-2 px-2 text-center">
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              type="button"
                              onClick={() => toggleRowAll(item.module)}
                              className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${isRowAll
                                ? 'bg-muted text-foreground border-border font-bold'
                                : 'text-muted-foreground border-transparent hover:text-foreground'
                                }`}
                            >
                              {isRowAll ? 'None' : 'All'}
                            </motion.button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="group relative overflow-hidden px-3.5 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="relative z-10">Cancel</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="submit"
              disabled={isSubmitting}
              className="group relative overflow-hidden px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors shadow-sm disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="relative z-10">{isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Role'}</span>
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
};
