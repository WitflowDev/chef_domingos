import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BANNER_COLOR_PRESETS, normalizeBannerBackground } from '../lib/bannerColor';
import { Colors } from '../lib/theme';

type Props = {
  value: string;
  onChange: (color: string) => void;
};

export function BannerColorField({ value, onChange }: Props) {
  const { t } = useTranslation();
  const color = normalizeBannerBackground(value);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t('staff.bannerBackground')}</Text>
      <View style={styles.presets}>
        {BANNER_COLOR_PRESETS.map((preset) => {
          const selected = preset === color;
          return (
            <TouchableOpacity
              key={preset}
              accessibilityRole="button"
              accessibilityLabel={preset}
              onPress={() => onChange(preset)}
              style={[styles.presetHit, selected && styles.presetHitOn]}
            >
              <View style={[styles.preset, { backgroundColor: preset }, preset === '#FFFFFF' && styles.presetLight]} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 12 },
  label: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
  presets: { flexDirection: 'row', gap: 10 },
  presetHit: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  presetHitOn: { borderColor: Colors.gold },
  preset: { width: 30, height: 30, borderRadius: 15 },
  presetLight: { borderWidth: 1, borderColor: '#E8E0D5' },
});
