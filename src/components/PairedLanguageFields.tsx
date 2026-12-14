import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Colors } from '../lib/theme';
import { translateText, type PromoLanguage } from '../lib/translateText';

type Pair = { pt: string; en: string };

type Props = {
  label: string;
  value: Pair;
  onChange: (next: Pair) => void;
};

export function PairedLanguageFields({ label, value, onChange }: Props) {
  const { t } = useTranslation();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef(0);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const edit = (source: PromoLanguage, text: string) => {
    const other = source === 'pt' ? value.en : value.pt;
    onChange(source === 'pt' ? { pt: text, en: other } : { pt: other, en: text });
    if (timer.current) clearTimeout(timer.current);
    const ticket = ++request.current;
    if (!text.trim()) {
      onChange({ pt: '', en: '' });
      return;
    }
    timer.current = setTimeout(() => {
      const target: PromoLanguage = source === 'pt' ? 'en' : 'pt';
      void translateText(text, source, target)
        .then((translated) => {
          if (ticket !== request.current) return;
          onChange(source === 'pt' ? { pt: text, en: translated } : { pt: translated, en: text });
        })
        .catch(() => undefined);
    }, 500);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value.pt}
        placeholder={t('staff.langPt')}
        placeholderTextColor="#9a9288"
        onChangeText={(text) => edit('pt', text)}
      />
      <TextInput
        style={styles.input}
        value={value.en}
        placeholder={t('staff.langEn')}
        placeholderTextColor="#9a9288"
        onChangeText={(text) => edit('en', text)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 10 },
  label: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary, marginBottom: 2 },
  input: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E8E0D5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.textPrimary,
    backgroundColor: '#fff',
  },
});
