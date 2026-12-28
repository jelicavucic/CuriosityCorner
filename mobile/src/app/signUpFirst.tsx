import { Text, TextInput } from '@/tekst';
import { IzborPisma, usePismo } from '@/pismo';
﻿import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

import { apiUrl, mobilniApi } from '../mobilni-api';

export default function SignUpFirst() {
  const { t } = usePismo();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [lozinka, setLozinka] = useState('');
  const [kod, setKod] = useState('');
  const [zahtjevId, setZahtjevId] = useState<string>();
  const [greska, setGreska] = useState('');
  const [saljeSe, setSaljeSe] = useState(false);
  const zahtjevUToku = useRef(false);

  const potvrda = zahtjevId !== undefined;

  const nastavi = async () => {
    if (zahtjevUToku.current) return;

    const adresa = email.trim();
    if (potvrda) {
      if (!/^\d{6}$/.test(kod)) {
        setGreska('Unesi svih šest cifara koda.');
        return;
      }
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresa) || lozinka.trim().length < 8) {
      setGreska('Unesi ispravan e-mail i lozinku od najmanje osam znakova.');
      return;
    }
    if (!apiUrl) {
      setGreska('Adresa backenda nije podešena.');
      return;
    }

    zahtjevUToku.current = true;
    setSaljeSe(true);
    setGreska('');
    try {
      const putanja = potvrda ? 'potvrdi-kod' : 'posalji-kod';
      const odgovor = await mobilniApi(`/api/registracija/email/${putanja}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(potvrda ? { zahtjevId, kod } : { email: adresa, lozinka }),
      }, potvrda);
      if (!odgovor.ok) {
        if (odgovor.status === 404 || odgovor.status === 405) {
          setGreska(`Backend na ${apiUrl} nema rutu za registraciju e-mailom. Provjeri EXPO_PUBLIC_API_URL i pokreni ažurirani backend.`);
          return;
        }
        const problem = await odgovor.json().catch(() => null);
        setGreska(typeof problem?.detail === 'string'
          ? problem.detail
          : `${potvrda ? 'Potvrda koda' : 'Slanje koda'} nije uspjela (HTTP ${odgovor.status}).`);
        return;
      }

      if (potvrda) {
        router.replace('/login');
        return;
      }

      const rezultat = await odgovor.json().catch(() => null);
      if (typeof rezultat?.zahtjevId !== 'string' || !rezultat.zahtjevId) {
        setGreska('Backend nije vratio podatke potrebne za potvrdu koda.');
        return;
      }
      setZahtjevId(rezultat.zahtjevId);
      setLozinka('');
    } catch (greska) {
      setGreska(greska instanceof Error && greska.message.startsWith('Expo')
        ? greska.message
        : `Veza s backendom na ${apiUrl} nije uspjela. Provjeri da je backend pokrenut. Ako koristiš telefon, poveži ga na isti Wi-Fi kao računar.`);
    } finally {
      zahtjevUToku.current = false;
      setSaljeSe(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.navigation}>
        <IzborPisma top={5} />
        <TouchableOpacity style={styles.menuButton} accessibilityRole="button" accessibilityLabel={t('Meni')}
          onPress={() => router.navigate('/')}>
          <Image source={require('../../assets/images/menu.png')} style={styles.menuIcon} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.backButton} accessibilityRole="button" accessibilityLabel={t('Nazad')}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Image source={require('../../assets/images/back.png')} style={styles.backIcon} />
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
          {potvrda ? t('Potvrdi e-mail') : t('Dobrodošli!')}
        </Text>

        {potvrda ? (
          <>
            <Text style={styles.message}>{t('Kod je poslan na ')}{email.trim()}.</Text>
            <Text style={styles.label}>{t('Pristupni kod')}</Text>
            <TextInput accessibilityLabel={t('Pristupni kod')} style={styles.input} value={kod}
              onChangeText={(tekst) => setKod(tekst.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad" autoComplete="one-time-code" editable={!saljeSe} />
          </>
        ) : (
          <>
            <Text style={styles.label}>{t('Unesi e-mail:')}</Text>
            <TextInput accessibilityLabel={t('E-mail')} style={styles.input} value={email}
              onChangeText={setEmail} keyboardType="email-address" autoComplete="email"
              autoCapitalize="none" autoCorrect={false} maxLength={255} editable={!saljeSe} />
            <Text style={styles.label}>{t('Unesi lozinku: ')}</Text>
            <TextInput accessibilityLabel={t('Lozinka')} style={styles.input} value={lozinka}
              onChangeText={setLozinka} secureTextEntry autoComplete="new-password"
              maxLength={72} editable={!saljeSe} />
          </>
        )}

        {!!greska && <Text accessibilityRole="alert" style={styles.message}>{t(greska)}</Text>}
        <TouchableOpacity accessibilityRole="button" style={[styles.button, saljeSe && styles.disabled]}
          onPress={nastavi} disabled={saljeSe}>
          <Text style={styles.buttonText}>
            {saljeSe ? t('Pričekaj…') : potvrda ? t('Kreiraj nalog') : t('Registruj se')}
          </Text>
        </TouchableOpacity>

        {potvrda && (
          <TouchableOpacity accessibilityRole="button" disabled={saljeSe}
            onPress={() => {
              setZahtjevId(undefined);
              setKod('');
              setGreska('');
            }}>
            <Text style={styles.link}>{t('Zatraži novi kod ili promijeni e-mail')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#9ADFCD', padding: 24, paddingTop: 48 },
  navigation: {
    width: '100%',
    maxWidth: 460,
    height: 60,
    alignSelf: 'center',
  },
  menuButton: { position: 'absolute', left: 0, top: -6, width: 52, overflow: 'hidden' },
  menuIcon: { width: 103, height: 72, marginLeft: -35, resizeMode: 'contain' },
  backButton: { position: 'absolute', right: -4, top: 6 },
  backIcon: { width: 71, height: 48, resizeMode: 'contain' },
  card: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    backgroundColor: '#F2F58C',
    borderWidth: 4,
    borderColor: '#F4A261',
    padding: 40,
    height:700,
  },
  title: { lineHeight: 42, fontFamily: 'Baloo2_700Bold', fontSize: 30, color: '#1e594f', textAlign: 'center', marginBottom: 20, textShadowColor: '#c6dfed',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2, },
  label: { lineHeight: 20, fontFamily: 'Baloo2_700Bold', color: '#F4A261', marginBottom: 1, paddingLeft:9, },
  input: {
    lineHeight: 20,
    backgroundColor: '#C2EFEC',
    borderRadius: 40,
    paddingHorizontal: 30,
    paddingVertical: 20,
    marginBottom: 35,
    fontFamily: 'Baloo2_400Regular',
    color: '#1e594f',
    borderColor:'#1e594f',
    borderWidth:2,
    width: 290,
    marginLeft: -15,
  },
  message: { lineHeight: 20, fontFamily: 'Baloo2_400Regular', color: '#782744', textAlign: 'center', marginBottom: 12 },
  button: {
    width: 175, alignItems: 'center',
    backgroundColor: '#C2EFEC',
    borderColor: '#1e594f',
    borderWidth: 2,
    borderRadius: 100,
    alignSelf: 'center',
    paddingVertical: 50,
    paddingHorizontal: 20,
    marginTop: 47,
  },
  buttonText: { lineHeight: 24, fontFamily: 'Baloo2_700Bold', color: '#F4A261', fontSize: 17 },
  disabled: { opacity: 0.6 },
  link: { lineHeight: 20, fontFamily: 'Baloo2_700Bold', color: '#782744', textAlign: 'center', marginTop: 12 },
});
