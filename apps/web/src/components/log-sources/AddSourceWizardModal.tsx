import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Plus,
  Terminal,
  Layers,
  Check,
  Loader2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Laptop,
  CheckCircle2,
} from '../icons';
import { IEndpoint } from '../../types/endpoint';
import { LogSourceDetails, CreateLogSourcePayload } from '../../types/logSource';
import {
  getEndpoints,
  createLogSource,
  createAgentEnrollmentToken,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { AnimatedSelect } from '../common/AnimatedSelect';
import { CopyStateIcon } from '../common/CopyButton';
import { MotionModal } from '../common';
import {
  EASING,
  tabPanelVariants,
  getAccessibleVariants,
  useReducedMotionPreference,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

interface AddSourceWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newSource?: LogSourceDetails) => void;
}

type WizardStep = 'integration' | 'mode' | 'config' | 'success';

interface PresetChannel {
  channel: string;
  provider: string;
  os_type: 'windows' | 'linux';
  name: string;
  description: string;
  defaultEventIds: number[];
}

const PRESET_CHANNELS: PresetChannel[] = [
  {
    channel: 'Security',
    provider: 'Microsoft-Windows-Security-Auditing',
    os_type: 'windows',
    name: 'Windows Security Event Log',
    description: 'Captures logon events (4624/4625), process creation (4688), and privilege escalations (4672).',
    defaultEventIds: [4624, 4625, 4688, 4672, 7045],
  },
  {
    channel: 'Microsoft-Windows-Sysmon/Operational',
    provider: 'Microsoft-Windows-Sysmon',
    os_type: 'windows',
    name: 'Windows Sysmon Activity Feed',
    description: 'Deep process execution (1), network connections (3), file creation (11), and registry modifications.',
    defaultEventIds: [1, 3, 7, 11, 13, 22],
  },
  {
    channel: 'System',
    provider: 'System',
    os_type: 'windows',
    name: 'Windows System Event Log',
    description: 'Hardware, driver, and system service installation events (7045) and unexpected shutdowns.',
    defaultEventIds: [7045, 1074, 6005, 6006],
  },
  {
    channel: '/var/log/audit/audit.log',
    provider: 'auditd',
    os_type: 'linux',
    name: 'Linux Auditd Daemon Feed',
    description: 'Linux kernel audit system monitoring syscalls, file access, execution, and user authentications.',
    defaultEventIds: [],
  },
];

