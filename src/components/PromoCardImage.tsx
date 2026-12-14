import React, { useRef, useState } from 'react';
import { Image, PanResponder, StyleSheet, View, type ImageSourcePropType } from 'react-native';
export type ImageFocus = { x: number; y: number };

export const CENTER_FOCUS: ImageFocus = { x: 0.5, y: 0.5 };
const IMAGE_SCALE = 1.08;

type Props = {
  source: ImageSourcePropType;
  focus?: ImageFocus | null;
  onFocusChange?: (focus: ImageFocus) => void;
};

export function PromoCardImage({ source, focus, onFocusChange }: Props) {
  const point = normalizeFocus(focus);
  const dragOrigin = useRef(point);
  const latest = useRef(point);
  const frameSize = useRef({ width: 0, height: 0 });
  const onChangeRef = useRef(onFocusChange);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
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
        const rangeX = Math.max(frameSize.current.width * (IMAGE_SCALE - 1), 1);
        const rangeY = Math.max(frameSize.current.height * (IMAGE_SCALE - 1), 1);
        const next = {
          x: clamp(dragOrigin.current.x - gesture.dx / rangeX),
          y: clamp(dragOrigin.current.y - gesture.dy / rangeY),
        };
        latest.current = next;
        change(next);
      },
    }),
  ).current;

  const imageWidth = frame.width * IMAGE_SCALE;
  const imageHeight = frame.height * IMAGE_SCALE;
  const left = (frame.width - imageWidth) * point.x;
  const top = (frame.height - imageHeight) * point.y;

  return (
    <View
      style={styles.frame}
      onLayout={(event) => {
        const next = {
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        };
        frameSize.current = next;
        setFrame(next);
      }}
      {...(onFocusChange ? responder.panHandlers : {})}
    >
      {frame.width > 0 ? (
        <Image
          source={source}
          style={{ position: 'absolute', width: imageWidth, height: imageHeight, left, top }}
          resizeMode="contain"
        />
      ) : null}
    </View>
  );
}

export function PromoBannerFace({
  source,
  focus,
  onFocusChange,
  children,
}: Props & { light?: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.face}>
      <View style={styles.photo}>
        <PromoCardImage source={source} focus={focus} onFocusChange={onFocusChange} />
      </View>
      <View style={styles.copy} pointerEvents="none">
        {children}
      </View>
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
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  face: {
    flex: 1,
    overflow: 'hidden',
  },
  photo: {
    position: 'absolute',
    top: 4,
    right: 8,
    bottom: 4,
    width: '56%',
  },
  copy: {
    flex: 1,
    width: '46%',
    justifyContent: 'center',
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 16,
  },
});
