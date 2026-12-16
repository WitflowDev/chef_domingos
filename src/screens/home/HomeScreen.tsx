import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../../navigation/types';
import { Colors } from '../../lib/theme';
import { PageBackground } from '../../components/ScreenWrapper';
import { PageFrame, usePageLayout, WIDE_COLUMN } from '../../components/PageFrame';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';
import { usePointsStore } from '../../store/pointsStore';
import { PromoBannerFace } from '../../components/PromoCardImage';
import JDLogo from '../../components/JDLogo';
import { UseVoucherModal } from '../../components/UseVoucherModal';
import { bannerInk } from '../../lib/bannerColor';
import { bannerCopy, homeBannerImage, type HomeBanner } from '../../lib/homeBanners';
import { discountCustomerCopy } from '../../lib/discountCards';
import {
  findPosDiscount,
  isDiscountVisibleToCustomers,
  type PosDiscountVisibility,
} from '../../lib/posDiscountCatalog';
import { listDiscountVisibility, type DiscountVisibilityRow } from '../../services/lkm/rewardOffers';
import {
  isRestaurantHidden,
  listDiscountPresentations,
  listHomeBanners,
  type DiscountPresentation,
} from '../../services/promoMedia';
import type { RestaurantId } from '../../lib/menuI18n';

type HomeNav = NativeStackNavigationProp<HomeStackParamList, 'HomeMain'>;

const RESTAURANTS: {
  id: string;
  restaurantId: RestaurantId;
  image: number;
  imageScale: number;
  imageBg: string;
}[] = [
  {
    id: '1',
    restaurantId: 'portugueseLab',
    image: require('../../assets/portuguese-lab-food.jpg'),
    imageScale: 2.25,
    imageBg: '#ffffff',
  },
  {
    id: '2',
    restaurantId: 'pizzaLab',
    image: require('../../assets/pizza-lab-food.jpg'),
    imageScale: 2.15,
    imageBg: '#1a1a1a',
  },
  {
    id: '3',
    restaurantId: 'menuChefe',
    image: require('../../assets/menu-chefe-food.jpg'),
    imageScale: 1.06,
    imageBg: '#000000',
  },
];

