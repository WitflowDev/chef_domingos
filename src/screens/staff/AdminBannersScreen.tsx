import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Colors } from '../../lib/theme';
import { PageBackground } from '../../components/ScreenWrapper';
import { PairedLanguageFields } from '../../components/PairedLanguageFields';
import { BannerColorField } from '../../components/BannerColorField';
import { CENTER_FOCUS, PromoBannerFace } from '../../components/PromoCardImage';
import { bannerInk } from '../../lib/bannerColor';
import { bannerCopy, homeBannerImage, type HomeBanner } from '../../lib/homeBanners';
import { discountCustomerCopy } from '../../lib/discountCards';
import {
  POS_DISCOUNT_CATALOG,
  defaultDiscountHidden,
  isDiscountVisibleToCustomers,
  type PosDiscount,
  type PosDiscountVisibility,
} from '../../lib/posDiscountCatalog';
import { listDiscountVisibility, type DiscountVisibilityRow } from '../../services/lkm/rewardOffers';
import {
  createHomeBanner,
  deleteHomeBanner,
  listDiscountPresentations,
  listHomeBanners,
  pickPromoPhoto,
  updateHomeBanner,
  uploadPromoImage,
  type DiscountPresentation,
} from '../../services/promoMedia';
import { fillMissingTranslation } from '../../lib/translateText';
import { hasAdminAccess } from '../../lib/adminAccess';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';

type BannerDraft = {
  titlePt: string;
  titleEn: string;
  tagPt: string;
  tagEn: string;
  discountId: string | null;
  imageFocusX: number;
  imageFocusY: number;
  backgroundColor: string;
};

const EMPTY_DRAFT: BannerDraft = {
  titlePt: '',
  titleEn: '',
  tagPt: '',
  tagEn: '',
  discountId: null,
  imageFocusX: CENTER_FOCUS.x,
  imageFocusY: CENTER_FOCUS.y,
  backgroundColor: '#FFFFFF',
};

function draftFrom(banner: HomeBanner): BannerDraft {
  return {
    titlePt: banner.titlePt,
    titleEn: banner.titleEn,
    tagPt: banner.tagPt,
    tagEn: banner.tagEn,
    discountId: banner.discountId,
    imageFocusX: banner.imageFocusX,
    imageFocusY: banner.imageFocusY,
    backgroundColor: banner.backgroundColor,
  };
}

function errorText(err: unknown, fallback: string, permission: string): string {
  const message = err instanceof Error ? err.message : '';
  if (message === 'PHOTO_PERMISSION') return permission;
  return message || fallback;
}

