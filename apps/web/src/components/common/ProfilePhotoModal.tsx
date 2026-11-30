import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Upload, Trash2, X, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AnalystAvatar } from '../common/AnalystAvatar';
import { useReducedMotionPreference } from '../../lib/motion';

interface ProfilePhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfilePhotoModal: React.FC<ProfilePhotoModalProps> = ({ isOpen, onClose }) => {
  const { user, updateAvatar } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isReduced = useReducedMotionPreference();
  const [previewUrl, setPreviewUrl] = useState<string | null>(user?.profile?.avatar_url || null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WEBP, or SVG).');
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

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/60 select-none"
          onClick={onClose}
        >
          <motion.div
            initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 450, damping: 32 }}
            className="w-full max-w-md rounded-2xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/95 dark:bg-[#11141C]/95 shadow-2xl p-6 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E2DC] dark:border-[#292E3A]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#E52D20]/10 dark:bg-[#FF4D4D]/15 text-[#E52D20] dark:text-[#FF4D4D] border border-[var(--line)]">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#121418] dark:text-[#FFFFFF]">
                    Analyst Profile Picture
                  </h3>
                  <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                    Upload a custom headshot or use default portrait
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#121418] dark:hover:text-[#FFFFFF] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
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
                  className="absolute inset-0 rounded-2xl bg-black/50 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Upload className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-mono font-medium">Change</span>
                </button>
              </div>

              <div className="text-center">
                <p className="text-xs font-semibold text-[#121418] dark:text-[#FFFFFF]">
                  {previewUrl ? 'Custom Analyst Picture' : 'Default SOC Headshot Active'}
                </p>
                <p className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">
                  Supports PNG, JPG, GIF or SVG up to 2MB
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-500/10 border border-[var(--line)] text-xs font-mono text-red-500 text-center w-full">
                  {error}
                </div>
              )}

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-[#E4E2DC] dark:border-[#292E3A] flex items-center justify-between gap-3">
              {previewUrl ? (
                <motion.button
                  whileHover={isReduced ? {} : { scale: 1.015 }}
                  whileTap={isReduced ? {} : { scale: 0.975 }}
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-medium text-rose-500 hover:bg-rose-500/10 whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset to Default</span>
                </motion.button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <motion.button
                  whileHover={isReduced ? {} : { scale: 1.015 }}
                  whileTap={isReduced ? {} : { scale: 0.975 }}
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#171B25] text-xs font-mono font-medium text-[#121418] dark:text-[#FFFFFF] hover:bg-[#F0EFEA] whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>Upload Image</span>
                </motion.button>

                <motion.button
                  whileHover={isReduced ? {} : { scale: 1.015 }}
                  whileTap={isReduced ? {} : { scale: 0.975 }}
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E52D20] dark:bg-[#FF4D4D] text-white text-xs font-mono font-semibold shadow-xs hover:bg-[#C92115] dark:hover:bg-[#E52D20] whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Save</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
