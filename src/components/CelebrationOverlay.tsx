import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

export type CelebrationKind = 'sparkle' | 'fireworks';

export interface CelebrationEvent {
  id: number;
  kind: CelebrationKind;
  message: string;
}

interface CelebrationOverlayProps {
  event: CelebrationEvent | null;
}

interface ParticleSpec {
  id: number;
  originX: number; // fraction 0..1 of screen width
  originY: number; // fraction 0..1 of screen height
  dx: number;
  dy: number;
  size: number;
  color: string;
  symbol: string;
  delay: number;
  duration: number;
  spin: string;
}

const GLITTER_COLORS = [
  '#F59E0B', // gold
  '#EC4899', // pink
  '#3B82F6', // blue
  '#10B981', // emerald
  '#8B5CF6', // violet
  '#EF4444', // coral red
  '#06B6D4', // cyan
];

const SYMBOLS = ['★', '✦', '✨', '●', '◆', '✺'];

function buildParticles(kind: CelebrationKind, seed: number): ParticleSpec[] {
  const list: ParticleSpec[] = [];
  // Deterministic-feeling pseudo-random generator per event id
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  if (kind === 'sparkle') {
    // One cheerful glitter burst near the center-top of the board
    const count = 26;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (rand() - 0.5) * 0.3;
      const dist = 70 + rand() * 140;
      list.push({
        id: i,
        originX: 0.5,
        originY: 0.42,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist + 40, // slight gravity drift
        size: 14 + Math.round(rand() * 12),
        color: GLITTER_COLORS[i % GLITTER_COLORS.length],
        symbol: SYMBOLS[i % SYMBOLS.length],
        delay: Math.round(rand() * 90),
        duration: 850 + Math.round(rand() * 250),
        spin: `${Math.round((rand() - 0.5) * 360)}deg`,
      });
    }
    return list;
  }

  // Fireworks: 3 staggered bursts across the screen!
  const centers = [
    { x: 0.28, y: 0.34, delay: 0 },
    { x: 0.72, y: 0.32, delay: 220 },
    { x: 0.5, y: 0.48, delay: 440 },
    { x: 0.35, y: 0.62, delay: 640 },
  ];
  let pid = 0;
  for (const center of centers) {
    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (rand() - 0.5) * 0.25;
      const dist = 90 + rand() * 180;
      list.push({
        id: pid++,
        originX: center.x,
        originY: center.y,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist + 75,
        size: 15 + Math.round(rand() * 14),
        color: GLITTER_COLORS[(pid + i) % GLITTER_COLORS.length],
        symbol: SYMBOLS[(pid + i) % SYMBOLS.length],
        delay: center.delay + Math.round(rand() * 70),
        duration: 1150 + Math.round(rand() * 300),
        spin: `${Math.round((rand() - 0.5) * 540)}deg`,
      });
    }
  }
  return list;
}

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({ event }) => {
  const { width, height } = useWindowDimensions();
  const bannerScale = useRef(new Animated.Value(0.5)).current;
  const bannerOpacity = useRef(new Animated.Value(0)).current;

  const particles = useMemo(() => {
    if (!event) return [];
    return buildParticles(event.kind, event.id);
  }, [event]);

  const animValues = useMemo(
    () => particles.map(() => new Animated.Value(0)),
    [particles]
  );

  useEffect(() => {
    if (!event || particles.length === 0) return;

    bannerScale.setValue(0.5);
    bannerOpacity.setValue(0);

    Animated.sequence([
      Animated.parallel([
        Animated.spring(bannerScale, {
          toValue: 1,
          friction: 5,
          tension: 170,
          useNativeDriver: true,
        }),
        Animated.timing(bannerOpacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(event.kind === 'fireworks' ? 1400 : 750),
      Animated.timing(bannerOpacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start();

    const anims = animValues.map((val, i) => {
      const p = particles[i];
      val.setValue(0);
      return Animated.sequence([
        Animated.delay(p.delay),
        Animated.timing(val, {
          toValue: 1,
          duration: p.duration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
    });

    const composite = Animated.parallel(anims);
    composite.start();
    return () => composite.stop();
  }, [event, particles, animValues, bannerScale, bannerOpacity]);

  if (!event) return null;

  return (
    <View pointerEvents="none" style={styles.overlay}>
      {particles.map((p, i) => {
        const progress = animValues[i];
        const translateX = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, p.dx],
        });
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, p.dy],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.12, 0.72, 1],
          outputRange: [0, 1, 0.95, 0],
        });
        const scale = progress.interpolate({
          inputRange: [0, 0.25, 1],
          outputRange: [0.3, 1.25, 0.4],
        });
        const rotate = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', p.spin],
        });

        return (
          <Animated.Text
            key={`${event.id}_${p.id}`}
            style={[
              styles.particle,
              {
                left: width * p.originX,
                top: height * p.originY,
                fontSize: p.size,
                color: p.color,
                opacity,
                transform: [{ translateX }, { translateY }, { scale }, { rotate }],
              },
            ]}
          >
            {p.symbol}
          </Animated.Text>
        );
      })}

      {/* Kid-friendly encouraging toast banner */}
      <Animated.View
        style={[
          styles.banner,
          event.kind === 'fireworks' && styles.bannerGrand,
          {
            opacity: bannerOpacity,
            transform: [{ scale: bannerScale }],
          },
        ]}
      >
        <Text style={[styles.bannerText, event.kind === 'fireworks' && styles.bannerTextGrand]}>
          {event.message}
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 72,
  },
  particle: {
    position: 'absolute',
    fontWeight: '800',
  },
  banner: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 9,
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  bannerGrand: {
    backgroundColor: '#D1FAE5',
    borderColor: '#059669',
    paddingHorizontal: 26,
    paddingVertical: 12,
  },
  bannerText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#92400E',
  },
  bannerTextGrand: {
    fontSize: 19,
    color: '#065F46',
  },
});
