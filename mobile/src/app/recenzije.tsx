import RoditeljskiPristup from '@/components/RoditeljskiPristup';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { apiGet } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/ui/async-state';

type Igrica = { id: number; naziv: string; opis: string | null; status: string };

export default function RecenzijeRoute() {
  return <RoditeljskiPristup><RecenzijeScreen /></RoditeljskiPristup>;
}

function RecenzijeScreen() {
  const router = useRouter();
  const [igrice, setIgrice] = useState<Igrica[]>([]);
  const [odabranaIgrica, setOdabranaIgrica] = useState<number | null>(null);
  const [ocjena, setOcjena] = useState(0);
  const [komentar, setKomentar] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const ucitajIgrice = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const podaci = await apiGet<Igrica[]>('/api/igrice');
      setIgrice(podaci);
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje igrica nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void ucitajIgrice();
  }, [ucitajIgrice]);

  if (loading) return <LoadingState message="Učitavanje igrica…" />;
  if (error) return <ErrorState title="Ne mogu učitati igrice" message={error} onRetry={ucitajIgrice} />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()} accessibilityRole="button">
        <Text style={styles.backText}>‹  Nazad</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.title}>Ocijeni igricu</Text>
        <Text style={styles.subtitle}>Izaberi igricu i podijeli svoje mišljenje.</Text>

        <Text style={styles.label}>Igrica</Text>
        {igrice.length === 0 ? (
          <Text style={styles.empty}>Trenutno nema igrica za ocjenjivanje.</Text>
        ) : (
          <View style={styles.games}>
            {igrice.map((igrica) => (
              <TouchableOpacity
                key={igrica.id}
                style={[styles.gameOption, odabranaIgrica === igrica.id && styles.gameOptionSelected]}
                onPress={() => setOdabranaIgrica(igrica.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: odabranaIgrica === igrica.id }}
              >
                <Text style={styles.gameName}>{igrica.naziv}</Text>
                {igrica.opis ? <Text style={styles.gameDescription}>{igrica.opis}</Text> : null}
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.label}>Tvoja ocjena</Text>
        <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Ocjena od jedne do pet zvjezdica">
          {[1, 2, 3, 4, 5].map((vrijednost) => (
            <TouchableOpacity
              key={vrijednost}
              onPress={() => setOcjena(vrijednost)}
              accessibilityRole="radio"
              accessibilityLabel={`${vrijednost} od 5 zvjezdica`}
              accessibilityState={{ selected: ocjena === vrijednost }}
            >
              <Text style={[styles.star, vrijednost <= ocjena && styles.starSelected]}>
                {vrijednost <= ocjena ? '★' : '☆'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Komentar</Text>
        <TextInput
          style={styles.comment}
          value={komentar}
          onChangeText={setKomentar}
          placeholder="Napiši šta ti se svidjelo…"
          placeholderTextColor="#71847D"
          multiline
          maxLength={3000}
          textAlignVertical="top"
          accessibilityLabel="Komentar recenzije"
        />
        <Text style={styles.counter}>{komentar.length} / 3000</Text>

        <Text style={styles.notice}>
          Slanje recenzije biće dostupno kada aplikacija dobije korisničku prijavu i API za unos recenzija.
        </Text>
        <TouchableOpacity style={[styles.submit, styles.submitDisabled]} disabled accessibilityRole="button">
          <Text style={styles.submitText}>Pošalji recenziju</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', padding: 20, paddingTop: 28, backgroundColor: '#9ADFCD' },
  backButton: { alignSelf: 'flex-start', maxWidth: 620, width: '100%', marginBottom: 14 },
  backText: { color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 18 },
  card: { width: '100%', maxWidth: 620, padding: 22, borderWidth: 4, borderColor: '#FCD0C5', borderRadius: 24, backgroundColor: '#F2F58C' },
  title: { color: '#F27C8D', fontFamily: 'Baloo2_700Bold', fontSize: 30, textAlign: 'center' },
  subtitle: { marginBottom: 18, color: '#42665C', fontFamily: 'Baloo2_400Regular', fontSize: 16, textAlign: 'center' },
  label: { marginTop: 16, marginBottom: 8, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 18 },
  games: { gap: 8 },
  gameOption: { padding: 12, borderWidth: 2, borderColor: '#B9D8C8', borderRadius: 14, backgroundColor: '#FFFFFF' },
  gameOptionSelected: { borderColor: '#7048E8', backgroundColor: '#F1ECFF' },
  gameName: { color: '#193D34', fontFamily: 'Baloo2_700Bold', fontSize: 17 },
  gameDescription: { marginTop: 2, color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 14 },
  empty: { color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 15 },
  stars: { flexDirection: 'row', gap: 10 },
  star: { color: '#83948D', fontSize: 38 },
  starSelected: { color: '#E87516' },
  comment: { minHeight: 120, padding: 12, borderWidth: 2, borderColor: '#B9D8C8', borderRadius: 14, backgroundColor: '#FFFFFF', color: '#193D34', fontFamily: 'Baloo2_400Regular', fontSize: 16 },
  counter: { marginTop: 4, color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 13, textAlign: 'right' },
  notice: { marginTop: 18, padding: 12, borderRadius: 12, backgroundColor: '#E5F0D0', color: '#244D43', fontFamily: 'Baloo2_400Regular', fontSize: 14 },
  submit: { marginTop: 14, padding: 14, borderRadius: 18, backgroundColor: '#F27C8D' },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: '#FFFFFF', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
});
