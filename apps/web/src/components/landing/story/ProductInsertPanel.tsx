import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ProductInsertConfig } from './storyboard';
import { ConsoleModuleId, InteractiveSocConsole } from './InteractiveSocConsole';

export interface ProductInsertPanelProps {
  config: ProductInsertConfig;
  isReduced: boolean;
}

function resolveModuleFromRoute(route: string): ConsoleModuleId {
  const clean = route.replace(/^\//, '') as ConsoleModuleId;
  const allowed: ConsoleModuleId[] = [
    'dashboard',
    'alerts',
    'incidents',
    'events',
    'endpoints',
    'log-sources',
    'threat-intel',
    'mitre-attack',
    'detection-rules',
    'playbooks',
    'reports',
  ];
  return allowed.includes(clean) ? clean : 'dashboard';
}

/**
 * ProductInsertPanel — Renders a compact, live interactive SentinelX module
 * widget directly inside the narrative beats (Beat 02 Endpoints, Beat 07 Alerts),
 * replacing static PNG screenshots with real filtering, search, and row inspection.
 */
export const ProductInsertPanel: React.FC<ProductInsertPanelProps> = ({
  config,
  isReduced,
}) => {
  const [activeModule, setActiveModule] = useState<ConsoleModuleId>(() =>
    resolveModuleFromRoute(config.route)
  );

  return (
    <motion.div
      initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: false, amount: 0.2 }}
      transition={{ duration: isReduced ? 0.16 : 0.56, ease: [0.23, 1, 0.32, 1] }}
      className="w-full"
    >
      <InteractiveSocConsole
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        isReduced={isReduced}
        embedded
        embeddedTitle={config.title}
      />
    </motion.div>
  );
};
