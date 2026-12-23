import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { mobilniApi, provjeriOdgovor } from '../mobilni-api';
import { ukloniAktivniProfil } from '../lib/lokalni-rezultati';

type Korak = 'zatvoreno' | 'meni' | 'lozinka' | 'odjava' | 'uspjeh' | 'isteklo' | 'odjavljen';

export default function PostavkeNaloga() {
  const router = useRouter();
  const [korak, setKorak] = useState<Korak>('zatvoreno');
  const [trenutna, setTrenutna] = useState('');
  const [nova, setNova] = useState('');
  const [potvrda, setPotvrda] = useState('');
  const [greska, setGreska] = useState('');
  const [saljem, setSaljem] = useState(false);
  const uToku = useRef(false);

  function otvori(sljedeci: Korak) {
    setTrenutna('');
    setNova('');
    setPotvrda('');
    setGreska('');
    setKorak(sljedeci);
  }

  function prijava() {
    otvori('zatvoreno');
    router.replace('/login');
  }

  async function potvrdi() {
    if (uToku.current) return;
    const promjena = korak === 'lozinka';
    if (promjena) {
      if (!trenutna || !nova.trim() || !potvrda) return setGreska('Popuni sva tri polja.');
      if (nova.length < 8) return setGreska('Nova lozinka mora imati najmanje 8 znakova.');
      if (trenutna === nova) return setGreska('Nova lozinka mora se razlikovati od trenutne.');
      if (nova !== potvrda) return setGreska('Lozinke se ne podudaraju.');
    }
    uToku.current = true;
    setSaljem(true);
    setGreska('');
    try {
      const odgovor = promjena
        ? await mobilniApi('/api/auth/roditeljski-kutak/lozinka', {
            method: 'POST', body: JSON.stringify({ trenutna, nova }),
          })
        : await mobilniApi('/api/auth/logout', { method: 'POST' });
      if (odgovor.status === 401 && promjena) {
        otvori('isteklo');
        return;
      }
      if (odgovor.status !== 401) await provjeriOdgovor(odgovor, 'Zahtjev nije uspio.');
      otvori(promjena ? 'uspjeh' : 'odjavljen');
      try {
        await ukloniAktivniProfil();
      } catch {
        setGreska('Nije moguće ukloniti lokalni izbor profila. Sesija je završena.');
        return;
      }
      if (!promjena) prijava();
    } catch (e) {
      setGreska(e instanceof Error ? e.message : 'Provjeri vezu i pokušaj ponovo.');
    } finally {
      setSaljem(false);
      uToku.current = false;
    }
  }

  function nazad() {
    if (uToku.current) return;
    if (korak === 'uspjeh' || korak === 'odjavljen') return prijava();
    if (korak === 'isteklo') return router.replace('/roditeljski-kutak');
    otvori(korak === 'meni' ? 'zatvoreno' : 'meni');
  }

  function dugme(naziv: string, radnja: () => void, vrsta: 'glavno' | 'recenzije' | 'odjava' | 'nazad' = 'glavno') {
    return (
      <Pressable accessibilityRole="button" disabled={saljem} onPress={radnja}
        style={({ pressed }) => [s.dugme, s[vrsta], (pressed || saljem) && { opacity: 0.65 }]}>
        <Text style={[s.tekstDugmeta, vrsta === 'odjava' && s.tekstOdjave]}>{naziv}</Text>
      </Pressable>
    );
  }

  function polje(naziv: string, vrijednost: string, upisi: (v: string) => void, staro = false) {
    return (
      <View>
        <Text style={s.labela}>{naziv}</Text>
        <TextInput accessibilityLabel={naziv} style={s.unos} value={vrijednost} editable={!saljem}
          onChangeText={v => { upisi(v); setGreska(''); }} autoCorrect={false} autoCapitalize="none"
          secureTextEntry autoComplete={staro ? 'current-password' : 'new-password'} />
      </View>
    );
  }

  return (
    <>
      <Pressable accessibilityLabel="Podešavanja naloga" accessibilityRole="button" style={s.zupcanik}
        onPress={() => otvori('meni')}><Text style={s.ikona}>⚙️</Text></Pressable>
      <Modal visible={korak !== 'zatvoreno'} transparent animationType="fade" onRequestClose={nazad}>
        <KeyboardAvoidingView style={s.pozadina} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.centar}>
            <View style={s.kartica} accessibilityViewIsModal>
              <Text accessibilityRole="header" style={s.naslov}>
                {korak === 'lozinka' ? 'Promjena lozinke' : korak === 'odjava' ? 'Odjava' : 'Podešavanja naloga'}
              </Text>
              {korak === 'meni' && <>
                {dugme('Ocijeni igricu', () => {
                  otvori('zatvoreno');
                  router.push('/recenzije');
                }, 'recenzije')}
                {dugme('Promijeni lozinku', () => otvori('lozinka'))}
                {dugme('Odjavi se', () => otvori('odjava'), 'odjava')}
              </>}
              {korak === 'lozinka' && <>
                {polje('Trenutna lozinka', trenutna, setTrenutna, true)}
                {polje('Nova lozinka', nova, setNova)}
                {polje('Potvrdi novu lozinku', potvrda, setPotvrda)}
                <Text style={s.opis}>Koristi najmanje 8 znakova. Nakon promjene prijavi se ponovo na ovom uređaju.</Text>
              </>}
              {korak === 'odjava' && <Text style={s.opis}>Želiš li se odjaviti sa ovog uređaja?</Text>}
              {korak === 'uspjeh' && <Text style={s.opis}>Lozinka je promijenjena. Prijavi se novom lozinkom.</Text>}
              {korak === 'odjavljen' && <Text style={s.opis}>Odjava je uspješna.</Text>}
              {korak === 'isteklo' && <Text style={s.opis}>Pristup roditeljskom kutku je istekao. Ponovo potvrdi lozinku.</Text>}
              {!!greska && <Text accessibilityRole="alert" style={s.greska}>{greska}</Text>}
              {korak === 'lozinka' && dugme(saljem ? 'Čuvam…' : 'Sačuvaj lozinku', potvrdi)}
              {korak === 'odjava' && dugme(saljem ? 'Odjavljujem…' : 'Odjavi se', potvrdi, 'odjava')}
              {korak === 'uspjeh' || korak === 'odjavljen' ? dugme('Na prijavu', nazad)
                : korak === 'isteklo' ? dugme('Potvrdi pristup', nazad)
                : dugme(korak === 'meni' ? 'Zatvori' : 'Odustani', nazad, 'nazad')}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  zupcanik: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: '#FFF5B3' },
  ikona: { fontSize: 26, color: '#317E72' },
  pozadina: { flex: 1, backgroundColor: 'rgba(40,79,82,0.40)' },
  centar: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  kartica: { width: '100%', maxWidth: 410, padding: 22, backgroundColor: '#FFFCE0', borderRadius: 28, gap: 12 },
  naslov: { fontFamily: 'Baloo2_700Bold', fontSize: 24, textAlign: 'center', color: '#354D64' },
  opis: { textAlign: 'center', color: '#345F56', fontSize: 15, lineHeight: 21 },
  labela: { fontFamily: 'Baloo2_700Bold', color: '#354D64', fontSize: 16 },
  unos: { borderRadius: 15, borderWidth: 1, borderColor: '#74B9AF', backgroundColor: '#FFF', paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: '#203934' },
  dugme: { minHeight: 48, padding: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  glavno: { backgroundColor: '#C2EFEC' },
  recenzije: { backgroundColor: '#E1C6F7' },
  odjava: { backgroundColor: '#FFD6DF' },
  nazad: { backgroundColor: '#FFF0AB' },
  tekstDugmeta: { color: '#30465B', fontSize: 17, fontFamily: 'Baloo2_700Bold' },
  tekstOdjave: { color: '#902944' },
  greska: { color: '#A02443', textAlign: 'center', fontSize: 15 },
});
