import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  KeyRound,
  ShieldBan,
  Power,
  Copy,
  Check,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { IEndpoint } from '../../types/endpoint';
import {
  toggleEndpointStatus,
  rotateEndpointKey,
  revokeEndpointAgent,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import {
  modalBackdropVariants,
  modalDialogVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';

export type ActionDialogType = 'TOGGLE_STATUS' | 'ROTATE_KEY' | 'REVOKE' | null;

interface EndpointActionDialogProps {
  endpoint: IEndpoint | null;
  actionType: ActionDialogType;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedEndpoint?: IEndpoint) => void;
}

export const EndpointActionDialog: React.FC<EndpointActionDialogProps> = ({
  endpoint,
  actionType,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Key rotation display state
  const [rotatedKey, setRotatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);

  if (!isOpen || !endpoint || !actionType) return null;

  const isDisabling = !endpoint.is_disabled;

  const handleCopyKey = () => {
    if (!rotatedKey) return;
    navigator.clipboard.writeText(rotatedKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (actionType === 'TOGGLE_STATUS') {
        const updated = await toggleEndpointStatus(authFetch, endpoint.endpoint_id, isDisabling);
        toast.success(`Endpoint ${endpoint.hostname} ${isDisabling ? 'disabled' : 'enabled'}`);
        onSuccess(updated);
        onClose();
      } else if (actionType === 'ROTATE_KEY') {
        const result = await rotateEndpointKey(authFetch, endpoint.endpoint_id);
        toast.success('Agent API key rotated successfully');
        setRotatedKey(result.agent_api_key);
        onSuccess();
      } else if (actionType === 'REVOKE') {
        await revokeEndpointAgent(authFetch, endpoint.endpoint_id);
        toast.warning(`Endpoint ${endpoint.hostname} revoked`);
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      const msg = err.message || 'Operation failed';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDoneKeyRotation = () => {
    setRotatedKey(null);
    onClose();
  };

  const isReduced = useReducedMotionPreference();
  const accessibleBackdrop = getAccessibleVariants(modalBackdropVariants, isReduced);
  const accessibleDialog = getAccessibleVariants(modalDialogVariants, isReduced);

  return (
    <AnimatePresence>
      {isOpen && endpoint && (
        <motion.div
          key="endpoint-action-backdrop"
          variants={accessibleBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70 p-4"
          onClick={onClose}
        >
          <motion.div
            key="endpoint-action-dialog"
            variants={accessibleDialog}
            initial="initial"
            animate="animate"
            exit="exit"
            className="relative w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => {
                setRotatedKey(null);
                onClose();
              }}
              className="absolute top-4 right-4 h-7 w-7 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            {/* 1. KEY ROTATION RESULT MODAL */}
            {actionType === 'ROTATE_KEY' && rotatedKey ? (
              <div>
                <div className="flex items-center gap-3 text-status-online mb-3">
                  <div className="rounded-lg p-2 bg-surface-elevated text-status-online border border-border">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground tracking-tight">API Key Rotated Successfully</h3>
                </div>

                <p className="text-xs text-muted-foreground mb-4">
                  A new high-entropy HMAC key has been generated for endpoint{' '}
                  <span className="font-mono text-foreground font-semibold">{endpoint.hostname}</span>.
                  Update your Windows Agent configuration with this key.
                </p>

                <div className="rounded-lg border border-severity-medium/30 bg-severity-medium/10 p-3.5 mb-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-severity-medium mb-1">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Security Notice: One-Time Display</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    For security compliance, plaintext keys are never stored in SentinelX database. This key
                    will not be visible again once you close this dialog.
                  </p>
                </div>

                <div className="space-y-2 mb-6">
                  <label className="text-xs font-medium text-muted-foreground">New Agent API Key</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={rotatedKey}
                      className="h-9 flex-1 rounded-lg border border-border bg-surface-elevated px-3 font-mono text-xs text-foreground select-all focus:outline-none"
                    />
                    <button
                      onClick={handleCopyKey}
                      className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-status-online" />
                          <span className="text-status-online font-semibold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleDoneKeyRotation}
                    className="h-8 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                  >
                    I have securely saved this key
                  </button>
                </div>
              </div>
            ) : (
              /* 2. CONFIRMATION MODAL */
              <div>
                <div className="flex items-center gap-3 mb-4">
                  {actionType === 'TOGGLE_STATUS' && (
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${isDisabling
                          ? 'border-severity-medium/30 bg-severity-medium/15 text-severity-medium'
                          : 'border-status-online/30 bg-status-online/15 text-status-online'
                        }`}
                    >
                      <Power className="h-5 w-5" />
                    </div>
                  )}
                  {actionType === 'ROTATE_KEY' && (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-primary/15 text-primary">
                      <KeyRound className="h-5 w-5" />
                    </div>
                  )}
                  {actionType === 'REVOKE' && (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-severity-critical/15 text-severity-critical">
                      <ShieldBan className="h-5 w-5" />
                    </div>
                  )}

                  <div>
                    <h3 className="text-base font-semibold text-foreground tracking-tight">
                      {actionType === 'TOGGLE_STATUS' &&
                        (isDisabling ? 'Disable Endpoint Ingestion' : 'Enable Endpoint Ingestion')}
                      {actionType === 'ROTATE_KEY' && 'Rotate Agent API Key'}
                      {actionType === 'REVOKE' && 'Revoke Agent Credentials'}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono">
                      {endpoint.hostname} ({endpoint.endpoint_id})
                    </p>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground space-y-2 mb-4 leading-relaxed">
                  {actionType === 'TOGGLE_STATUS' && (
                    <>
                      {isDisabling ? (
                        <p>
                          Disabling this endpoint will immediately reject incoming security telemetry and
                          CES event batches at the Ingestion Gateway.
                          <strong className="block mt-1 text-foreground">
                            Note: Existing agent credentials will NOT be revoked and can be re-enabled at any time.
                          </strong>
                        </p>
                      ) : (
                        <p>
                          Re-enabling this endpoint will allow the agent to resume transmitting security events
                          and telemetry to the Ingestion Gateway without requiring re-enrollment.
                        </p>
                      )}
                    </>
                  )}

                  {actionType === 'ROTATE_KEY' && (
                    <p>
                      Rotating the agent API key will immediately invalidate the current key. You will be
                      presented with a new API key that must be configured on the Windows agent host to
                      restore connectivity.
                    </p>
                  )}

                  {actionType === 'REVOKE' && (
                    <div className="rounded-lg border border-[var(--line)] bg-severity-critical/10 p-3.5">
                      <p className="text-severity-critical font-medium">
                        Warning: This action is permanent and cannot be undone.
                      </p>
                      <p className="text-muted-foreground text-xs mt-1">
                        The agent credentials will be permanently invalidated. The agent will be immediately
                        disconnected and barred from authenticating or ingesting events. To reconnect this
                        host, a new enrollment token will need to be issued.
                      </p>
                    </div>
                  )}
                </div>

                {errorMessage && (
                  <div className="mb-4 rounded-lg border border-[var(--line)] bg-severity-critical/10 p-3 text-xs text-severity-critical font-medium">
                    {errorMessage}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isSubmitting}
                    className="h-8 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={isSubmitting}
                    className={`h-8 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium text-white transition-colors disabled:opacity-50 ${actionType === 'REVOKE'
                        ? 'border border-transparent bg-severity-critical hover:bg-severity-critical/90'
                        : actionType === 'TOGGLE_STATUS' && isDisabling
                          ? 'border border-severity-medium/30 bg-severity-medium hover:bg-severity-medium/90 text-foreground'
                          : 'bg-primary hover:bg-primary/90'
                      }`}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <span>
                        {actionType === 'TOGGLE_STATUS'
                          ? isDisabling
                            ? 'Disable Endpoint'
                            : 'Enable Endpoint'
                          : actionType === 'ROTATE_KEY'
                            ? 'Confirm & Rotate Key'
                            : 'Revoke Credentials'}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

