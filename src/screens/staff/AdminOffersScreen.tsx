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
  TextInput,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Colors } from '../../lib/theme';
import { PageBackground } from '../../components/ScreenWrapper';
import { discountCardImage, discountCustomerCopy } from '../../lib/discountCards';
import { bannerCopy, homeBannerImage, type HomeBanner } from '../../lib/homeBanners';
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
  createHomeBanner,
  deleteHomeBanner,
  listDiscountPresentations,
  listHomeBanners,
  pickPromoPhoto,
  saveDiscountPresentation,
  updateHomeBanner,
  uploadPromoImage,
  type DiscountPresentation,
} from '../../services/promoMedia';
import { hasAdminAccess } from '../../lib/adminAccess';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';

type NameDraft = { titlePt: string; titleEn: string };
type BannerFields = { titlePt: string; titleEn: string; tagPt: string; tagEn: string };

const EMPTY_BANNER: BannerFields = { titlePt: '', titleEn: '', tagPt: '', tagEn: '' };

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

function bannerFields(banner: HomeBanner): BannerFields {
  return {
    titlePt: banner.titlePt,
    titleEn: banner.titleEn,
    tagPt: banner.tagPt,
    tagEn: banner.tagEn,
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
  const [nameDrafts, setNameDrafts] = useState<Record<string, NameDraft>>({});
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [bannerDrafts, setBannerDrafts] = useState<Record<string, BannerFields>>({});
  const [bannerPhotos, setBannerPhotos] = useState<Record<string, string>>({});
  const [newBanner, setNewBanner] = useState<BannerFields>(EMPTY_BANNER);
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, presentationRows, bannerRows] = await Promise.all([
        listDiscountVisibility(),
        listDiscountPresentations(),
        listHomeBanners(),
      ]);
      setSaved(new Map(rows.map((row) => [row.catalogId, row])));
      setPresentations(new Map(presentationRows.map((row) => [row.catalogId, row])));
      setNameDrafts(Object.fromEntries(
        presentationRows.map((row) => [row.catalogId, { titlePt: row.titlePt ?? '', titleEn: row.titleEn ?? '' }]),
      ));
      setBanners(bannerRows);
      setBannerDrafts(Object.fromEntries(bannerRows.map((banner) => [banner.id, bannerFields(banner)])));
      setBannerPhotos({});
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

  const draftFor = (discountId: string): NameDraft => nameDrafts[discountId] ?? { titlePt: '', titleEn: '' };

  const saveName = async (discount: PosDiscount) => {
    const draft = draftFor(discount.id);
    const current = presentations.get(discount.id);
    setSavingId(`name-${discount.id}`);
    try {
      const next: DiscountPresentation = {
        catalogId: discount.id,
        titlePt: draft.titlePt,
        titleEn: draft.titleEn,
        imageUrl: current?.imageUrl ?? null,
      };
      await saveDiscountPresentation(next);
      setPresentations((map) => new Map(map).set(discount.id, {
        ...next,
        titlePt: draft.titlePt.trim() || null,
        titleEn: draft.titleEn.trim() || null,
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
        imageUrl,
      };
      await saveDiscountPresentation(next);
      setPresentations((map) => new Map(map).set(discount.id, {
        ...next,
        titlePt: draft.titlePt.trim() || null,
        titleEn: draft.titleEn.trim() || null,
      }));
      Alert.alert(t('staff.photoSaved'));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const pickNewBannerPhoto = async () => {
    try {
      const uri = await pickPromoPhoto();
      if (uri) setNewPhoto(uri);
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    }
  };

  const addBanner = async () => {
    if (!newBanner.titlePt.trim() || !newBanner.titleEn.trim()) {
      Alert.alert(t('common.error'), t('staff.bannerNeedTitle'));
      return;
    }
    if (!newPhoto) {
      Alert.alert(t('common.error'), t('staff.bannerNeedPhoto'));
      return;
    }
    setSavingId('banner-new');
    try {
      const imageUrl = await uploadPromoImage(newPhoto, 'banners');
      const created = await createHomeBanner({ ...newBanner, imageUrl });
      setBanners((current) => [...current, created]);
      setBannerDrafts((current) => ({ ...current, [created.id]: bannerFields(created) }));
      setNewBanner(EMPTY_BANNER);
      setNewPhoto(null);
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    } finally {
      setSavingId(null);
    }
  };

  const changeBannerPhoto = async (bannerId: string) => {
    try {
      const uri = await pickPromoPhoto();
      if (uri) setBannerPhotos((current) => ({ ...current, [bannerId]: uri }));
    } catch (err) {
      Alert.alert(t('common.error'), errorText(err, t('common.error'), t('staff.photoPermission')));
    }
  };

  const saveBanner = async (banner: HomeBanner) => {
    const draft = bannerDrafts[banner.id] ?? bannerFields(banner);
    if (!draft.titlePt.trim() || !draft.titleEn.trim()) {
      Alert.alert(t('common.error'), t('staff.bannerNeedTitle'));
      return;
    }
    setSavingId(`banner-${banner.id}`);
    try {
      const localPhoto = bannerPhotos[banner.id];
      const imageUrl = localPhoto ? await uploadPromoImage(localPhoto, 'banners') : banner.imageUrl;
      const next: HomeBanner = { ...banner, ...draft, imageUrl };
      await updateHomeBanner(next);
      setBanners((current) => current.map((item) => (item.id === banner.id ? next : item)));
      setBannerPhotos((current) => {
        const copy = { ...current };
        delete copy[banner.id];
        return copy;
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
            setSavingId(`banner-${banner.id}`);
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
                const copy = discountCustomerCopy(discount, t, { language: i18n.language, presentation });
                const status = shown ? t('staff.visibleNow') : t('staff.hiddenFromCustomers');
                return (
                  <View key={discount.id} style={styles.card}>
                    <View style={styles.cardHead}>
                      <Image source={discountCardImage(discount.id, presentation?.imageUrl)} style={styles.thumb} />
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
                    <TextInput
                      style={styles.input}
                      value={draft.titlePt}
                      placeholder={t('staff.discountNamePt')}
                      placeholderTextColor="#9a9288"
                      onChangeText={(titlePt) => setNameDrafts((current) => ({
                        ...current,
                        [discount.id]: { ...(current[discount.id] ?? draft), titlePt },
                      }))}
                    />
                    <TextInput
                      style={styles.input}
                      value={draft.titleEn}
                      placeholder={t('staff.discountNameEn')}
                      placeholderTextColor="#9a9288"
                      onChangeText={(titleEn) => setNameDrafts((current) => ({
                        ...current,
                        [discount.id]: { ...(current[discount.id] ?? draft), titleEn },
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

        <Text style={[styles.sectionTitle, styles.bannerHeading]}>{t('staff.bannersTitle')}</Text>
        <Text style={styles.hint}>{t('staff.bannersHint')}</Text>

        {banners.map((banner) => {
          const draft = bannerDrafts[banner.id] ?? bannerFields(banner);
          const localPhoto = bannerPhotos[banner.id];
          const preview = localPhoto ? { uri: localPhoto } : homeBannerImage(banner);
          const busy = savingId === `banner-${banner.id}`;
          const copy = bannerCopy({ ...banner, ...draft }, i18n.language);
          return (
            <View key={banner.id} style={styles.card}>
              <View style={styles.cardHead}>
                <Image source={preview} style={styles.thumb} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.offerTitle}>{copy.title}</Text>
                  {copy.tag ? <Text style={styles.offerMeta}>{copy.tag}</Text> : null}
                </View>
                {busy ? <ActivityIndicator color={Colors.gold} /> : null}
              </View>
              <TextInput
                style={styles.input}
                value={draft.titlePt}
                placeholder={t('staff.bannerTitlePt')}
                placeholderTextColor="#9a9288"
                onChangeText={(titlePt) => setBannerDrafts((current) => ({ ...current, [banner.id]: { ...(current[banner.id] ?? draft), titlePt } }))}
              />
              <TextInput
                style={styles.input}
                value={draft.titleEn}
                placeholder={t('staff.bannerTitleEn')}
                placeholderTextColor="#9a9288"
                onChangeText={(titleEn) => setBannerDrafts((current) => ({ ...current, [banner.id]: { ...(current[banner.id] ?? draft), titleEn } }))}
              />
              <TextInput
                style={styles.input}
                value={draft.tagPt}
                placeholder={t('staff.bannerTagPt')}
                placeholderTextColor="#9a9288"
                onChangeText={(tagPt) => setBannerDrafts((current) => ({ ...current, [banner.id]: { ...(current[banner.id] ?? draft), tagPt } }))}
              />
              <TextInput
                style={styles.input}
                value={draft.tagEn}
                placeholder={t('staff.bannerTagEn')}
                placeholderTextColor="#9a9288"
                onChangeText={(tagEn) => setBannerDrafts((current) => ({ ...current, [banner.id]: { ...(current[banner.id] ?? draft), tagEn } }))}
              />
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.secondaryBtn} disabled={busy} onPress={() => { void changeBannerPhoto(banner.id); }}>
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
          {newPhoto ? <Image source={{ uri: newPhoto }} style={styles.newPreview} /> : null}
          <TextInput
            style={styles.input}
            value={newBanner.titlePt}
            placeholder={t('staff.bannerTitlePt')}
            placeholderTextColor="#9a9288"
            onChangeText={(titlePt) => setNewBanner((current) => ({ ...current, titlePt }))}
          />
          <TextInput
            style={styles.input}
            value={newBanner.titleEn}
            placeholder={t('staff.bannerTitleEn')}
            placeholderTextColor="#9a9288"
            onChangeText={(titleEn) => setNewBanner((current) => ({ ...current, titleEn }))}
          />
          <TextInput
            style={styles.input}
            value={newBanner.tagPt}
            placeholder={t('staff.bannerTagPt')}
            placeholderTextColor="#9a9288"
            onChangeText={(tagPt) => setNewBanner((current) => ({ ...current, tagPt }))}
          />
          <TextInput
            style={styles.input}
            value={newBanner.tagEn}
            placeholder={t('staff.bannerTagEn')}
            placeholderTextColor="#9a9288"
            onChangeText={(tagEn) => setNewBanner((current) => ({ ...current, tagEn }))}
          />
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => { void pickNewBannerPhoto(); }}>
              <Text style={styles.secondaryBtnText}>{t('staff.changePhoto')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtn} disabled={savingId === 'banner-new'} onPress={() => { void addBanner(); }}>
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
  thumb: { width: 72, height: 72, borderRadius: 10, backgroundColor: '#f3efe8' },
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