export const AddSourceWizardModal: React.FC<AddSourceWizardModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const [step, setStep] = useState<WizardStep>('integration');
  const [selectedOS, setSelectedOS] = useState<'windows' | 'linux'>('windows');
  const [deploymentMode, setDeploymentMode] = useState<'enroll' | 'existing'>('enroll');

  // Existing Host State
  const [endpoints, setEndpoints] = useState<IEndpoint[]>([]);
  const [isLoadingEndpoints, setIsLoadingEndpoints] = useState<boolean>(false);
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>('');
  const [selectedPresetIndex, setSelectedPresetIndex] = useState<number>(0);
  const [sourceName, setSourceName] = useState<string>('');
  const [customChannel, setCustomChannel] = useState<string>('');
  const [customProvider, setCustomProvider] = useState<string>('');

  // Enrollment Token State
  const [enrollmentToken, setEnrollmentToken] = useState<string | null>(null);
  const [isGeneratingToken, setIsGeneratingToken] = useState<boolean>(false);
  const [copiedToken, setCopiedToken] = useState<boolean>(false);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [createdSource, setCreatedSource] = useState<LogSourceDetails | null>(null);

  // Fetch enrolled endpoints when modal opens or mode changes
  useEffect(() => {
    if (isOpen) {
      setIsLoadingEndpoints(true);
      getEndpoints(authFetch, { limit: 100 })
        .then((res) => {
          setEndpoints(res.endpoints || []);
          if (res.endpoints && res.endpoints.length > 0) {
            setSelectedEndpointId(res.endpoints[0].endpoint_id);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingEndpoints(false));
    }
  }, [isOpen, authFetch]);

  // Reset wizard on close
  const handleClose = () => {
    setStep('integration');
    setEnrollmentToken(null);
    setError(null);
    setCreatedSource(null);
    onClose();
  };

  // Generate Enrollment Token
  const handleGenerateToken = async () => {
    try {
      setIsGeneratingToken(true);
      setError(null);
      const res = await createAgentEnrollmentToken(authFetch, {
        description: `Endpoint Enrollment - ${selectedOS.toUpperCase()}`,
        expires_in_hours: 24,
      });
      setEnrollmentToken(res.token);
    } catch (err: any) {
      setError(err.message || 'Failed to generate enrollment token');
    } finally {
      setIsGeneratingToken(false);
    }
  };

  const handleCopy = (text: string, type: 'token' | 'script') => {
    navigator.clipboard.writeText(text);
    if (type === 'token') {
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } else {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    }
    toast.info(
      type === 'token' ? 'Enrollment token copied' : 'PowerShell command copied',
      'Copied to Clipboard'
    );
  };

  // Create Channel on Existing Host
  const handleCreateChannel = async () => {
    if (!selectedEndpointId) {
      setError('Please select an active host');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const targetPreset = PRESET_CHANNELS[selectedPresetIndex];
      const payload: CreateLogSourcePayload = {
        endpoint_id: selectedEndpointId,
        name: sourceName.trim() || `${targetPreset.name}`,
        provider: customProvider.trim() || targetPreset.provider,
        channel: customChannel.trim() || targetPreset.channel,
        os_type: selectedOS,
        filter_rules: {
          included_event_ids: targetPreset.defaultEventIds,
          max_batch_size: 50,
          flush_interval_sec: 5,
        },
      };

      const newSrc = await createLogSource(authFetch, payload);
      setCreatedSource(newSrc);
      setStep('success');
      toast.success(
        `Registered channel ${newSrc.channel} for host ${newSrc.hostname}`,
        'Source Configured'
      );
      onSuccess(newSrc);
    } catch (err: any) {
      setError(err.message || 'Failed to create log source');
    } finally {
      setIsSubmitting(false);
    }
  };

  const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  const gatewayUrl =
    configuredApiUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

  const powerShellEnrollCmd = enrollmentToken
    ? `$env:SENTINELX_ENROLLMENT_TOKEN='${enrollmentToken}'; .\\sentinelx-agent.exe enroll --gateway ${gatewayUrl}`
    : '';

  return (
    <MotionModal
      isOpen={isOpen}
      onClose={handleClose}
      maxWidthClassName="max-w-xl"
      ariaLabel="Register Log Source"
      className="p-6 overflow-hidden font-mono"
    >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#4A111A]/20 dark:border-[#4A111A]/45">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-[var(--line)]">
                <Plus className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                  Register Log Source
                </h3>
                <span className="text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/70">
                  Configure telemetry feeds feeding the SentinelX detection pipeline
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="h-8 w-8 min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center text-[#4A111A]/75 hover:text-[#0B090A] dark:text-[#FFF0DC]/70 dark:hover:text-[#FFF0DC] hover:bg-[#4A111A]/10/60 dark:hover:bg-[#FFF0DC]/[0.06] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Close modal"
            >
              <X className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Stepper Wizard Indicator (Figma Flow 33 progress hairline) */}
          <div className="relative py-3 border-b border-[#4A111A]/20 dark:border-[#4A111A]/45 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'px-2 py-0.5 rounded-md font-semibold transition-colors duration-150',
                  step === 'integration'
                    ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#790B13]'
                    : 'bg-[#4A111A]/10/60 dark:bg-[#FFF0DC]/[0.06] text-[#4A111A]/75 dark:text-[#FFF0DC]/70'
                )}
              >
                1. Platform
              </span>
              <span className="text-[#4A111A]/75 dark:text-[#FFF0DC]/70">→</span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-md font-semibold transition-colors duration-150',
                  step === 'mode' || step === 'config'
                    ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#790B13]'
                    : 'bg-[#4A111A]/10/60 dark:bg-[#FFF0DC]/[0.06] text-[#4A111A]/75 dark:text-[#FFF0DC]/70'
                )}
              >
                2. Deployment
              </span>
              <span className="text-[#4A111A]/75 dark:text-[#FFF0DC]/70">→</span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-md font-semibold transition-colors duration-150',
                  step === 'success'
                    ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#790B13]'
                    : 'bg-[#4A111A]/10/60 dark:bg-[#FFF0DC]/[0.06] text-[#4A111A]/75 dark:text-[#FFF0DC]/70'
                )}
              >
                3. Verification
              </span>
            </div>
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{
                scaleX:
                  step === 'integration'
                    ? 0.33
                    : step === 'mode'
                      ? 0.58
                      : step === 'config'
                        ? 0.8
                        : 1,
              }}
              transition={{ duration: isReduced ? 0.01 : 0.24, ease: EASING.enter }}
              style={{ transformOrigin: 'left center' }}
              className="absolute inset-x-0 bottom-0 h-[2px] bg-[#790B13] dark:bg-[#FFF0DC] pointer-events-none"
            />
          </div>

          {/* Content */}
          <div className="py-4 space-y-4">
            {error && (
              <div className="p-3 rounded-xl border border-[var(--line)] bg-[#790B13]/10 dark:bg-[#790B13]/20 text-[#790B13] dark:text-[#FFF0DC] text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* STEP 1: INTEGRATION PLATFORM */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                variants={getAccessibleVariants(tabPanelVariants, isReduced)}
                initial="initial"
                animate="animate"
                exit="exit"
              >
            {step === 'integration' && (
              <div className="space-y-3">
                <span className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] block">
                  Select Supported Source Architecture
                </span>

                <div className="grid grid-cols-2 gap-3">
                  {/* Windows Agent Card */}
                  <div
                    onClick={() => setSelectedOS('windows')}
                    className={cn(
                      'p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between',
                      selectedOS === 'windows'
                        ? 'border-[var(--glass-border-highlight)] bg-[#790B13]/5 dark:bg-[#790B13]/10'
                        : 'border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/40 dark:bg-[#171416]/40 hover:border-[var(--glass-border-highlight)]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4A111A]/10 text-[#4A111A]">
                        <Laptop className="h-4 w-4" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20">
                        Active Support
                      </span>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-sm font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                        Windows Endpoint Agent
                      </h4>
                      <p className="text-[11px] text-[#4A111A]/75 dark:text-[#FFF0DC]/70 mt-1 leading-relaxed">
                        Native EvtQuery collection for Security, Sysmon, System, and PowerShell.
                      </p>
                    </div>
                  </div>

                  {/* Linux Agent Card */}
                  <div
                    onClick={() => setSelectedOS('linux')}
                    className={cn(
                      'p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between',
                      selectedOS === 'linux'
                        ? 'border-[var(--glass-border-highlight)] bg-[#790B13]/5 dark:bg-[#790B13]/10'
                        : 'border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/40 dark:bg-[#171416]/40 hover:border-[var(--glass-border-highlight)]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4A111A]/10 text-[#4A111A]">
                        <Terminal className="h-4 w-4" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20">
                        Active Support
                      </span>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-sm font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                        Linux Auditd / Syslog
                      </h4>
                      <p className="text-[11px] text-[#4A111A]/75 dark:text-[#FFF0DC]/70 mt-1 leading-relaxed">
                        Kernel audit log daemon stream (/var/log/audit) and system log collectors.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep('mode')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold font-mono bg-[#790B13] hover:bg-[#790B13] dark:bg-[#790B13] dark:hover:bg-[#790B13] text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span>Continue to Deployment</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: DEPLOYMENT MODE */}
            {step === 'mode' && (
              <div className="space-y-4">
                <span className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] block">
                  Choose Configuration Method
                </span>

                <div className="space-y-2.5">
                  <div
                    onClick={() => setDeploymentMode('enroll')}
                    className={cn(
                      'p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-start gap-3',
                      deploymentMode === 'enroll'
                        ? 'border-[var(--glass-border-highlight)] bg-primary/5 dark:bg-primary/[0.08]'
                        : 'border-[#4A111A]/25 dark:border-[#FFF0DC]/[0.08] hover:border-[#4A111A]/25 dark:hover:border-[#FFF0DC]/20'
                    )}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary mt-0.5">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                        Enroll a New Host / Telemetry Agent
                      </h4>
                      <p className="text-[11px] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mt-0.5">
                        Issue a cryptographically secure single-use enrollment token and run the SentinelX agent on the target machine.
                      </p>
                    </div>
                  </div>

                  <div
                    onClick={() => setDeploymentMode('existing')}
                    className={cn(
                      'p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-start gap-3',
                      deploymentMode === 'existing'
                        ? 'border-[var(--glass-border-highlight)] bg-primary/5 dark:bg-primary/[0.08]'
                        : 'border-[#4A111A]/25 dark:border-[#FFF0DC]/[0.08] hover:border-[#4A111A]/25 dark:hover:border-[#FFF0DC]/20'
                    )}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary mt-0.5">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                        Configure Additional Channel on Existing Host
                      </h4>
                      <p className="text-[11px] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mt-0.5">
                        Add Sysmon, System, or Application feeds to an already enrolled SentinelX endpoint.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep('integration')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#4A111A]/25 dark:border-[#FFF0DC]/10 text-[#171416] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/[0.06] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('config');
                      if (deploymentMode === 'enroll' && !enrollmentToken) {
                        handleGenerateToken();
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span>Configure Details</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: CONFIGURATION / ENROLLMENT INSTRUCTIONS */}
            {step === 'config' && (
              <div className="space-y-4">
                {deploymentMode === 'enroll' ? (
                  /* ENROLL NEW HOST VIEW */
                  <div className="space-y-3.5">
                    <span className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] block">
                      Enrollment Instructions ({selectedOS.toUpperCase()})
                    </span>

                    {/* Token Card */}
                    <div className="p-3.5 rounded-xl border border-[#4A111A]/25 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC]/50 dark:bg-[#0B090A]/20 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[#4A111A]/80 dark:text-[#FFF0DC]/70">
                        <span>Single-Use Enrollment Token (Valid for 24h)</span>
                        {enrollmentToken && (
                          <button
                            type="button"
                            onClick={() => handleCopy(enrollmentToken, 'token')}
                            className="inline-flex items-center justify-center gap-1 text-primary hover:underline whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                          >
                            <CopyStateIcon copied={copiedToken} size="md" />
                            <span>{copiedToken ? 'Copied' : 'Copy Token'}</span>
                          </button>
                        )}
                      </div>
                      <div className="font-mono text-xs font-bold text-[#0B090A] dark:text-[#FFF0DC] bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.06] p-2 rounded-lg border border-[#4A111A]/25 dark:border-[#FFF0DC]/10 select-all">
                        {isGeneratingToken ? (
                          <span className="flex items-center gap-2 text-[#4A111A]/60 font-normal">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Generating token...
                          </span>
                        ) : (
                          enrollmentToken || 'Failed to generate token'
                        )}
                      </div>
                    </div>

                    {/* One-Liner PowerShell / Terminal Execution */}
                    <div className="p-3.5 rounded-xl border border-[#4A111A]/25 dark:border-[#FFF0DC]/10 bg-[#0B090A] text-[#FFF0DC] space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-[#4A111A]/60">
                        <span>Terminal Enrollment Command</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(powerShellEnrollCmd, 'script')}
                          className="inline-flex items-center justify-center gap-1 hover:text-[#FFF0DC] whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                        >
                          <CopyStateIcon copied={copiedScript} size="md" />
                          <span>{copiedScript ? 'Copied' : 'Copy Command'}</span>
                        </button>
                      </div>
                      <pre className="font-mono text-xs text-[#4A111A] overflow-x-auto whitespace-pre-wrap leading-relaxed">
                        {powerShellEnrollCmd || 'Generating command...'}
                      </pre>
                    </div>

                    <div className="text-[11px] text-[#4A111A]/80 dark:text-[#4A111A]/70 space-y-1 bg-primary/5 p-3 rounded-xl border border-[var(--line)]">
                      <span className="font-semibold text-[#171416] dark:text-[#FFF0DC] block">
                        What happens next:
                      </span>
                      <p>
                        1. The Windows agent connects to SentinelX via secure handshake.
                      </p>
                      <p>
                        2. Default Windows Security Auditing feed (EventIDs 4624, 4625, 4688, 7045) is automatically provisioned and activated.
                      </p>
                      <p>
                        3. Telemetry streaming begins immediately with heartbeat health reporting.
                      </p>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setStep('mode')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#4A111A]/25 dark:border-[#FFF0DC]/10 text-[#171416] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/[0.06] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                        <span>Back</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStep('success');
                          onSuccess();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <span>Done</span>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ATTACH CHANNEL TO EXISTING ENROLLED HOST */
                  <div className="space-y-3.5">
                    {/* Host Selection */}
                    <div>
                      <label className="block text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] mb-1.5">
                        Target Enrolled Host
                      </label>
                      {isLoadingEndpoints ? (
                        <div className="p-3 text-xs text-[#4A111A]/60 flex items-center gap-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Discovering enrolled endpoints...</span>
                        </div>
                      ) : endpoints.length > 0 ? (
                        <AnimatedSelect
                          options={endpoints.map((ep) => ({
                            value: ep.endpoint_id,
                            label: `${ep.hostname} (${ep.os_family}) - ${ep.environment || 'PROD'}`,
                          }))}
                          value={selectedEndpointId}
                          onChange={(val) => setSelectedEndpointId(val)}
                          className="w-full"
                        />
                      ) : (
                        <div className="p-3 text-xs text-[#4A111A] bg-[#4A111A]/10 border border-[#4A111A]/20 rounded-xl">
                          No enrolled endpoints found. Please enroll an endpoint first.
                        </div>
                      )}
                    </div>

                    {/* Feed Preset Channel Selection */}
                    <div>
                      <label className="block text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] mb-1.5">
                        Telemetry Channel
                      </label>
                      <div className="space-y-2">
                        {PRESET_CHANNELS.filter((p) => p.os_type === selectedOS).map((preset, idx) => (
                          <div
                            key={preset.channel}
                            onClick={() => {
                              setSelectedPresetIndex(idx);
                              setSourceName(preset.name);
                              setCustomChannel(preset.channel);
                              setCustomProvider(preset.provider);
                            }}
                            className={cn(
                              'p-3 rounded-xl border transition-all cursor-pointer',
                              selectedPresetIndex === idx
                                ? 'border-[var(--glass-border-highlight)] bg-primary/5 dark:bg-primary/[0.08]'
                                : 'border-[#4A111A]/25 dark:border-[#FFF0DC]/[0.08] hover:border-[#4A111A]/25 dark:hover:border-[#FFF0DC]/20'
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                                {preset.name}
                              </span>
                              <span className="text-[10px] font-mono text-[#4A111A]/60">
                                {preset.channel}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mt-0.5">
                              {preset.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setStep('mode')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#4A111A]/25 dark:border-[#FFF0DC]/10 text-[#171416] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/[0.06] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                        <span>Back</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting || endpoints.length === 0}
                        onClick={handleCreateChannel}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                            <span>Registering...</span>
                          </>
                        ) : (
                          <>
                            <span>Register Channel Feed</span>
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: SUCCESS CONFIRMATION */}
            {step === 'success' && (
              <div className="py-6 text-center space-y-4">
                <motion.div
                  initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.22, ease: EASING.enter }}
                  className="flex h-12 w-12 mx-auto items-center justify-center rounded-2xl bg-[#4A111A]/10 text-[#4A111A] border border-[#4A111A]/25"
                >
                  <CheckCircle2 className="h-6 w-6" />
                </motion.div>
                <div>
                  <h3 className="text-base font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                    Log Source Ready for Ingestion
                  </h3>
                  <p className="text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mt-1 max-w-sm mx-auto">
                    The source telemetry configuration has been recorded. Events matching the filter rules will appear in real time.
                  </p>
                  {createdSource && (
                    <div className="mt-2 text-[11px] font-mono text-primary bg-primary/10 py-1 px-2.5 rounded-lg inline-block border border-[var(--line)]">
                      ID: {createdSource.source_id}
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-[#FFF0DC] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Return to Log Sources Inventory
                  </button>
                </div>
              </div>
            )}
              </motion.div>
            </AnimatePresence>
          </div>
    </MotionModal>
  );
};
