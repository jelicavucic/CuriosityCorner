import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity } from 'react-native';

/** PRIVREMENO: razvojni izbornik za probu ekrana Osobe 4 na telefonu. Obrisati prije predaje. */
export default function ProbaScreen() {
  const router = useRouter();
  const [audioUrl, setAudioUrl] = useState('');

  const otvori = (pathname: string, params: Record<string, string>) =>
    router.push({ pathname, params } as never);

  return (
    <ScrollView contentContainerStyle={styles.sadrzaj}>
      <Text style={styles.naslov}>Probni ekrani (Osoba 4)</Text>

      <TouchableOpacity style={styles.dugme} onPress={() => otvori('/slaganje-slova', { probno: '1' })}>
        <Text style={styles.tekst}>Slaganje slova</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.dugme} onPress={() => otvori('/bajka-citanje', { probno: '1' })}>
        <Text style={styles.tekst}>Čitanje bajke</Text>
      </TouchableOpacity>

      <Text style={styles.oznaka}>Adresa audio fajla (WAV), npr. http://192.168.1.20:8080/api/fajlovi/bajka.wav</Text>
      <TextInput style={styles.polje} value={audioUrl} onChangeText={setAudioUrl} autoCapitalize="none"
        autoCorrect={false} placeholder="http://..." />
      <TouchableOpacity style={styles.dugme}
        onPress={() => otvori('/bajka-slusanje', { probno: '1', ...(audioUrl.trim() ? { audioUrl: audioUrl.trim() } : {}) })}>
        <Text style={styles.tekst}>Slušanje bajke</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sadrzaj: { padding: 24, paddingTop: 80, gap: 16, backgroundColor: '#fff', flexGrow: 1 },
  naslov: { fontSize: 24, fontWeight: '700', color: '#472c50' },
  dugme: { backgroundColor: '#f48794', borderRadius: 24, paddingVertical: 14, alignItems: 'center' },
  tekst: { color: '#fff', fontSize: 20, fontWeight: '700' },
  oznaka: { color: '#60646C', fontSize: 14 },
  polje: { borderWidth: 1, borderColor: '#bbb', borderRadius: 12, padding: 12, fontSize: 16 },
});
