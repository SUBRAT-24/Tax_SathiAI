import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { usePrefersReducedMotion } from '../../hooks/useMotionHooks';
import styles from './MotionPrimitives.module.css';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  tilt?: boolean;
  maxTilt?: number;
  onClick?: () => void;
}

export function SpotlightCard({
  children,
  className = '',
  tilt = true,
  maxTilt = 4.5,
  onClick,
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el || reduced) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--spot-x', `${x}px`);
    el.style.setProperty('--spot-y', `${y}px`);

    if (tilt && window.matchMedia('(pointer: fine)').matches) {
      const px = (x / rect.width - 0.5) * 2;
      const py = (y / rect.height - 0.5) * 2;
      const rx = (-py * maxTilt).toFixed(2);
      const ry = (px * maxTilt).toFixed(2);
      el.style.transform = `perspective(920px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
    }
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = '';
  };

  return (
    <div
      ref={cardRef}
      className={`${styles.spotlightCard} ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
    >
      <div className={styles.spotlightInner}>{children}</div>
    </div>
  );
}

interface MagneticWrapProps {
  children: ReactNode;
  strength?: number;
  className?: string;
}

export function MagneticWrap({
  children,
  strength = 0.22,
  className = '',
}: MagneticWrapProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleMouseLeave = () => {
    if (wrapRef.current) {
      wrapRef.current.style.transform = '';
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`${styles.magneticWrap} ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </div>
  );
}

interface AnimatedCounterProps {
  end: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
}

export function AnimatedCounter({
  end,
  prefix = '',
  suffix = '',
  decimals = 0,
  durationMs = 1100,
}: AnimatedCounterProps) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState<string>(() =>
    reduced ? end.toLocaleString('en-IN', { maximumFractionDigits: decimals }) : '0',
  );
  const startedRef = useRef(false);

  useEffect(() => {
    if (reduced) {
      setDisplay(end.toLocaleString('en-IN', { maximumFractionDigits: decimals }));
      return;
    }

    const node = spanRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || startedRef.current) return;
        startedRef.current = true;

        const startTs = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - startTs) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          const current = end * eased;
          setDisplay(
            current.toLocaleString('en-IN', {
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals,
            }),
          );
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            setDisplay(
              end.toLocaleString('en-IN', {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              }),
            );
          }
        };
        requestAnimationFrame(step);
        observer.disconnect();
      },
      { threshold: 0.25 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [end, decimals, durationMs, reduced]);

  return (
    <span ref={spanRef} className="tabular">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

interface RevealBlockProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  delay?: number;
}

export function RevealBlock({ children, delay = 0, ...rest }: RevealBlockProps) {
  const reduced = usePrefersReducedMotion();

  if (reduced) {
    return <div className={rest.className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
