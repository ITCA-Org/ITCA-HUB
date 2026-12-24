'use client';

import usePublicReducedMotion from '@/hooks/use-public-reduced-motion';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import FeedbackModal from './feedback-modal';
import { easeOut } from './reveal';

const FloatingCta = () => {
  const [open, setOpen] = useState(false);
  const reduce = usePublicReducedMotion();
  const router = useRouter();
  const openedByLink = router.query.feedback !== undefined;

  // Lets a link open the panel: /feedback redirects to /?feedback=1.
  useEffect(() => {
    if (openedByLink) setOpen(true);
  }, [openedByLink]);

  const handleClose = useCallback(() => {
    setOpen(false);
    if (!openedByLink) return;
    // Drop the parameter so refreshing the page does not reopen the panel.
    const query = { ...router.query };
    delete query.feedback;
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
  }, [openedByLink, router]);

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: easeOut }}
        whileHover={reduce ? undefined : { scale: 1.04, y: -2 }}
        whileTap={reduce ? undefined : { scale: 0.98 }}
        className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-40 max-w-[min(100%,calc(100vw-2rem))] rounded-full bg-[#005080] itca-blue-surface px-5 py-2.5 text-left text-sm font-semibold text-[var(--itca-accent-ink)] shadow-[0_10px_30px_rgba(0,0,0,0.25)] sm:bottom-6 sm:right-6 sm:min-w-[260px] sm:px-9 sm:py-3 sm:text-lg"
      >
        {!reduce && (
          <motion.span
            className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#005080]/40"
            animate={{ opacity: [0.55, 0, 0.55], scale: [1, 1.08, 1] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
        <span className="relative">
          Got feedback?{' '}
          <span className="underline decoration-[var(--itca-accent-ink)] underline-offset-4">
            Share it!
          </span>
        </span>
      </motion.button>

      <FeedbackModal open={open} onClose={handleClose} />
    </>
  );
};

export default FloatingCta;
