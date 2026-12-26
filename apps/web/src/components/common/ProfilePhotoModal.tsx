import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { Camera, Upload, Trash2, X, Check } from '../icons';
import { useAuth } from '../../context/AuthContext';
import { AnalystAvatar } from '../common/AnalystAvatar';
import { MotionModal } from './MotionModal';
import { useReducedMotionPreference } from '../../lib/motion';

interface ProfilePhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ALLOWED_AVATAR_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export const ProfilePhotoModal: React.FC<ProfilePhotoModalProps> = ({ isOpen, onClose }) => {
  const { user, updateAvatar } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isReduced = useReducedMotionPreference();
  const [previewUrl, setPreviewUrl] = useState<string | null>(user?.profile?.avatar_url || null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPreviewUrl(user?.profile?.avatar_url || null);
      setError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [isOpen, user?.profile?.avatar_url]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setError('Please select a valid PNG, JPEG, or WebP image.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('Image file size must be less than 2MB.');
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    updateAvatar(previewUrl);
    onClose();
  };

  const handleRemove = () => {
    setPreviewUrl(null);
    updateAvatar(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <MotionModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClassName="max-w-md"
      zIndexClassName="z-[100000]"
      backdropClassName="bg-[#0B090A]/60 select-none"
      className="rounded-2xl border border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[#FFF0DC]/95 dark:bg-[#171416]/95 shadow-2xl p-6 relative overflow-hidden"
      ariaLabel="Analyst Profile Picture"
    >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#4A111A]/20 dark:border-[#4A111A]/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#790B13]/10 dark:bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#171416] dark:text-[#FFF0DC]">
                    Analyst Profile Picture
                  </h3>
                  <p className="text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/70 font-mono">
                    Upload a custom headshot or use default portrait
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-[#4A111A]/75 dark:text-[#FFF0DC]/70 hover:text-[#171416] dark:hover:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                aria-label="Close modal"
              >
                <X className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* Avatar Preview Display */}
            <div className="py-6 flex flex-col items-center justify-center gap-4">
              <div className="relative group">
                <AnalystAvatar
                  avatarUrl={previewUrl || undefined}
                  firstName={user?.profile?.first_name}
                  lastName={user?.profile?.last_name}
                  username={user?.username}
                  size="lg"
                  className="w-24 h-24 rounded-2xl shadow-lg ring-2 ring-border"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 rounded-2xl bg-[#0B090A]/50 text-[#FFF0DC] flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Upload className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-mono font-medium">Change</span>
                </button>
              </div>

              <div className="text-center">
                <p className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]">
                  {previewUrl ? 'Custom Analyst Picture' : 'Default SOC Headshot Active'}
                </p>
                <p className="text-[11px] text-[#4A111A]/75 dark:text-[#FFF0DC]/70 font-mono mt-0.5">
                  Supports PNG, JPG, or WebP up to 2MB
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-[#790B13]/10 border border-[var(--line)] text-xs font-mono text-[#790B13] text-center w-full">
                  {error}
                </div>
              )}

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-[#4A111A]/20 dark:border-[#4A111A]/50 flex items-center justify-between gap-3">
              {previewUrl ? (
                <motion.button
                  whileTap={isReduced ? {} : { scale: 0.975 }}
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-medium text-[#790B13] hover:bg-[#790B13]/10 whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset to Default</span>
                </motion.button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <motion.button
                  whileTap={isReduced ? {} : { scale: 0.975 }}
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[#FFF0DC]/80 dark:bg-[#171416] text-xs font-mono font-medium text-[#171416] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>Upload Image</span>
                </motion.button>

                <motion.button
                  whileTap={isReduced ? {} : { scale: 0.975 }}
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#790B13] dark:bg-[#790B13] text-[#FFF0DC] text-xs font-mono font-semibold shadow-xs hover:bg-[#790B13] dark:hover:bg-[#790B13] whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Save</span>
                </motion.button>
              </div>
            </div>
    </MotionModal>
  );
};
