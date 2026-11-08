import React, { useState } from 'react';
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
        onSuccess(updated);
        onClose();
      } else if (actionType === 'ROTATE_KEY') {
        const result = await rotateEndpointKey(authFetch, endpoint.endpoint_id);
        setRotatedKey(result.agent_api_key);
        onSuccess();
      } else if (actionType === 'REVOKE') {
        await revokeEndpointAgent(authFetch, endpoint.endpoint_id);
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDoneKeyRotation = () => {
    setRotatedKey(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xl p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg glass-floating rounded-2xl border border-black/[0.1] dark:border-white/[0.15] p-6 shadow-glass-floating animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={() => {
            setRotatedKey(null);
            onClose();
          }}
          className="absolute top-4 right-4 rounded-full p-1.5 text-muted-foreground hover:bg-glass-interactive hover:text-foreground transition-all active:scale-[0.98]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* 1. KEY ROTATION RESULT MODAL */}
        {actionType === 'ROTATE_KEY' && rotatedKey ? (
          <div>
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400 mb-3">
              <div className="rounded-xl p-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 shadow-glass-glow-emerald">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-foreground tracking-tight">API Key Rotated Successfully</h3>
            </div>

            <p className="text-xs text-muted-foreground mb-4">
              A new high-entropy HMAC key has been generated for endpoint{' '}
              <span className="font-mono text-foreground font-semibold">{endpoint.hostname}</span>.
              Update your Windows Agent configuration with this key.
            </p>

            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 backdrop-blur-md p-3.5 mb-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300 mb-1">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Security Notice: One-Time Display</span>
              </div>
              <p className="text-[11px] text-amber-950/90 dark:text-amber-200/90 leading-relaxed">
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
                  className="glass-input flex-1 rounded-xl px-3 py-2 font-mono text-xs text-foreground select-all"
                />
                <button
                  onClick={handleCopyKey}
                  className="glass-interactive inline-flex items-center gap-1.5 rounded-xl border border-glass-border px-3.5 py-2 text-xs font-medium text-foreground transition-all"
                >
                  {copiedKey ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Copied</span>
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
                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary/90 transition-all shadow-md shadow-primary/30"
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
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    isDisabling
                      ? 'border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shadow-glass-glow-emerald'
                  }`}
                >
                  <Power className="h-5 w-5" />
                </div>
              )}
              {actionType === 'ROTATE_KEY' && (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary shadow-glass-glow-primary">
                  <KeyRound className="h-5 w-5" />
                </div>
              )}
              {actionType === 'REVOKE' && (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-600 dark:text-rose-400 shadow-glass-glow-critical">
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
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 backdrop-blur-md p-3.5">
                  <p className="text-rose-600 dark:text-rose-300 font-bold">
                    Warning: This action is permanent and cannot be undone.
                  </p>
                  <p className="text-rose-700 dark:text-rose-300 text-[11px] mt-1">
                    The agent credentials will be permanently invalidated. The agent will be immediately
                    disconnected and barred from authenticating or ingesting events. To reconnect this
                    host, a new enrollment token will need to be issued.
                  </p>
                </div>
              )}
            </div>

            {errorMessage && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 backdrop-blur-md p-3 text-xs text-rose-600 dark:text-rose-300">
                {errorMessage}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-glass-border">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="glass-pill px-4 py-1.5 text-xs text-foreground transition-all active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSubmitting}
                className={`rounded-full inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white transition-all shadow-md active:scale-[0.98] ${
                  actionType === 'REVOKE'
                    ? 'border border-rose-500/40 bg-rose-600 hover:bg-rose-700 shadow-rose-500/20'
                    : actionType === 'TOGGLE_STATUS' && isDisabling
                    ? 'border border-amber-500/40 bg-amber-600 hover:bg-amber-700 shadow-amber-500/20'
                    : 'bg-primary hover:bg-primary/90 shadow-primary/30 border border-primary/50'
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
      </div>
    </div>
  );
};