export default function AdminBannersScreen() {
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

  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [drafts, setDrafts] = useState<Record<string, BannerDraft>>({});
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState<BannerDraft>(EMPTY_DRAFT);
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<Map<string, PosDiscountVisibility>>(new Map());
  const [presentations, setPresentations] = useState<Map<string, DiscountPresentation>>(new Map());
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bannerRows, visibilityRows, presentationRows] = await Promise.all([
        listHomeBanners(),
        listDiscountVisibility(),
        listDiscountPresentations(),
      ]);
      setBanners(bannerRows);
      setDrafts(Object.fromEntries(bannerRows.map((banner) => [banner.id, draftFrom(banner)])));
      setPhotos({});
      setVisibility(new Map(visibilityRows.map((row: DiscountVisibilityRow) => [
        row.catalogId,
        { hidden: row.hidden, visibleFrom: row.visibleFrom },
      ])));
      setPresentations(new Map(presentationRows.map((row) => [row.catalogId, row])));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      if (!isAdmin) {
        navigation.goBack();
        return;
      }
      void load();
    }, [isAdmin, load, navigation]),
  );

  const visibleDiscounts = POS_DISCOUNT_CATALOG.filter((discount) => {
    const row = visibility.get(discount.id);
    const state: PosDiscountVisibility = {
      hidden: row?.hidden ?? defaultDiscountHidden(discount.kind),
      visibleFrom: row?.visibleFrom ?? null,
    };
    return isDiscountVisibleToCustomers(discount, state);
  });

  const discountLabel = (discount: PosDiscount): string => {
    const copy = discountCustomerCopy(discount, t, {
      language: i18n.language,
      presentation: presentations.get(discount.id),
    });
    const value = discount.euroValue != null ? `${discount.euroValue}€` : discount.percent != null ? `${discount.percent}%` : '';
    return value ? `${copy.title} · ${value}` : copy.title;
  };

  const patchDraft = (id: string, patch: Partial<BannerDraft>) => {
    setDrafts((current) => ({ ...current, [id]: { ...(current[id] ?? EMPTY_DRAFT), ...patch } }));
  };

  const choosePhoto = async (id: string) => {
    try {
      const uri = await pickPromoPhoto();
      if (!uri) return;
      if (id === 'new') {
        setNewPhoto(uri);
        setCreating((current) => ({ ...current, imageFocusX: CENTER_FOCUS.x, imageFocusY: CENTER_FOCUS.y }));
      } else {
        setPhotos((current) => ({ ...current, [id]: uri }));
        patchDraft(id, { imageFocusX: CENTER_FOCUS.x, imageFocusY: CENTER_FOCUS.y });
      }
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    }
  };

  const resolvedCopy = async (draft: BannerDraft) => {
    const title = await fillMissingTranslation(draft.titlePt, draft.titleEn);
    const subtitle = await fillMissingTranslation(draft.tagPt, draft.tagEn);
    return { ...draft, titlePt: title.pt, titleEn: title.en, tagPt: subtitle.pt, tagEn: subtitle.en };
  };

  const addBanner = async () => {
    if (!newPhoto) {
      Alert.alert(t('common.error'), t('staff.bannerNeedPhoto'));
      return;
    }
    setSavingId('new');
    try {
      const copy = await resolvedCopy(creating);
      if (!copy.titlePt || !copy.titleEn) {
        Alert.alert(t('common.error'), t('staff.bannerNeedTitle'));
        return;
      }
      const imageUrl = await uploadPromoImage(newPhoto, 'banners');
      const created = await createHomeBanner({ ...copy, imageUrl });
      setBanners((current) => [...current, created]);
      setDrafts((current) => ({ ...current, [created.id]: draftFrom(created) }));
      setCreating(EMPTY_DRAFT);
      setNewPhoto(null);
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const saveBanner = async (banner: HomeBanner) => {
    const draft = drafts[banner.id] ?? draftFrom(banner);
    setSavingId(banner.id);
    try {
      const copy = await resolvedCopy(draft);
      if (!copy.titlePt || !copy.titleEn) {
        Alert.alert(t('common.error'), t('staff.bannerNeedTitle'));
        return;
      }
      const localPhoto = photos[banner.id];
      const imageUrl = localPhoto ? await uploadPromoImage(localPhoto, 'banners') : banner.imageUrl;
      const next: HomeBanner = { ...banner, ...copy, imageUrl };
      await updateHomeBanner(next);
      setBanners((current) => current.map((item) => (item.id === banner.id ? next : item)));
      setDrafts((current) => ({ ...current, [banner.id]: draftFrom(next) }));
      setPhotos((current) => {
        const rest = { ...current };
        delete rest[banner.id];
        return rest;
      });
      Alert.alert(t('staff.bannerSaved'));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const removeBanner = (banner: HomeBanner) => {
    Alert.alert(t('staff.deleteBannerTitle'), t('staff.deleteBannerBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('staff.deleteBanner'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setSavingId(banner.id);
            try {
              await deleteHomeBanner(banner.id);
              setBanners((current) => current.filter((item) => item.id !== banner.id));
            } catch (err) {
              Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
            } finally {
              setSavingId(null);
            }
          })();
        },
      },
    ]);
  };

  const anchorList = (selected: string | null, onSelect: (id: string | null) => void) => (
    <View style={styles.anchorBox}>
      <Text style={styles.anchorLabel}>{t('staff.anchorDiscount')}</Text>
      <TouchableOpacity
        style={[styles.anchorRow, selected == null && styles.anchorRowOn]}
        onPress={() => onSelect(null)}
      >
        <Text style={styles.anchorText}>{t('staff.anchorNone')}</Text>
      </TouchableOpacity>
      {visibleDiscounts.map((discount) => (
        <TouchableOpacity
          key={discount.id}
          style={[styles.anchorRow, selected === discount.id && styles.anchorRowOn]}
          onPress={() => onSelect(discount.id)}
        >
          <Text style={styles.anchorText}>{discountLabel(discount)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const creatingInk = bannerInk(creating.backgroundColor);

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
        <Text style={styles.title}>{t('staff.bannersTitle')}</Text>
        <Text style={styles.hint}>{t('staff.bannersHint')}</Text>
        <Text style={styles.hint}>{t('staff.autoTranslateHint')}</Text>

        {banners.map((banner) => {
          const draft = drafts[banner.id] ?? draftFrom(banner);
          const preview = photos[banner.id] ? { uri: photos[banner.id] } : homeBannerImage(banner);
          const busy = savingId === banner.id;
          const copy = bannerCopy({ ...banner, ...draft }, i18n.language);
          const ink = bannerInk(draft.backgroundColor);
          return (
            <View key={banner.id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.offerTitle}>{copy.title}</Text>
                  {copy.tag ? <Text style={styles.offerMeta}>{copy.tag}</Text> : null}
                </View>
                {busy ? <ActivityIndicator color={Colors.gold} /> : null}
              </View>
              <View style={[styles.preview, { backgroundColor: draft.backgroundColor }]}>
                <PromoBannerFace
                  source={preview}
                  focus={{ x: draft.imageFocusX, y: draft.imageFocusY }}
                  onFocusChange={(next) => patchDraft(banner.id, { imageFocusX: next.x, imageFocusY: next.y })}
                >
                  <Text style={[styles.previewTitle, { color: ink.title }]} numberOfLines={2}>{copy.title}</Text>
                  {copy.tag ? <Text style={[styles.previewTag, { color: ink.tag }]} numberOfLines={2}>{copy.tag}</Text> : null}
                  <Text style={[styles.dragHintText, { color: ink.hint }]}>{t('staff.dragPhoto')}</Text>
                </PromoBannerFace>
              </View>
              <PairedLanguageFields
                label={t('staff.fieldTitle')}
                value={{ pt: draft.titlePt, en: draft.titleEn }}
                onChange={(next) => patchDraft(banner.id, { titlePt: next.pt, titleEn: next.en })}
              />
              <PairedLanguageFields
                label={t('staff.fieldSubtitle')}
                value={{ pt: draft.tagPt, en: draft.tagEn }}
                onChange={(next) => patchDraft(banner.id, { tagPt: next.pt, tagEn: next.en })}
              />
              <BannerColorField
                value={draft.backgroundColor}
                onChange={(backgroundColor) => patchDraft(banner.id, { backgroundColor })}
              />
              {anchorList(draft.discountId, (discountId) => patchDraft(banner.id, { discountId }))}
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.secondaryBtn} disabled={busy} onPress={() => { void choosePhoto(banner.id); }}>
                  <Text style={styles.secondaryBtnText}>{t('staff.changePhoto')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.primaryBtn} disabled={busy} onPress={() => { void saveBanner(banner); }}>
                  <Text style={styles.primaryBtnText}>{t('staff.saveBanner')}</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity disabled={busy} onPress={() => removeBanner(banner)}>
                <Text style={styles.deleteText}>{t('staff.deleteBanner')}</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <View style={styles.card}>
          <Text style={styles.offerTitle}>{t('staff.addBanner')}</Text>
          {newPhoto ? (
            <View style={[styles.preview, { backgroundColor: creating.backgroundColor }]}>
              <PromoBannerFace
                source={{ uri: newPhoto }}
                focus={{ x: creating.imageFocusX, y: creating.imageFocusY }}
                onFocusChange={(next) => setCreating((current) => ({
                  ...current,
                  imageFocusX: next.x,
                  imageFocusY: next.y,
                }))}
              >
                <Text style={[styles.previewTitle, { color: creatingInk.title }]} numberOfLines={2}>{creating.titlePt || creating.titleEn}</Text>
                {(creating.tagPt || creating.tagEn) ? (
                  <Text style={[styles.previewTag, { color: creatingInk.tag }]} numberOfLines={2}>
                    {creating.tagPt || creating.tagEn}
                  </Text>
                ) : null}
                <Text style={[styles.dragHintText, { color: creatingInk.hint }]}>{t('staff.dragPhoto')}</Text>
              </PromoBannerFace>
            </View>
          ) : null}
          <PairedLanguageFields
            label={t('staff.fieldTitle')}
            value={{ pt: creating.titlePt, en: creating.titleEn }}
            onChange={(next) => setCreating((current) => ({ ...current, titlePt: next.pt, titleEn: next.en }))}
          />
          <PairedLanguageFields
            label={t('staff.fieldSubtitle')}
            value={{ pt: creating.tagPt, en: creating.tagEn }}
            onChange={(next) => setCreating((current) => ({ ...current, tagPt: next.pt, tagEn: next.en }))}
          />
          <BannerColorField
            value={creating.backgroundColor}
            onChange={(backgroundColor) => setCreating((current) => ({ ...current, backgroundColor }))}
          />
          {anchorList(creating.discountId, (discountId) => setCreating((current) => ({ ...current, discountId })))}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => { void choosePhoto('new'); }}>
              <Text style={styles.secondaryBtnText}>{t(newPhoto ? 'staff.changePhoto' : 'staff.addPhoto')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtn} disabled={savingId === 'new'} onPress={() => { void addBanner(); }}>
              <Text style={styles.primaryBtnText}>{t('staff.addBanner')}</Text>
            </TouchableOpacity>
          </View>
        </View>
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
  hint: { fontSize: 14, color: '#757575', marginBottom: 12, lineHeight: 20 },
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
    backgroundColor: '#ffffff',
  },
  previewTitle: { color: '#8a6a2f', fontSize: 16, fontWeight: '700', lineHeight: 21, marginBottom: 4 },
  previewTag: { color: 'rgba(60,60,60,0.75)', fontSize: 12, marginBottom: 8 },
  dragHintText: { fontSize: 12, color: '#757575', lineHeight: 16, marginTop: 6 },
  offerTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
  offerMeta: { fontSize: 13, color: '#757575', marginTop: 2 },
  anchorBox: { marginTop: 12 },
  anchorLabel: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary, marginBottom: 6 },
  anchorRow: {
    borderWidth: 1,
    borderColor: '#E8E0D5',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  anchorRowOn: { borderColor: Colors.gold, backgroundColor: '#FBF6EC' },
  anchorText: { fontSize: 14, color: Colors.textPrimary },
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
});
