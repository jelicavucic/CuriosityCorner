import { Text } from '@/tekst';
import { IzborPisma, usePismo } from '@/pismo';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { mobilniApi } from '../mobilni-api';

let provjerenaPocetnaSesija = false;

export default function HomeScreen() {
  const { t } = usePismo();
  const router = useRouter();
  const [provjeravaSesiju, setProvjeravaSesiju] = useState(!provjerenaPocetnaSesija);

  useFocusEffect(useCallback(() => {
    if (provjerenaPocetnaSesija) return;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    let fokusiran = true;

    void mobilniApi('/api/auth/session', { signal: controller.signal })
      .then((odgovor) => {
        if (fokusiran && odgovor.ok) {
          provjerenaPocetnaSesija = true;
          setProvjeravaSesiju(false);
          router.push('/login');
        }
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeout);
        if (!fokusiran) return;
        provjerenaPocetnaSesija = true;
        setProvjeravaSesiju(false);
      });

    return () => {
      fokusiran = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [router]));

  if (provjeravaSesiju) {
    return <View style={styles.container}><ActivityIndicator accessibilityLabel={t('Provjera prijave')} /></View>;
  }

  return (
    <View style={styles.container}>
      <IzborPisma top={48} />

        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.logoStyle}
          resizeMode="contain"
        />


      <View style={styles.buttonsStyle}>
        <TouchableOpacity style={styles.loginButton} onPress={() => router.push('/login')}>
          <Text style={styles.loginButtonText}>{t('Uloguj se')}</Text>
        </TouchableOpacity>

        <Text style={styles.noAccountText}>{t('Nemaš kreiran nalog?')}</Text>

        <TouchableOpacity style={styles.signupButton} onPress={() => router.push('/signUpFirst')}>
          <Text style={styles.signupButtonText}>{t('Registruj se')}</Text>
        </TouchableOpacity>

        <Image 
          source={require('../../assets/images/coala.png')}
          style={styles.coalaStyle}
          resizeMode='contain'
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F58C',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: { lineHeight: 42,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 42,
    color: '#C2EFEC',
    marginBottom: 24,
    textAlign: 'center',
  },
  logoStyle:{
    marginTop:-30,
    height:480,
    width:400,
    aspectRatio:1,
  },
  loginButton: {
    borderColor:'#70afbd',
    borderWidth:1,
    backgroundColor: '#C2EFEC',
    width: 300,
    paddingVertical: 18,
    borderRadius: 40,
    alignItems: 'center',
    marginBottom: 12,
  },
  loginButtonText: { lineHeight: 28,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#ffffff',

    textShadowColor: '#735e18', 
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  noAccountText: { lineHeight: 20,
    fontFamily: 'Baloo2_400Regular',
    color: '#F27C8D',
    marginBottom:1,
    marginLeft:20,
  },
  signupButton: {
    borderColor:'#2b977a',
    borderWidth:1,
    backgroundColor: '#9ADFCD',
    width: 300,
    paddingVertical: 18,
    borderRadius: 40,
    alignItems: 'center',
  },
  signupButtonText: { lineHeight: 28,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#F27C8D',

    textShadowColor: '#453a14', 
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  buttonsStyle:{
    marginTop:30,
  },
  coalaStyle:{
    width:120,
    height:180,
    right:-200,
    marginTop:-140,

  },
});
