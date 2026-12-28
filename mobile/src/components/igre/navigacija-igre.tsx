import { IzborPisma, usePismo } from '@/pismo';
import { useRouter } from 'expo-router';
import { Image, StyleSheet, TouchableOpacity } from 'react-native';

/** Dugmad Početna i Nazad, isti položaj i slike kao na ostalim ekranima. */
export function NavigacijaIgre({ disabled = false }) {
  const { t } = usePismo();
  const router = useRouter();
  return (
    <>
      <IzborPisma disabled={disabled} />
      <TouchableOpacity style={styles.menuButton} accessibilityRole="button" accessibilityLabel={t('Početna')}
        onPress={() => router.push('/')}>
        <Image source={require('../../../assets/images/menu.png')} style={styles.menuIcon} resizeMode="contain" />
      </TouchableOpacity>
      <TouchableOpacity style={styles.backButton} accessibilityRole="button" accessibilityLabel={t('Nazad')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <Image source={require('../../../assets/images/back.png')} style={styles.backIcon} resizeMode="contain" />
      </TouchableOpacity>
    </>
  );
}

const styles = StyleSheet.create({
  menuButton: { position: 'absolute', top: 50, left: -35, zIndex: 10 },
  menuIcon: { width: 150, height: 90 },
  backButton: { position: 'absolute', top: 67, right: -14, zIndex: 10 },
  backIcon: { width: 100, height: 50 },
});
