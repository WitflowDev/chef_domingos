import React, { useRef } from 'react';
import { Image, PanResponder, StyleSheet, View, type ImageSourcePropType } from 'react-native';

export type ImageFocus = { x: number; y: number };

export const CENTER_FOCUS: ImageFocus = { x: 0.5, y: 0.5 };
export const PROMO_IMAGE_SIZE = 104;
const IMAGE_SCALE = 1.45;

type Props = {
  source: ImageSourcePropType;
  focus?: ImageFocus | null;
  onFocusChange?: (focus: ImageFocus) => void;
};

export function PromoCardImage({ source, focus, onFocusChange }: Props) {
  const point = normalizeFocus(focus);
  const dragOrigin = useRef(point);
  const latest = useRef(point);
  const onChangeRef = useRef(onFocusChange);
  latest.current = point;
  onChangeRef.current = onFocusChange;

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => onChangeRef.current != null,
      onMoveShouldSetPanResponder: () => onChangeRef.current != null,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragOrigin.current = latest.current;
      },
      onPanResponderMove: (_event, gesture) => {
        const change = onChangeRef.current;
        if (!change) return;
        const range = PROMO_IMAGE_SIZE * (IMAGE_SCALE - 1);
        const next = {
          x: clamp(dragOrigin.current.x - gesture.dx / range),
          y: clamp(dragOrigin.current.y - gesture.dy / range),
        };
        latest.current = next;
        change(next);
      },
    }),
  ).current;

  const imageSize = PROMO_IMAGE_SIZE * IMAGE_SCALE;
  const left = (PROMO_IMAGE_SIZE - imageSize) * point.x;
  const top = (PROMO_IMAGE_SIZE - imageSize) * point.y;

  return (
    <View
      style={styles.frame}
      {...(onFocusChange ? responder.panHandlers : {})}
    >
      <Image
        source={source}
        style={{ position: 'absolute', width: imageSize, height: imageSize, left, top }}
        resizeMode="cover"
      />
    </View>
  );
}

export function normalizeFocus(focus: ImageFocus | null | undefined): ImageFocus {
  const x = focus?.x;
  const y = focus?.y;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    return CENTER_FOCUS;
  }
  return { x: clamp(x), y: clamp(y) };
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

const styles = StyleSheet.create({
  frame: {
    position: 'absolute',
    right: 14,
    top: '50%',
    width: PROMO_IMAGE_SIZE,
    height: PROMO_IMAGE_SIZE,
    marginTop: -PROMO_IMAGE_SIZE / 2,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#f3efe8',
  },
});
