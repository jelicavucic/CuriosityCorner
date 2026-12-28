import { Text, TextInput } from '@/tekst';
import { IzborPisma, usePismo } from '@/pismo';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { mobilniApi, provjeriOdgovor } from '../mobilni-api';

const ageGroups = [
  { id: '4_5', naziv: '4 - 5 godina' },
  { id: '6_7', naziv: '6 - 7 godina' },
  { id: '8_9', naziv: '8 - 9 godina' },
  { id: '10_PLUS', naziv: '10 + godina' },
];


export default function SignupScreen() {
  const { t } = usePismo();
  const router = useRouter();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [selectedAge, setSelectedAge] = useState<string | null>(null);
  const [greska, setGreska] = useState<string>();
  const [saljeSe, setSaljeSe] = useState(false);
  const [dozvoljen, setDozvoljen] = useState(false);
  const zahtjevUToku = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void mobilniApi('/api/igraci', { signal: controller.signal })
      .then(async (odgovor) => {
        if (controller.signal.aborted) return;
        if (odgovor.status === 401 || odgovor.status === 403) {
          router.replace('/login');
          return;
        }
        await provjeriOdgovor(odgovor, 'Prijava se nije mogla provjeriti.');
        setDozvoljen(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setGreska('Prijava se nije mogla provjeriti.');
      });
    return () => controller.abort();
  }, [router]);

  const handleRegister = async () => {
    if (zahtjevUToku.current || !dozvoljen) return;
    if (!name.trim() || !username.trim() || !selectedAge) {
      setGreska('Unesi sva polja i odaberi uzrast. ');
      return;
    }
    zahtjevUToku.current = true;
    setSaljeSe(true);
    setGreska(undefined);
    try {
      const odgovor = await mobilniApi('/api/igraci', {
        method: 'POST',
        body: JSON.stringify({ ime: name.trim(), korisnickoIme: username.trim(), grupaUzrasta: selectedAge }),
      });
      if (odgovor.status === 401 || odgovor.status === 403) {
        router.replace('/login');
        return;
      }
      await provjeriOdgovor(odgovor, 'Profil trenutno nije moguće kreirati.');
      router.replace('/login');
    } catch (greska) {
      setGreska(greska instanceof Error ? greska.message : 'Profil trenutno nije moguće kreirati.');
    } finally {
      zahtjevUToku.current = false;
      setSaljeSe(false);
    }
  };


  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Image
          source = {require('../../assets/images/back.png')}
          style={styles.backIcon}
          resizeMode='contain'
        />
      </TouchableOpacity>

      <IzborPisma top={68} />
      <TouchableOpacity style={styles.menuButton} onPress={() => router.push('/')}>
              <Image
               source={require('../../assets/images/menu.png')}
               style={styles.menuIcon}
               resizeMode="contain"
              />
            </TouchableOpacity>

      <View style={styles.card}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>{t('Dobrodošli!')}</Text>

        <Image
          source={require('../../assets/images/birds.png')}
          style={styles.birdIcon}
          resizeMode='contain'
        />

        <Image
          source={require('../../assets/images/children.png')}
          style={styles.childIcon}
          resizeMode='contain'
        />

        <Image
          source={require('../../assets/images/baloons.png')}
          style={styles.baloonIcon}
          resizeMode='contain'
        />

        <Text style={styles.label}>{t('Unesite ime:')}</Text>
        <TextInput style={styles.input} placeholder={t('Ime:')} value={name} onChangeText={setName} />

        <Text style={styles.label}>{t('Unesite korisničko ime:')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('Korisničko ime:')}
          value={username}
          onChangeText={setUsername}
          maxLength={20}
        />


      
        <Text style={styles.label}>{t('Izaberite starosnu dob:')}</Text>
        {ageGroups.map((age) => (
          <TouchableOpacity key={age.id} style={styles.radioRow} onPress={() => setSelectedAge(age.id)}
            accessibilityRole="radio" accessibilityState={{ checked: selectedAge === age.id }}>
            <View style={styles.radioCircle}>
              {selectedAge === age.id && <View style={styles.radioSelected} />}
            </View>
            <Text style={styles.radioLabel}>{t(age.naziv)}</Text>
          </TouchableOpacity>
        ))}

        {greska && <Text accessibilityRole="alert" style={styles.greska}>{t(greska)}</Text>}
        <TouchableOpacity style={styles.signupButton} onPress={handleRegister} disabled={saljeSe || !dozvoljen}>
          <Text style={styles.signupButtonText}>{saljeSe ? t('Spremanje…') : t('Kreiraj profil')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#9ADFCD', padding: 24, paddingTop: 60 },
  greska: { color: '#782744', textAlign: 'center', marginTop: 12 },
 menuButton:{
    top:-60,
    right:50,
  },
  menuIcon:{
    height:90,
    width:150,
  },
  backButton: {
    top: 5,
    alignSelf: 'flex-end',
    right: -38,
  },
  backIcon:{
    height:50,
    width:100,
  },
  card: {
    flex: 1,
    backgroundColor: '#F2F58C',
    borderWidth: 4,
    borderColor: '#F4A261',
    padding: 10,
    marginTop: -75,
  },
  title: { lineHeight: 31,
    marginTop:60,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 22,
    color: '#F27C8D',
    textAlign: 'center',
    marginBottom: 30,
    

    textShadowColor: '#92cff0', 
    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,


  },
  label: { lineHeight: 17,
    fontFamily: 'Baloo2_700',
    color: '#F27C8D',
    marginBottom: 10,
    marginTop: 10,
    fontSize:12,
    marginLeft:40,

    textShadowColor: '#c6dfed',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  dob:{
    fontFamily: 'Baloo2_700',
    color: '#F27C8D',
    marginBottom: 10,
    marginTop: 10,
    fontSize:12,
    marginLeft:20,

    textShadowColor: '#c6dfed',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  input: {
    lineHeight: 20,
    backgroundColor: '#C2EFEC',
    borderRadius: 40,
    padding: 14,
    fontFamily: 'Baloo2_400Regular',
    marginTop:-10,
    marginBottom:14,
    width:250,
    marginLeft:23,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 10,
    marginLeft:45,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#39cec4',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor:'#ffffff',
  },
  radioSelected: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#C2EFEC',
  },
  radioLabel: { lineHeight: 20,
    fontFamily: 'Baloo2_700Bold',
    color: '#F27C8D',
  },
  signupButton: {
    backgroundColor: '#C2EFEC',
    paddingVertical: 16,
    borderRadius: 70,
    alignItems: 'center',
    alignSelf: 'center',
    width: 110,
    height: 110,
    justifyContent: 'center',
    marginTop: 30,
    borderColor:'#FCD0C5',
    borderWidth:4,
  },
  signupButtonText: { lineHeight: 24,
    fontFamily: 'Baloo2_700Bold',
    color: '#ffffff',
    fontSize: 17,
    textAlign: 'center',

    textShadowColor: '#c08d1e', 
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,

  },
  birdIcon:{
    width:141,
    height:136,
    position:'absolute',
    right:-50,
    top:30,
  },
  childIcon:{
    width:470,
    height:250,
    position:'absolute',
    bottom:-60,
    left:-60,

  },
  baloonIcon:{
    width:200,
    height:220,
    position:'absolute',
    left:-70,
    top:-50,
  },
});