export default function HomeScreen() {
  const { width, isTablet, content } = usePageLayout(WIDE_COLUMN);
  const cardW = isTablet ? Math.floor((content - 16) / 2) : width * 0.75;
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation<HomeNav>();
  const { t, i18n } = useTranslation();
  const { user } = useAuthStore();
  const { profile, fetchProfile } = useUserStore();
  const metaName = (user as { user_metadata?: { name?: string } })?.user_metadata?.name;
  const userName = profile?.name || metaName || '—';

  const { balance, loading: ptsLoading, error: ptsError, fetch: fetchPoints } = usePointsStore();
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [bannersLoading, setBannersLoading] = useState(true);
  const [visibility, setVisibility] = useState<Map<string, PosDiscountVisibility>>(new Map());
  const [presentations, setPresentations] = useState<Map<string, DiscountPresentation>>(new Map());
  const [menuChefeHidden, setMenuChefeHidden] = useState(false);
  const [voucherUse, setVoucherUse] = useState<{ title: string; cost: number } | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (user?.id) fetchProfile(user.id);
  }, [user?.id]);

  const loadBanners = useCallback(async () => {
    try {
      const [bannerRows, visibilityRows, presentationRows, chefeHidden] = await Promise.all([
        listHomeBanners(),
        listDiscountVisibility(),
        listDiscountPresentations(),
        isRestaurantHidden('menuChefe'),
      ]);
      setBanners(bannerRows);
      setVisibility(new Map(visibilityRows.map((row: DiscountVisibilityRow) => [
        row.catalogId,
        { hidden: row.hidden, visibleFrom: row.visibleFrom },
      ])));
      setPresentations(new Map(presentationRows.map((row) => [row.catalogId, row])));
      setMenuChefeHidden(chefeHidden);
    } catch {
      setBanners([]);
    } finally {
      setBannersLoading(false);
    }
  }, []);

  const refreshHome = useCallback(async () => {
    if (!user?.id) return;
    await Promise.all([fetchPoints(), fetchProfile(user.id), loadBanners()]);
  }, [user?.id, fetchPoints, fetchProfile, loadBanners]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      void refreshHome();
    }, [user?.id, refreshHome]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshHome();
    setRefreshing(false);
  };
  const linkedDiscount = (banner: HomeBanner) => {
    if (!banner.discountId) return null;
    const discount = findPosDiscount(banner.discountId);
    if (!discount || discount.pointsCost == null) return null;
    if (!isDiscountVisibleToCustomers(discount, visibility.get(discount.id))) return null;
    return discount;
  };

  const openBanner = (banner: HomeBanner) => {
    const discount = linkedDiscount(banner);
    if (!discount) return;
    const copy = discountCustomerCopy(discount, t, {
      language: i18n.language,
      presentation: presentations.get(discount.id),
    });
    const cost = discount.pointsCost ?? 0;
    if (balance < cost) {
      Alert.alert(
        t('rewards.insufficientPoints'),
        t('rewards.needPoints', { cost, title: copy.title, balance }),
      );
      return;
    }
    setVoucherUse({ title: copy.title, cost });
  };

  const bannerCards = banners.map((banner) => {
    const copy = bannerCopy(banner, i18n.language);
    const ink = bannerInk(banner.backgroundColor);
    const linked = linkedDiscount(banner) != null;
    const card = (
      <View style={[styles.voucher, { backgroundColor: banner.backgroundColor }]}>
        <PromoBannerFace
          source={homeBannerImage(banner)}
          focus={{ x: banner.imageFocusX, y: banner.imageFocusY }}
        >
          <Text style={[styles.voucherTitle, { color: ink.title }]} numberOfLines={2}>{copy.title}</Text>
          {copy.tag ? <Text style={[styles.voucherTag, { color: ink.tag }]}>{copy.tag}</Text> : null}
        </PromoBannerFace>
      </View>
    );
    if (!linked) {
      return (
        <View key={banner.id} style={[styles.voucherShadow, { width: cardW }]}>
          {card}
        </View>
      );
    }
    return (
      <TouchableOpacity
        key={banner.id}
        style={[styles.voucherShadow, { width: cardW }]}
        activeOpacity={0.9}
        onPress={() => openBanner(banner)}
      >
        {card}
      </TouchableOpacity>
    );
  });

  return (
    <>
    <View style={styles.root}>
      <PageBackground />
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: (insets.bottom || 8) + 88 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />
        }
      >
        <PageFrame maxWidth={WIDE_COLUMN}>
        <View style={styles.logoWrap}>
          <JDLogo size="small" />
        </View>

        {/* Greeting + Points */}
        <View style={styles.pointsBlock}>
          <Text style={styles.greeting}>{t('home.greeting', { name: userName })}</Text>
          {ptsLoading ? (
            <ActivityIndicator color={Colors.gold} style={{ marginVertical: 12 }} />
          ) : (
            <>
              <Text style={styles.pointsNum}>{Number.isFinite(balance) ? balance : 0}</Text>
              <Text style={styles.pointsLabel}>{t('common.points')}</Text>
              <Text style={styles.expiryHint}>{t('home.pointsExpiry')}</Text>
              {ptsError ? (
                <Text style={styles.pointsError}>{t('common.pointsLoadError')}</Text>
              ) : null}
            </>
          )}
        </View>

        {/* Admin timed promos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('home.exclusiveOffers')}</Text>
          <Text style={styles.sectionHint}>{t('home.promoHint')}</Text>
        </View>

        {bannersLoading ? (
          <ActivityIndicator color={Colors.gold} style={{ marginVertical: 16 }} />
        ) : banners.length === 0 ? (
          <Text style={styles.emptyPromos}>{t('home.noPromos')}</Text>
        ) : isTablet ? (
          <View style={styles.voucherGrid}>{bannerCards}</View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.voucherList}
            style={styles.voucherScroll}
          >
            {bannerCards}
          </ScrollView>
        )}

        {/* Restaurants */}
        <View style={[styles.section, { marginTop: 24 }]}>
          <Text style={styles.sectionTitle}>{t('home.ourRestaurants')}</Text>
          {(() => {
            const visibleRestaurants = RESTAURANTS.filter(
              (r) => !(r.restaurantId === 'menuChefe' && menuChefeHidden),
            );
            const useHorizontalScroll = !isTablet && visibleRestaurants.length > 2;
            const mobileCardW = Math.max(152, Math.round(width * 0.40));
            const cards = visibleRestaurants.map((r) => {
              const footer = (() => {
                switch (r.restaurantId) {
                  case 'pizzaLab':
                    return (
                      <View style={styles.pizzaLogoWrap}>
                        <Image
                          source={require('../../assets/pizza-lab-logo.png')}
                          style={styles.pizzaWordmark}
                          resizeMode="contain"
                          accessibilityLabel="Pizza Lab"
                        />
                      </View>
                    );
                  case 'portugueseLab':
                    return (
                      <View style={styles.pizzaLogoWrap}>
                        <Image
                          source={require('../../assets/portuguese-lab-wordmark.png')}
                          style={styles.portugueseWordmark}
                          resizeMode="contain"
                          accessibilityLabel="Portuguese Lab"
                        />
                      </View>
                    );
                  case 'menuChefe':
                    return (
                      <View style={styles.pizzaLogoWrap}>
                        <Image
                          source={require('../../assets/arroz-com-alma-logo.png')}
                          style={styles.arrozWordmark}
                          resizeMode="contain"
                          accessibilityLabel="Arroz com Alma"
                        />
                      </View>
                    );
                  default: {
                    const _exhaustive: never = r.restaurantId;
                    return _exhaustive;
                  }
                }
              })();
              return (
                <TouchableOpacity
                  key={r.id}
                  style={[
                    styles.restaurantCard,
                    useHorizontalScroll ? { width: mobileCardW } : styles.restaurantCardFlex,
                  ]}
                  onPress={() => navigation.navigate('Menu', { restaurantId: r.restaurantId })}
                  activeOpacity={0.9}
                >
                  <View style={[styles.restaurantImgWrap, { backgroundColor: r.imageBg, height: isTablet ? 180 : 130 }]}>
                    <Image
                      source={r.image}
                      style={[styles.restaurantImg, { transform: [{ scale: r.imageScale }] }]}
                      resizeMode="cover"
                    />
                  </View>
                  <View style={styles.restaurantFooter}>{footer}</View>
                </TouchableOpacity>
              );
            });
            if (useHorizontalScroll) {
              return (
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  style={styles.restaurantScroll}
                  contentContainerStyle={styles.restaurantList}
                >
                  {cards}
                </ScrollView>
              );
            }
            return <View style={styles.restaurants}>{cards}</View>;
          })()}
        </View>

        <View style={{ height: 24 }} />
        </PageFrame>
      </ScrollView>
    </View>
    <UseVoucherModal
      visible={voucherUse != null}
      title={voucherUse?.title ?? ''}
      points={voucherUse?.cost ?? 0}
      onClose={() => setVoucherUse(null)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, overflow: 'hidden' },
  scrollView: { flex: 1 },
  scroll: { paddingHorizontal: 20 },
  logoWrap: { alignItems: 'center', marginBottom: 4 },
  pointsBlock: { alignItems: 'center', marginBottom: 24 },
  greeting: { fontSize: 26, color: Colors.textPrimary, marginBottom: 4 },
  pointsNum: { fontSize: 44, fontWeight: '800', color: Colors.gold, lineHeight: 56 },
  pointsLabel: { fontSize: 18, color: Colors.gold, letterSpacing: 1 },
  pointsError: { fontSize: 12, color: '#b45309', marginTop: 8, textAlign: 'center', paddingHorizontal: 16 },
  expiryHint: { fontSize: 12, color: '#757575', marginTop: 6, textAlign: 'center' },
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
  sectionHint: { fontSize: 12, color: '#757575', marginBottom: 4, lineHeight: 16 },
  emptyPromos: { fontSize: 13, color: '#888', paddingHorizontal: 4, marginBottom: 12 },
  voucherScroll: { marginHorizontal: -20 },
  voucherList: { paddingHorizontal: 20, gap: 16 },
  voucherGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  voucherShadow: {
    borderRadius: 13,
  },
  voucher: {
    height: 188,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  voucherBg: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  voucherGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '80%',
  },
  voucherContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '54%',
    paddingHorizontal: 16,
    paddingVertical: 18,
    justifyContent: 'center',
  },
  voucherPhoto: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '78%',
  },
  voucherFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '72%',
  },
  voucherTag: { fontSize: 11, marginBottom: 6, letterSpacing: 0.3 },
  voucherTitle: { color: Colors.gold, fontSize: 16, fontWeight: '700', lineHeight: 22, marginBottom: 10 },
  voucherBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  voucherBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  restaurants: { flexDirection: 'row', gap: 16, marginTop: 8 },
  restaurantScroll: { marginHorizontal: -20, marginTop: 8 },
  restaurantList: { paddingHorizontal: 20, paddingVertical: 6, gap: 14 },
  restaurantCard: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  restaurantCardFlex: {
    flex: 1,
  },
  restaurantImgWrap: {
    width: '100%',
    height: 130,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restaurantImg: {
    width: '100%',
    height: '100%',
  },
  restaurantFooter: { backgroundColor: '#fff', paddingVertical: 10, alignItems: 'center', gap: 4 },
  restaurantLogo: { width: 54, height: 54, borderRadius: 27, marginTop: -27, backgroundColor: '#fff' },
  restaurantLogoWrap: { marginTop: -27, backgroundColor: '#fff', borderRadius: 27 },
  pizzaLogoWrap: {
    marginTop: -20,
    backgroundColor: '#FEFCF3',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pizzaWordmark: { width: 124, height: 36 },
  portugueseWordmark: { width: 124, height: 42 },
  arrozWordmark: { width: 148, height: 42 },
});
