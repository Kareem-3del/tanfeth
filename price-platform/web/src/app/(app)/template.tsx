'use client';
import { motion } from 'motion/react';

import { EASE } from '@/components/motion';

/** Re-mounts on every navigation inside the app, so each page rises gently into place. */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }}>
      {children}
    </motion.div>
  );
}
