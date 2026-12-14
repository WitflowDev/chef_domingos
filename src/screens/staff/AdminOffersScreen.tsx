import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Switch,
  Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Colors } from '../../lib/theme';
import { PageBackground } from '../../components/ScreenWrapper';
import { PairedLanguageFields } from '../../components/PairedLanguageFields';
import { CENTER_FOCUS, PromoBannerFace } from '../../components/PromoCardImage';
import { discountCardImage, discountCardTheme, discountCustomerCopy, discountDefaultLines } from '../../lib/discountCards';
import { fillMissingTranslation } from '../../lib/translateText';
import {
  POS_DISCOUNT_CATALOG,
  POS_DISCOUNT_KINDS,
  defaultDiscountHidden,
  discountsOfKind,
  isDiscountVisibleToCustomers,
  type PosDiscount,
  type PosDiscountKind,
  type PosDiscountVisibility,
} from '../../lib/posDiscountCatalog';
import {
  listDiscountVisibility,
  setDiscountVisibility,
  type DiscountVisibilityRow,
} from '../../services/lkm/rewardOffers';
import {
  listDiscountPresentations,
  pickPromoPhoto,
  saveDiscountPresentation,
  uploadPromoImage,
  type DiscountPresentation,
} from '../../services/promoMedia';
import { hasAdminAccess } from '../../lib/adminAccess';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';

type CopyDraft = {
  titlePt: string;
  titleEn: string;
  subtitlePt: string;
  subtitleEn: string;
  imageFocusX: number;
  imageFocusY: number;
};

const EMPTY_COPY: CopyDraft = {
  titlePt: '',
  titleEn: '',
  subtitlePt: '',
  subtitleEn: '',
  imageFocusX: CENTER_FOCUS.x,
  imageFocusY: CENTER_FOCUS.y,
};

function kindLabelKey(kind: PosDiscountKind): 'staff.catalogMoney' | 'staff.catalogPercent' | 'staff.catalogArticle' {
  switch (kind) {
    case 'money':
      return 'staff.catalogMoney';
    case 'percent':
      return 'staff.catalogPercent';
    case 'article':
      return 'staff.catalogArticle';
    default: {
      const unexpected: never = kind;
      return unexpected;
    }
  }
}

function visibilityFor(
  discount: PosDiscount,
  saved: Map<string, DiscountVisibilityRow>,
): PosDiscountVisibility {
  const row = saved.get(discount.id);
  return {
    hidden: row?.hidden ?? defaultDiscountHidden(discount.kind),
    visibleFrom: row?.visibleFrom ?? null,
  };
}

function errorText(err: unknown, fallback: string, permission: string): string {
  const message = err instanceof Error ? err.message : '';
  if (message === 'PHOTO_PERMISSION') return permission;
  return message || fallback;
}

