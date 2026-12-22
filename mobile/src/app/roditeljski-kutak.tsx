import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { mobilniApi, provjeriOdgovor } from '../mobilni-api';

export default function RoditeljskiKutakScreen() {
  const router = useRouter();
  const [lozinka, setLozinka] = useState('');
  const [greska, setGreska] = useState<string | null>(null);
  const [provjeraUToku, setProvjeraUToku] = useState(false);

  const otkljucaj = async () => {
    if (!lozinka || provjeraUToku) return;
    setProvjeraUToku(true);
    setGreska(null);
    try {
      const odgovor = await mobilniApi('/api/auth/roditeljski-kutak', {
        method: 'POST',
        body: JSON.stringify({ lozinka }),
      });
      await provjeriOdgovor(odgovor, 'Provjera lozinke nije uspjela.');
      setLozinka('');
      router.replace('/napredak');
    } catch (uzrok) {
      setGreska(uzrok instanceof Error ? uzrok.message : 'Provjera lozinke nije uspjela.');
    } finally {
      setProvjeraUToku(false);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Nazad" style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>←</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.icon}>🔒</Text>
        <Text style={styles.title}>Roditeljski kutak</Text>
        <Text style={styles.description}>Unesi lozinku roditeljskog naloga za pregled napretka.</Text>
        <TextInput
          accessibilityLabel="Lozinka roditeljskog naloga"
          style={styles.input}
          value={lozinka}
          onChangeText={setLozinka}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={() => void otkljucaj()}
        />
        {greska ? <Text accessibilityLiveRegion="polite" style={styles.error}>{greska}</Text> : null}
        <TouchableOpacity accessibilityRole="button" disabled={!lozinka || provjeraUToku} onPress={() => void otkljucaj()} style={styles.submitButton}>
          <Text style={styles.submitText}>{provjeraUToku ? 'Provjeravam…' : 'Otvori napredak'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F2F58C' },
  backButton: { position: 'absolute', top: 52, left: 20, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#C2EFEC' },
  backText: { color: '#317E72', fontSize: 34, lineHeight: 40 },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', alignItems: 'center', padding: 24, borderRadius: 28, backgroundColor: '#FFFCE0' },
  icon: { fontSize: 42, marginBottom: 6 },
  title: { color: '#49627B', fontFamily: 'Baloo2_700Bold', fontSize: 25, textAlign: 'center' },
  description: { marginTop: 6, marginBottom: 18, color: '#476D65', fontFamily: 'Baloo2_400Regular', fontSize: 15, textAlign: 'center' },
  input: { width: '100%', minHeight: 52, paddingHorizontal: 16, borderWidth: 2, borderColor: '#B5EADF', borderRadius: 18, backgroundColor: '#FFFFFF', color: '#285F56', fontFamily: 'Baloo2_400Regular', fontSize: 17 },
  error: { alignSelf: 'stretch', marginTop: 10, color: '#B42335', fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
  submitButton: { width: '100%', minHeight: 54, marginTop: 16, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D9A8F2' },
  submitText: { color: '#49627B', fontFamily: 'Baloo2_700Bold', fontSize: 18 },
});