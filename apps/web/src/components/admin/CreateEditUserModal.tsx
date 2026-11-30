import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, User, Mail, Lock, Briefcase, Building } from 'lucide-react';
import { AdminUser, AdminRole, UserStatus } from '../../types/admin';
import { AnimatedSelect } from '../common';

interface CreateEditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (userData: any) => Promise<void>;
  user: AdminUser | null;
  roles: AdminRole[];
}

export const CreateEditUserModal: React.FC<CreateEditUserModalProps> = ({
  isOpen,
  onClose,
  onSave,
  user,
  roles,
}) => {
  const isEditing = !!user;

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [roleId, setRoleId] = useState('');
  const [status, setStatus] = useState<UserStatus>('ACTIVE');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setUsername(user.username);
      setEmail(user.email);
      setFirstName(user.profile.first_name);
      setLastName(user.profile.last_name);
      setTitle(user.profile.title || '');
      setDepartment(user.profile.department || '');
      setRoleId(user.role_id?._id || '');
      setStatus(user.status);
      setPassword('');
      setError(null);
    } else {
      setUsername('');
      setEmail('');
      setPassword('');
      setFirstName('');
      setLastName('');
      setTitle('');
      setDepartment('');
      setRoleId(roles[0]?._id || '');
      setStatus('ACTIVE');
      setError(null);
    }
  }, [user, roles, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError('First and last name are required');
      return;
    }

    if (!isEditing) {
      if (!username.trim() || !email.trim() || !password) {
        setError('Username, email, and password are required for new accounts');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters with upper, lower, number, and special symbol');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      if (isEditing) {
        await onSave({
          first_name: firstName,
          last_name: lastName,
          title,
          department,
          role_id: roleId,
          status,
        });
      } else {
        await onSave({
          username,
          email,
          password,
          first_name: firstName,
          last_name: lastName,
          title,
          department,
          role_id: roleId,
          status,
        });
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save user account');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-lg rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {isEditing ? `Edit User: ${user?.username}` : 'Provision User Account'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isEditing ? 'Update profile, role assignment, or status' : 'Create credentials and assign administrative role'}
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
              <label className="block text-xs font-semibold text-muted-foreground mb-1">First Name *</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Sarah"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Last Name *</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Connor"
              />
            </div>
          </div>

          {!isEditing ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">Username *</label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="sconnor_sec"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">Corporate Email *</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="sconnor@enterprise.local"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">Temporary Password *</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="••••••••••••"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Must be at least 8 characters with uppercase, lowercase, numbers, and special symbols.
                </p>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Corporate Email</label>
              <input
                type="text"
                disabled
                value={email}
                className="w-full h-9 px-3 rounded-lg border border-border bg-muted/50 text-muted-foreground text-xs cursor-not-allowed"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Job Title</label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="Security Analyst"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Department</label>
              <div className="relative">
                <Building className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="SOC Operations"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Assigned Role *</label>
              <AnimatedSelect
                value={roleId}
                onChange={setRoleId}
                options={roles.map((r) => ({
                  value: r._id,
                  label: `${r.display_name} (${r.name})`,
                }))}
                size="md"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Account Status *</label>
              <AnimatedSelect
                value={status}
                onChange={(val) => setStatus(val as UserStatus)}
                options={[
                  { value: 'ACTIVE', label: 'ACTIVE' },
                  { value: 'SUSPENDED', label: 'SUSPENDED' },
                  { value: 'LOCKED', label: 'LOCKED' },
                  { value: 'PENDING_SETUP', label: 'PENDING_SETUP' },
                ]}
                size="md"
              />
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
              <span className="relative z-10">{isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Account'}</span>
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
};
