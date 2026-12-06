import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { OtterLogo } from './OtterLogo';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  durationMs = 5500,
}) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, Math.max(1000, durationMs - 600));

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, durationMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, onComplete]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(onComplete, 350);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
        className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center px-6 select-none"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.86, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center text-center"
        >
          <OtterLogo className="w-40 sm:w-56 h-auto text-[#0F172A]" />

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.1, duration: 1.2, ease: 'easeOut' }}
            className="mt-6 font-display text-lg sm:text-xl text-[#475569] tracking-wide"
          >
            Your AI travel companion for India
          </motion.p>

          {/* Subtle minimal progress indicator */}
          <div className="mt-6 w-36 h-[2px] bg-[#E2E8F0] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: (durationMs - 400) / 1000, ease: 'easeInOut' }}
              className="h-full bg-[#0F172A]"
            />
          </div>
        </motion.div>

        <button
          type="button"
          onClick={handleSkip}
          className="absolute bottom-7 right-7 text-xs text-[#94A3B8] hover:text-[#0F172A] transition-colors cursor-pointer"
        >
          Skip
        </button>
      </motion.div>
    </AnimatePresence>
  );
};