export default function AdminOffersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const profile = useUserStore((s) => s.profile);
  const isAdmin = hasAdminAccess({
    email: user?.email ?? profile?.email,
    isAdminFlag: profile?.is_admin,
    appMetadata: (user as { app_metadata?: Record<string, unknown> } | null)?.app_metadata,
  });

  const [saved, setSaved] = useState<Map<string, DiscountVisibilityRow>>(new Map());
  const [presentations, setPresentations] = useState<Map<string, DiscountPresentation>>(new Map());
  const [copyDrafts, setCopyDrafts] = useState<Record<string, CopyDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, presentationRows] = await Promise.all([
        listDiscountVisibility(),
        listDiscountPresentations(),
      ]);
      setSaved(new Map(rows.map((row) => [row.catalogId, row])));
      setPresentations(new Map(presentationRows.map((row) => [row.catalogId, row])));
      const portuguese = i18n.getFixedT('pt');
      const english = i18n.getFixedT('en');
      const byId = new Map(presentationRows.map((row) => [row.catalogId, row]));
      setCopyDrafts(Object.fromEntries(
        POS_DISCOUNT_CATALOG.map((discount) => {
          const row = byId.get(discount.id);
          const fallbackPt = discountDefaultLines(discount, portuguese);
          const fallbackEn = discountDefaultLines(discount, english);
          return [discount.id, {
            titlePt: row?.titlePt?.trim() || fallbackPt.title,
            titleEn: row?.titleEn?.trim() || fallbackEn.title,
            subtitlePt: row?.subtitlePt?.trim() || fallbackPt.subtitle,
            subtitleEn: row?.subtitleEn?.trim() || fallbackEn.subtitle,
            imageFocusX: row?.imageFocusX ?? CENTER_FOCUS.x,
            imageFocusY: row?.imageFocusY ?? CENTER_FOCUS.y,
          }];
        }),
      ));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setLoading(false);
    }
  }, [i18n, t]);

  useFocusEffect(
    useCallback(() => {
      if (!isAdmin) {
        navigation.goBack();
        return;
      }
      void load();
    }, [isAdmin, load, navigation]),
  );

  const persist = async (discount: PosDiscount, hidden: boolean) => {
    setSavingId(discount.id);
    try {
      const row = await setDiscountVisibility(discount.id, hidden, null);
      setSaved((current) => {
        const next = new Map(current);
        next.set(discount.id, row);
        return next;
      });
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const draftFor = (discountId: string): CopyDraft => copyDrafts[discountId] ?? EMPTY_COPY;

  const saveName = async (discount: PosDiscount) => {
    const draft = draftFor(discount.id);
    const current = presentations.get(discount.id);
    setSavingId(`name-${discount.id}`);
    try {
      const title = await fillMissingTranslation(draft.titlePt, draft.titleEn);
      const subtitle = await fillMissingTranslation(draft.subtitlePt, draft.subtitleEn);
      const savedDraft: CopyDraft = {
        titlePt: title.pt,
        titleEn: title.en,
        subtitlePt: subtitle.pt,
        subtitleEn: subtitle.en,
        imageFocusX: draft.imageFocusX,
        imageFocusY: draft.imageFocusY,
      };
      const next: DiscountPresentation = {
        catalogId: discount.id,
        titlePt: savedDraft.titlePt,
        titleEn: savedDraft.titleEn,
        subtitlePt: savedDraft.subtitlePt,
        subtitleEn: savedDraft.subtitleEn,
        imageUrl: current?.imageUrl ?? null,
        imageFocusX: savedDraft.imageFocusX,
        imageFocusY: savedDraft.imageFocusY,
      };
      await saveDiscountPresentation(next);
      setCopyDrafts((currentDrafts) => ({ ...currentDrafts, [discount.id]: savedDraft }));
      setPresentations((map) => new Map(map).set(discount.id, {
        ...next,
        titlePt: savedDraft.titlePt || null,
        titleEn: savedDraft.titleEn || null,
        subtitlePt: savedDraft.subtitlePt || null,
        subtitleEn: savedDraft.subtitleEn || null,
      }));
      Alert.alert(t('staff.nameSaved'));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const changeDiscountPhoto = async (discount: PosDiscount) => {
    setSavingId(`photo-${discount.id}`);
    try {
      const uri = await pickPromoPhoto();
      if (!uri) return;
      const imageUrl = await uploadPromoImage(uri, `discounts/${discount.id}`);
      const draft = draftFor(discount.id);
      const next: DiscountPresentation = {
        catalogId: discount.id,
        titlePt: draft.titlePt,
        titleEn: draft.titleEn,
        subtitlePt: draft.subtitlePt,
        subtitleEn: draft.subtitleEn,
        imageUrl,
        imageFocusX: CENTER_FOCUS.x,
        imageFocusY: CENTER_FOCUS.y,
      };
      await saveDiscountPresentation(next);
      setCopyDrafts((currentDrafts) => ({
        ...currentDrafts,
        [discount.id]: { ...draft, imageFocusX: CENTER_FOCUS.x, imageFocusY: CENTER_FOCUS.y },
      }));
      setPresentations((map) => new Map(map).set(discount.id, {
        ...next,
        titlePt: draft.titlePt.trim() || null,
        titleEn: draft.titleEn.trim() || null,
        subtitlePt: draft.subtitlePt.trim() || null,
        subtitleEn: draft.subtitleEn.trim() || null,
      }));
      Alert.alert(t('staff.photoSaved'));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const shareCatalog = () => {
    const lines = [
      t('staff.posListHeader'),
      '',
      ...POS_DISCOUNT_CATALOG.map((discount) => {
        const presentation = presentations.get(discount.id);
        const name = discountCustomerCopy(discount, t, { language: i18n.language, presentation }).title;
        const visibility = visibilityFor(discount, saved);
        const shown = isDiscountVisibleToCustomers(discount, visibility);
        const points = discount.pointsCost != null ? ` — ${discount.pointsCost} pts` : '';
        const code = discount.lkmCode != null ? ` — LKM ${discount.lkmCode}` : '';
        return `• ${name}${points}${code} — ${shown ? t('staff.visibleNow') : t('staff.hiddenFromCustomers')}`;
      }),
      '',
      t('staff.posListFooter'),
    ];
    void Share.share({ message: lines.join('\n') });
  };

  return (
    <View style={styles.root}>
      <PageBackground />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={Colors.gold} />}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>{t('common.back')}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{t('staff.manageOffers')}</Text>
        <Text style={styles.hint}>{t('staff.manageOffersHint')}</Text>
        <Text style={styles.hint}>{t('staff.autoTranslateHint')}</Text>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{t('staff.catalogTitle')}</Text>
          <TouchableOpacity onPress={shareCatalog}>
            <Text style={styles.shareLink}>{t('staff.sharePosList')}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.posNote}>{t('staff.posListNote')}</Text>
        <Text style={styles.posNote}>{t('staff.pointsLocked')}</Text>

        {POS_DISCOUNT_KINDS.map((kind) => {
          const items = discountsOfKind(kind);
          if (items.length === 0) return null;
          return (
            <View key={kind} style={styles.group}>
              <Text style={styles.groupTitle}>{t(kindLabelKey(kind))}</Text>
              {items.map((discount) => {
                const visibility = visibilityFor(discount, saved);
                const shown = isDiscountVisibleToCustomers(discount, visibility);
                const busy = savingId === discount.id || savingId === `name-${discount.id}` || savingId === `photo-${discount.id}`;
                const presentation = presentations.get(discount.id);
                const draft = draftFor(discount.id);
                const lightCard = discountCardTheme(discount.id) === 'light';
                const copy = discountCustomerCopy(discount, t, {
                  language: i18n.language,
                  presentation: {
                    titlePt: draft.titlePt,
                    titleEn: draft.titleEn,
                    subtitlePt: draft.subtitlePt,
                    subtitleEn: draft.subtitleEn,
                  },
                });
                const status = shown ? t('staff.visibleNow') : t('staff.hiddenFromCustomers');
                return (
                  <View key={discount.id} style={styles.card}>
                    <View style={styles.cardHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.offerTitle}>{copy.title}</Text>
                        <Text style={styles.offerMeta}>
                          {discount.pointsCost != null ? `${discount.pointsCost} pts` : ''}
                          {discount.euroValue != null ? ` · ${discount.euroValue}€` : ''}
                          {discount.percent != null ? ` · ${discount.percent}%` : ''}
                          {discount.lkmCode != null ? ` · LKM ${discount.lkmCode}` : ''}
                        </Text>
                        <Text style={[styles.status, shown ? styles.statusOn : styles.statusOff]}>{status}</Text>
                      </View>
                      {busy ? <ActivityIndicator color={Colors.gold} /> : null}
                    </View>
                    <View style={styles.preview}>
                      <PromoBannerFace
                        light={lightCard}
                        source={discountCardImage(discount.id, presentation?.imageUrl)}
                        focus={{ x: draft.imageFocusX, y: draft.imageFocusY }}
                        onFocusChange={(next) => setCopyDrafts((current) => ({
                          ...current,
                          [discount.id]: {
                            ...(current[discount.id] ?? draft),
                            imageFocusX: next.x,
                            imageFocusY: next.y,
                          },
                        }))}
                      >
                        <Text style={[styles.previewTitle, lightCard && styles.previewTitleLight]} numberOfLines={2}>{copy.title}</Text>
                        <Text style={[styles.previewTag, lightCard && styles.previewTagLight]} numberOfLines={2}>{copy.restaurantName}</Text>
                        <Text style={[styles.dragHint, lightCard && styles.dragHintLight]}>{t('staff.dragPhoto')}</Text>
                      </PromoBannerFace>
                    </View>
                    <PairedLanguageFields
                      label={t('staff.fieldTitle')}
                      value={{ pt: draft.titlePt, en: draft.titleEn }}
                      onChange={(next) => setCopyDrafts((current) => ({
                        ...current,
                        [discount.id]: { ...(current[discount.id] ?? draft), titlePt: next.pt, titleEn: next.en },
                      }))}
                    />
                    <PairedLanguageFields
                      label={t('staff.fieldSubtitle')}
                      value={{ pt: draft.subtitlePt, en: draft.subtitleEn }}
                      onChange={(next) => setCopyDrafts((current) => ({
                        ...current,
                        [discount.id]: { ...(current[discount.id] ?? draft), subtitlePt: next.pt, subtitleEn: next.en },
                      }))}
                    />
                    <View style={styles.actionRow}>
                      <TouchableOpacity style={styles.secondaryBtn} disabled={busy} onPress={() => { void changeDiscountPhoto(discount); }}>
                        <Text style={styles.secondaryBtnText}>{t('staff.changePhoto')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.primaryBtn} disabled={busy} onPress={() => { void saveName(discount); }}>
                        <Text style={styles.primaryBtnText}>{t('staff.saveDiscountName')}</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.switchRow}>
                      <Text style={styles.switchLabel}>{t('staff.visibleToCustomers')}</Text>
                      <Switch
                        value={!visibility.hidden}
                        disabled={busy || loading}
                        onValueChange={(visible) => {
                          void persist(discount, !visible);
                        }}
                        trackColor={{ false: '#d8d0c4', true: Colors.goldLight }}
                        thumbColor={!visibility.hidden ? Colors.gold : '#f4f3f4'}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, overflow: 'hidden' },
  scrollView: { flex: 1 },
  scroll: { paddingHorizontal: 20, flexGrow: 1, width: '100%', maxWidth: 800, alignSelf: 'center' },
  back: { color: Colors.gold, fontSize: 16, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '700', color: Colors.textPrimary, marginBottom: 8 },
  hint: { fontSize: 14, color: '#757575', marginBottom: 16, lineHeight: 20 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary },
  bannerHeading: { marginTop: 20, marginBottom: 8 },
  shareLink: { color: Colors.gold, fontSize: 13, fontWeight: '700' },
  posNote: { fontSize: 12, color: '#757575', lineHeight: 18, marginBottom: 12 },
  group: { marginBottom: 8 },
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#757575',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 12,
    marginBottom: 8,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8E0D5',
    padding: 14,
    marginBottom: 10,
  },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  preview: {
    height: 188,
    marginTop: 8,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  previewTitle: { color: '#c4a35a', fontSize: 16, fontWeight: '700', lineHeight: 21 },
  previewTitleLight: { color: '#8a6a2f' },
  previewTag: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 4 },
  previewTagLight: { color: 'rgba(60,60,60,0.75)' },
  dragHint: { fontSize: 12, color: 'rgba(255,255,255,0.7)', lineHeight: 16, marginTop: 8 },
  dragHintLight: { color: '#757575' },
  newPreview: { width: '100%', height: 140, borderRadius: 10, marginTop: 10, backgroundColor: '#f3efe8' },
  offerTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  offerMeta: { fontSize: 13, color: '#757575', marginTop: 2 },
  status: { fontSize: 13, fontWeight: '700', marginTop: 6 },
  statusOn: { color: Colors.gold },
  statusOff: { color: '#757575' },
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
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  secondaryBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: { color: Colors.gold, fontWeight: '700', fontSize: 13 },
  primaryBtn: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: Colors.gold,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 13, textAlign: 'center' },
  deleteText: { color: '#9b3a3a', fontWeight: '700', marginTop: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  switchLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
});
