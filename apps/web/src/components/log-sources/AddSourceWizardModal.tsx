import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  Terminal,
  Layers,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Laptop,
  CheckCircle2,
} from 'lucide-react';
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
import { useReducedMotionPreference } from '../../lib/motion';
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

  const gatewayUrl =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:3000`
      : 'http://localhost:3000';

  const powerShellEnrollCmd = enrollmentToken
    ? `.\\sentinelx-agent.exe enroll --token ${enrollmentToken} --gateway ${gatewayUrl}`
    : '';

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 bg-black/60 cursor-pointer"
        />

        {/* Modal Surface */}
        <motion.div
          initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 w-full max-w-xl rounded-2xl border border-[#E4E2DC] dark:border-[#1E222B] bg-white dark:bg-[#0D1017] p-6 shadow-2xl overflow-hidden font-mono"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#E4E2DC] dark:border-[#1E222B]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-[var(--line)]">
                <Plus className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#181A20] dark:text-[#F4F5F8]">
                  Register Log Source
                </h3>
                <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF]">
                  Configure telemetry feeds feeding the SentinelX detection pipeline
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="h-8 w-8 min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center text-[#646C7B] hover:text-[#181A20] dark:text-[#A6AFBF] dark:hover:text-white hover:bg-[#E4E2DC]/60 dark:hover:bg-white/[0.06] active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Close modal"
            >
              <X className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Stepper Wizard Indicator */}
          <div className="flex items-center gap-2 py-3 border-b border-[#E4E2DC] dark:border-[#1E222B] text-xs">
            <span
              className={cn(
                'px-2 py-0.5 rounded-md font-semibold',
                step === 'integration'
                  ? 'bg-[#E52D20] text-white dark:bg-[#F04444]'
                  : 'bg-[#E4E2DC]/60 dark:bg-white/[0.06] text-[#646C7B] dark:text-[#A6AFBF]'
              )}
            >
              1. Platform
            </span>
            <span className="text-[#646C7B] dark:text-[#A6AFBF]">→</span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-md font-semibold',
                step === 'mode' || step === 'config'
                  ? 'bg-[#E52D20] text-white dark:bg-[#F04444]'
                  : 'bg-[#E4E2DC]/60 dark:bg-white/[0.06] text-[#646C7B] dark:text-[#A6AFBF]'
              )}
            >
              2. Deployment
            </span>
            <span className="text-[#646C7B] dark:text-[#A6AFBF]">→</span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-md font-semibold',
                step === 'success'
                  ? 'bg-[#E52D20] text-white dark:bg-[#F04444]'
                  : 'bg-[#E4E2DC]/60 dark:bg-white/[0.06] text-[#646C7B] dark:text-[#A6AFBF]'
              )}
            >
              3. Verification
            </span>
          </div>

          {/* Content */}
          <div className="py-4 space-y-4">
            {error && (
              <div className="p-3 rounded-xl border border-[var(--line)] bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* STEP 1: INTEGRATION PLATFORM */}
            {step === 'integration' && (
              <div className="space-y-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] block">
                  Select Supported Source Architecture
                </span>

                <div className="grid grid-cols-2 gap-3">
                  {/* Windows Agent Card */}
                  <div
                    onClick={() => setSelectedOS('windows')}
                    className={cn(
                      'p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between',
                      selectedOS === 'windows'
                        ? 'border-[var(--glass-border-highlight)] bg-[#E52D20]/5 dark:bg-[#F04444]/10'
                        : 'border-[#E4E2DC] dark:border-[#1E222B] bg-[#F7F5EE]/40 dark:bg-[#12151D]/40 hover:border-[var(--glass-border-highlight)]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                        <Laptop className="h-4 w-4" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Active Support
                      </span>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-sm font-bold text-[#181A20] dark:text-[#F4F5F8]">
                        Windows Endpoint Agent
                      </h4>
                      <p className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] mt-1 leading-relaxed">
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
                        ? 'border-[var(--glass-border-highlight)] bg-[#E52D20]/5 dark:bg-[#F04444]/10'
                        : 'border-[#E4E2DC] dark:border-[#1E222B] bg-[#F7F5EE]/40 dark:bg-[#12151D]/40 hover:border-[var(--glass-border-highlight)]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                        <Terminal className="h-4 w-4" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Active Support
                      </span>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-sm font-bold text-[#181A20] dark:text-[#F4F5F8]">
                        Linux Auditd / Syslog
                      </h4>
                      <p className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] mt-1 leading-relaxed">
                        Kernel audit log daemon stream (/var/log/audit) and system log collectors.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep('mode')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold font-mono bg-[#E52D20] hover:bg-[#c92115] dark:bg-[#F04444] dark:hover:bg-[#d63b3b] text-white whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                <span className="text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] block">
                  Choose Configuration Method
                </span>

                <div className="space-y-2.5">
                  <div
                    onClick={() => setDeploymentMode('enroll')}
                    className={cn(
                      'p-3.5 rounded-xl border-2 transition-all cursor-pointer flex items-start gap-3',
                      deploymentMode === 'enroll'
                        ? 'border-[var(--glass-border-highlight)] bg-primary/5 dark:bg-primary/[0.08]'
                        : 'border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20'
                    )}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary mt-0.5">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Enroll a New Host / Telemetry Agent
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-[#A6AFBF] mt-0.5">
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
                        : 'border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20'
                    )}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary mt-0.5">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Configure Additional Channel on Existing Host
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-[#A6AFBF] mt-0.5">
                        Add Sysmon, System, or Application feeds to an already enrolled SentinelX endpoint.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep('integration')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-white whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                    <span className="text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] block">
                      Enrollment Instructions ({selectedOS.toUpperCase()})
                    </span>

                    {/* Token Card */}
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-black/20 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A6AFBF]">
                        <span>Single-Use Enrollment Token (Valid for 24h)</span>
                        {enrollmentToken && (
                          <button
                            type="button"
                            onClick={() => handleCopy(enrollmentToken, 'token')}
                            className="inline-flex items-center justify-center gap-1 text-primary hover:underline whitespace-nowrap select-none leading-none active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                          >
                            {copiedToken ? <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
                            <span>{copiedToken ? 'Copied' : 'Copy Token'}</span>
                          </button>
                        )}
                      </div>
                      <div className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-white/[0.06] p-2 rounded-lg border border-slate-200 dark:border-white/10 select-all">
                        {isGeneratingToken ? (
                          <span className="flex items-center gap-2 text-slate-400 font-normal">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Generating token...
                          </span>
                        ) : (
                          enrollmentToken || 'Failed to generate token'
                        )}
                      </div>
                    </div>

                    {/* One-Liner PowerShell / Terminal Execution */}
                    <div className="p-3.5 rounded-xl border border-slate-900 dark:border-white/10 bg-slate-950 text-slate-200 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Terminal Enrollment Command</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(powerShellEnrollCmd, 'script')}
                          className="inline-flex items-center justify-center gap-1 hover:text-white whitespace-nowrap select-none leading-none active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                        >
                          {copiedScript ? <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
                          <span>{copiedScript ? 'Copied' : 'Copy Command'}</span>
                        </button>
                      </div>
                      <pre className="font-mono text-xs text-emerald-400 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                        {powerShellEnrollCmd || 'Generating command...'}
                      </pre>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-[#8E97A8] space-y-1 bg-primary/5 p-3 rounded-xl border border-[var(--line)]">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 block">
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
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-white whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                      <label className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-1.5">
                        Target Enrolled Host
                      </label>
                      {isLoadingEndpoints ? (
                        <div className="p-3 text-xs text-slate-400 flex items-center gap-2">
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
                        <div className="p-3 text-xs text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                          No enrolled endpoints found. Please enroll an endpoint first.
                        </div>
                      )}
                    </div>

                    {/* Feed Preset Channel Selection */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-1.5">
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
                                : 'border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20'
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                {preset.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {preset.channel}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-[#A6AFBF] mt-0.5">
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
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                        <span>Back</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting || endpoints.length === 0}
                        onClick={handleCreateChannel}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-white whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/25">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Log Source Ready for Ingestion
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#A6AFBF] mt-1 max-w-sm mx-auto">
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
                    className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-white inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Return to Log Sources Inventory
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
