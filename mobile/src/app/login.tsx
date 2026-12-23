import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { useFocusEffect, useRouter } from 'expo-router';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { odaberiLokalniProfil } from '../lib/lokalni-rezultati';
import { apiUrl, mobilniApi, provjeriOdgovor } from '../mobilni-api';

const skriveniProfiliKey = 'curiosity-corner:skriveni-profili:v1';
const boje = ['#F27C8D', '#4472C4', '#3CB878', '#F2A93B', '#9B59B6'];

type Avatar = {
  id: number;
  naziv: string;
  putanjaSlike: string;
};

function slikaAvatara(avatar: Avatar) {
  return apiUrl ? { uri: `${apiUrl}${avatar.putanjaSlike}` } : undefined;
}

function lokalniAvatar(putanjaSlike: string) {
  const nazivFajla = putanjaSlike.slice(putanjaSlike.lastIndexOf('/') + 1);
  return new File(Paths.document, `avatar-${nazivFajla}`);
}

async function sacuvajSlikuAvatara(putanjaSlike: string, signal?: AbortSignal) {
  if (Platform.OS === 'web') return;

  const fajl = lokalniAvatar(putanjaSlike);
  if ((fajl.size ?? 0) > 0) return fajl.uri;
  if (!apiUrl) throw new Error('Adresa API-ja nije podešena.');

  const odgovor = await fetch(`${apiUrl}${putanjaSlike}`, { signal });
  if (!odgovor.ok) throw new Error('Slika avatara nije dostupna.');

  const slika = new Uint8Array(await odgovor.arrayBuffer());
  if (signal?.aborted) return;
  if (!slika.length) throw new Error('Slika avatara je prazna.');
  if ((fajl.size ?? 0) === 0) {
    fajl.create({ overwrite: true });
    fajl.write(slika);
  }
  return fajl.uri;
}

function SlikaProfila({ avatar, ime }: { avatar: Avatar; ime: string }) {
  const { putanjaSlike } = avatar;
  const [lokalnaPutanja, setLokalnaPutanja] = useState<string>();
  const [greska, setGreska] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void sacuvajSlikuAvatara(putanjaSlike, controller.signal)
      .then((uri) => {
        if (!controller.signal.aborted && uri) {
          setLokalnaPutanja(uri);
          setGreska(false);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [putanjaSlike]);

  const izvor = lokalnaPutanja ? { uri: lokalnaPutanja } : slikaAvatara(avatar);
  if (!izvor || greska) return <Text style={styles.plus}>{ime.charAt(0).toUpperCase()}</Text>;

  return <Image source={izvor} style={styles.avatarImage} resizeMode="contain" onError={() => setGreska(true)} />;
}

// Dimenzije petougla - krugovi se raspoređuju po zamišljenom krugu i povezuju linijama
const PENTAGON_SIZE = 280;
const CENTER = PENTAGON_SIZE / 2;
const RADIUS = 105;
const CIRCLE_SIZE = 90;

// 5 tačaka ravnomerno raspoređenih po krugu (počevši od vrha, u smeru kazaljke)
const pentagonPoints = [0, 1, 2, 3, 4].map((i) => {
  const angle = (-90 + i * 72) * (Math.PI / 180);
  return {
    x: CENTER + RADIUS * Math.cos(angle),
    y: CENTER + RADIUS * Math.sin(angle),
  };
});

type Profile = {
  name: string;
  color: string;
  avatar: Avatar | null;
  idIgraca: string;
} | null;

type ProfilIzBaze = { idIgraca: string; ime: string; avatar: Avatar | null };

export default function LoginScreen() {
  const router = useRouter();

  const [profiles, setProfiles] = useState<Profile[]>(Array(5).fill(null));
  const [profilesReady, setProfilesReady] = useState(false);
  const [prijavljen, setPrijavljen] = useState(false);
  const [email, setEmail] = useState('');
  const [lozinka, setLozinka] = useState('');
  const [prijavaUToku, setPrijavaUToku] = useState(false);
  const [profilesError, setProfilesError] = useState<string | null>(null);
  const [brisanjeIndex, setBrisanjeIndex] = useState<number | null>(null);
  const [briseSe, setBriseSe] = useState(false);

  const ucitajProfile = useCallback(async (signal?: AbortSignal) => {
    const odgovor = await mobilniApi('/api/igraci', { signal });
    if (signal?.aborted) return;
    if (odgovor.status === 401 || odgovor.status === 403) {
      setPrijavljen(false);
      setProfiles(Array(5).fill(null));
      setProfilesReady(true);
      return;
    }
    await provjeriOdgovor(odgovor, 'Profili se nisu mogli učitati.');
    const podaci: ProfilIzBaze[] = await odgovor.json();
    const skriveni: string[] = JSON.parse(await AsyncStorage.getItem(skriveniProfiliKey) ?? '[]');
    const prikazani = podaci.filter((profil) => !skriveni.includes(profil.idIgraca));
    if (signal?.aborted) return;
    setProfiles(boje.map((color, indeks) => {
      const profil = prikazani[indeks];
      return profil ? { name: profil.ime, color, avatar: profil.avatar, idIgraca: profil.idIgraca } : null;
    }));
    setPrijavljen(true);
    setProfilesReady(true);
  }, []);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setProfilesReady(false);
    setProfilesError(null);
    void ucitajProfile(controller.signal).catch(() => {
      if (controller.signal.aborted) return;
      setProfilesReady(true);
      setPrijavljen(false);
      setProfiles(Array(5).fill(null));
      setProfilesError('Profili se nisu mogli učitati. Provjeri vezu s backendom.');
    });
    return () => controller.abort();
  }, [ucitajProfile]));

  const prijaviSe = async () => {
    if (prijavaUToku || !email.trim() || !lozinka) return;
    setPrijavaUToku(true);
    setProfilesError(null);
    try {
      const odgovor = await mobilniApi('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), lozinka }),
      });
      await provjeriOdgovor(odgovor, 'Prijava trenutno nije uspjela.');
      setLozinka('');
      await ucitajProfile();
    } catch (greska) {
      setProfilesError(greska instanceof Error ? greska.message : 'Prijava trenutno nije uspjela.');
    } finally {
      setPrijavaUToku(false);
    }
  };

  const dodajProfil = () => {
    if (!profilesReady || !prijavljen) return;
    if (profiles.every(Boolean)) {
      setProfilesError('Ukloni jedan profil iz prikaza da oslobodiš mjesto.');
      return;
    }
    router.push('/signup');
  };

  const [avatarModalVisible, setAvatarModalVisible] = useState(false);
  const [avatarPickIndex, setAvatarPickIndex] = useState<number | null>(null);
  const [avatars, setAvatars] = useState<Avatar[] | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSaveError, setAvatarSaveError] = useState(false);
  const savingProfile = useRef(false);

  useEffect(() => {
    if (!avatarModalVisible) return;

    const controller = new AbortController();

    async function ucitajAvatare() {
      try {
        if (!apiUrl) throw new Error('Podesi EXPO_PUBLIC_API_URL u mobile/.env.local.');

        const odgovor = await mobilniApi('/api/avatari?aktivan=true', { signal: controller.signal });
        if (!odgovor.ok) throw new Error(`Učitavanje avatara nije uspjelo (HTTP ${odgovor.status}).`);

        const lista: Avatar[] = await odgovor.json();
        if (!controller.signal.aborted) setAvatars(lista);
      } catch (greska) {
        if (controller.signal.aborted) return;
        setAvatarError(greska instanceof Error ? greska.message : 'Učitavanje avatara nije uspjelo.');
      }
    }

    void ucitajAvatare();
    return () => controller.abort();
  }, [avatarModalVisible]);

  const otvoriIzborAvatara = (index: number) => {
    setAvatars(null);
    setAvatarError(null);
    setAvatarSaveError(false);
    setAvatarPickIndex(index);
    setAvatarModalVisible(true);
  };

  const zatvoriIzborAvatara = () => {
    if (!savingProfile.current) setAvatarModalVisible(false);
  };

  const izaberiAvatar = async (avatar: Avatar) => {
    if (avatarPickIndex === null || savingProfile.current) return;

    const noviProfili = [...profiles];
    const profil = noviProfili[avatarPickIndex];
    if (!profil) return;

    noviProfili[avatarPickIndex] = { ...profil, avatar };
    savingProfile.current = true;
    setAvatarSaveError(false);
    try {
      const odgovor = await mobilniApi(`/api/igraci/${profil.idIgraca}/avatar`, {
        method: 'PUT',
        body: JSON.stringify({ idAvatara: avatar.id }),
      });
      await provjeriOdgovor(odgovor, 'Avatar se nije mogao sačuvati.');
      setProfiles(noviProfili);
      setProfilesError(null);
      setAvatarModalVisible(false);
      setAvatarPickIndex(null);
    } catch {
      setAvatarSaveError(true);
    } finally {
      savingProfile.current = false;
    }
  };

  const kliknutoNaProfil = async (index: number) => {
    const profil = profiles[index];

    if (!profil) {
      // Nema naloga na ovom mestu -> kreiranje novog naloga
      dodajProfil();
      return;
    }

    if (!profil.avatar) {
      // Nalog postoji, ali avatar nije izabran -> otvori izbor avatara
      otvoriIzborAvatara(index);
      return;
    }

    try {
      await odaberiLokalniProfil(profil.idIgraca, profil.name);
      setProfilesError(null);
      router.push('/categories');
    } catch {
      setProfilesError('Izabrani profil se nije mogao sačuvati na uređaju.');
    }
  };

  const obrisiProfil = async () => {
    const profil = brisanjeIndex === null ? null : profiles[brisanjeIndex];
    if (!profil || savingProfile.current) return;
    savingProfile.current = true;
    setBriseSe(true);
    try {
      const skriveni: string[] = JSON.parse(await AsyncStorage.getItem(skriveniProfiliKey) ?? '[]');
      await AsyncStorage.setItem(skriveniProfiliKey, JSON.stringify([...skriveni, profil.idIgraca]));
      await ucitajProfile();
      setProfilesError(null);
      setBrisanjeIndex(null);
    } catch {
      setProfilesError('Profil se nije mogao ukloniti s uređaja. Pokušaj ponovo.');
      setBrisanjeIndex(null);
    } finally {
      savingProfile.current = false;
      setBriseSe(false);
    }
  };

  const { width, height } = useWindowDimensions();
  const scale = Math.min(1, (width - 60) / 330, Math.max(0.75, (height - 340) / PENTAGON_SIZE));
  const compact = height < 720;
  const profilZaBrisanje = brisanjeIndex === null ? null : profiles[brisanjeIndex];

  return (
    <View style={[styles.container, prijavljen && styles.profileScreen]}>
      <TouchableOpacity style={[styles.backButton, prijavljen && styles.profileBack]} onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
        <Image source={require('../../assets/images/back.png')} style={styles.backIcon} resizeMode="contain" />
      </TouchableOpacity>

      <TouchableOpacity style={[styles.menuButton, prijavljen && styles.profileMenu]} onPress={() => router.push('/')}>
        <Image source={require('../../assets/images/menu.png')} style={styles.menuIcon} resizeMode="contain" />
      </TouchableOpacity>

      <Image source={require('@/assets/images/bear.png')} pointerEvents="none" style={[styles.bearStyle, prijavljen && styles.profileBear]} resizeMode="contain" />

      {prijavljen && <TouchableOpacity style={styles.addButton} onPress={dodajProfil}>
        <Image source={require('../../assets/images/add.png')} style={styles.addIcon} resizeMode="contain" />
      </TouchableOpacity>}

      <View style={[styles.card, prijavljen && styles.profileCard]}>
        {profilesError && <Text style={styles.avatarMessage}>{profilesError}</Text>}
        {!profilesReady ? <ActivityIndicator /> : !prijavljen ? (
          <View style={styles.formaPrijave}>
            <TextInput style={styles.unosPrijave} accessibilityLabel="E-mail" placeholder="E-mail"
              value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"
              autoComplete="email" />
            <TextInput style={styles.unosPrijave} accessibilityLabel="Lozinka" placeholder="Lozinka"
              value={lozinka} onChangeText={setLozinka} secureTextEntry autoComplete="current-password"
              onSubmitEditing={prijaviSe} />
            <TouchableOpacity style={styles.createButton} onPress={prijaviSe} disabled={prijavaUToku}>
              <Text style={styles.createButtonText}>{prijavaUToku ? 'Prijava…' : 'Prijavi se'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/signUpFirst')}>
              <Text style={styles.avatarMessage}>Registruj nalog ili potvrdi e-mail</Text>
            </TouchableOpacity>
          </View>
        ) : (
        <ScrollView contentContainerStyle={styles.profileContent}>
        <View style={[styles.pentagonContainer, {
          transform: [{ scale }],
          marginVertical: (scale - 1) * PENTAGON_SIZE / 2,
        }]}>

          {/* Linije koje povezuju krugove u oblik petougla */}
          <Svg
            width={PENTAGON_SIZE}
            height={PENTAGON_SIZE}
            style={styles.pentagonSvg}
            pointerEvents="none"
          >
            {pentagonPoints.map((tacka, i) => {
              const sledeca = pentagonPoints[(i + 1) % pentagonPoints.length];
              return (
                <Line
                  key={i}
                  x1={tacka.x}
                  y1={tacka.y}
                  x2={sledeca.x}
                  y2={sledeca.y}
                  stroke="#F27C8D"
                  strokeWidth={3}
                />
              );
            })}
          </Svg>

          {pentagonPoints.map((tacka, index) => {
            const profil = profiles[index];

            return (
              <Fragment key={index}>
                <TouchableOpacity
                  style={[
                    styles.avatarCircle,
                    {
                      left: tacka.x - CIRCLE_SIZE / 2,
                      top: tacka.y - CIRCLE_SIZE / 2,
                    },
                  ]}
                  disabled={!profilesReady}
                  onPress={() => kliknutoNaProfil(index)}
                >
                  {profil ? (
                    <>
                      {profil.avatar ? (
                        <SlikaProfila key={profil.avatar.putanjaSlike} avatar={profil.avatar} ime={profil.name} />
                      ) : (
                        <TouchableOpacity
                          style={styles.plusBadge}
                          disabled={!profilesReady}
                          onPress={() => otvoriIzborAvatara(index)}
                        >
                          <Text style={styles.plusBadgeText}>+</Text>
                        </TouchableOpacity>
                      )}

                      <Text style={[styles.profileName, { color: profil.color }]}>
                        {profil.name}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.plus}>+</Text>
                  )}
                </TouchableOpacity>
                {profil && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Ukloni profil ${profil.name}`}
                    disabled={!profilesReady}
                    hitSlop={8}
                    onPress={() => setBrisanjeIndex(index)}
                    style={[
                      styles.deleteBadge,
                      { left: tacka.x + CIRCLE_SIZE / 2 - 10, top: tacka.y - CIRCLE_SIZE / 2 - 4 },
                    ]}
                  >
                    <Svg width={16} height={16} viewBox="0 0 24 24">
                      <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"
                        fill="none" stroke="#782744" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                  </TouchableOpacity>
                )}
              </Fragment>
            );
          })}
        </View>

        <View style={styles.profileActions}>
          <TouchableOpacity style={[styles.createButton, styles.profileCreateButton, compact && styles.compactAction]} onPress={dodajProfil}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.createButtonText}>Kreiraj novi profil</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.parentReviewButton, compact && styles.compactAction]} accessibilityRole="button" accessibilityLabel="Napredak" onPress={() => router.push('/roditeljski-kutak')}>
            <Image source={require('../../assets/images/napredak1.png')} style={styles.parentReviewIcon} resizeMode="contain" />
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.parentReviewText}>Napredak</Text>
          </TouchableOpacity>
        </View>
        </ScrollView>)}
      </View>

      <Modal
        visible={!!profilZaBrisanje}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!savingProfile.current) setBrisanjeIndex(null); }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Ukloniti profil?</Text>
            <Text style={styles.avatarMessage}>{profilZaBrisanje?.name} bit će uklonjen iz petougla na ovom uređaju.</Text>
            <View style={styles.deleteActions}>
              <TouchableOpacity accessibilityRole="button" disabled={briseSe} onPress={() => setBrisanjeIndex(null)}
                style={styles.modalCloseButton}>
                <Text style={styles.modalCloseButtonText}>Odustani</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" disabled={briseSe} onPress={obrisiProfil}
                style={[styles.modalCloseButton, styles.confirmDelete]}>
                <Text style={styles.modalCloseButtonText}>{briseSe ? 'Uklanjanje…' : 'Ukloni'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal za izbor avatara */}
      <Modal
        visible={avatarModalVisible}
        transparent
        animationType="fade"
        onRequestClose={zatvoriIzborAvatara}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Izaberi avatar</Text>
            {avatarSaveError && (
              <Text style={styles.avatarMessage}>Avatar se nije mogao sačuvati. Izaberi ga ponovo.</Text>
            )}

            {avatarError ? (
              <Text style={styles.avatarMessage}>{avatarError}</Text>
            ) : avatars === null ? (
              <ActivityIndicator style={styles.avatarMessage} accessibilityLabel="Učitavam avatare" />
            ) : avatars.length === 0 ? (
              <Text style={styles.avatarMessage}>Nema aktivnih avatara.</Text>
            ) : (
              <View style={styles.avatarOptionsRow}>
                {avatars.map((avatar) => (
                  <TouchableOpacity key={avatar.id} onPress={() => izaberiAvatar(avatar)} accessibilityLabel={avatar.naziv}>
                    <Image source={slikaAvatara(avatar)} style={styles.avatarOptionImage} resizeMode="contain" />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={zatvoriIzborAvatara}
            >
              <Text style={styles.modalCloseButtonText}>Zatvori</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  formaPrijave: {
    width: '100%',
    gap: 12,
    alignItems: 'center',
  },
  unosPrijave: {
    width: '90%',
    borderWidth: 1,
    borderColor: '#F27C8D',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#fff',
  },
  deleteBadge: {
    position: 'absolute',
    zIndex: 2,
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: '#FFF1F5',
    borderWidth: 1,
    borderColor: '#F27C8D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  confirmDelete: { backgroundColor: '#F7B8C9' },

  container: {
    flex: 1,
    backgroundColor: '#9ADFCD',
    padding: 24,
    paddingTop: 40,
  },

  menuButton: {
    top: -40,
    right: 50,
  },

  menuIcon: {
    height: 90,
    width: 150,
  },

  backButton: {
    top: 30,
    right: -270,
  },

  backIcon: {
    height: 50,
    width: 100,
  },

  addButton: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    width: 60,
    height: 70,
    zIndex: 100,
  },

  addIcon: {
    height: 70,
    width: 60,
    position: 'absolute',
  },

  card: {
    flex: 1,
    backgroundColor: '#F2F58C',
    borderWidth: 15,
    borderColor: '#FCD0C5',
    padding: 20,
    marginTop: -230,
    justifyContent: 'center',
    marginBottom: 30,
  },

  pentagonContainer: {

    width: PENTAGON_SIZE,
    height: PENTAGON_SIZE,
    alignSelf: 'center',
    position: 'relative',
  },

  pentagonSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },

  avatarCircle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: '#fff',
    borderWidth: 6,
    borderColor: '#9ADFCD',
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },

  plusBadge: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F27C8D',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },

  plusBadgeText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Baloo2_700Bold',
  },

  plus: {
    fontSize: 40,
    color: '#F27C8D',
    fontFamily: 'Baloo2_700Bold',
  },

  profileName: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 16,
    textAlign: 'center',
  },

  profileBack: { alignSelf: 'flex-end', right: 0, width: 100 },
  profileMenu: { width: 150, right: 32 },
  profileScreen: { paddingHorizontal: 12, paddingBottom: 16 },
  profileCard: { padding: 0, marginBottom: 0, marginTop: -50 },
  profileContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 36,
    paddingBottom: 20,
  },
  profileBear: { position: 'absolute', left: 8, bottom: 0, width: 48, height: 48 },
  profileActions: {
    width: '88%',
    maxWidth: 300,
    gap: 10,
    marginTop: 24,
  },
  profileCreateButton: { flex: 0 },
  compactAction: { height: 48 },

  createButton: {
    flex: 1,
    height: 56,
    backgroundColor: '#C2EFEC',
    paddingHorizontal: 8,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },

  createButtonText: {
    fontFamily: 'Baloo2_700Bold',
    color: '#F27C8D',
    fontSize: 18,
    textShadowColor: '#b93148',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },

  parentReviewButton: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
    borderRadius: 24,
    backgroundColor: '#D9A8F2',
  },

  parentReviewIcon: { width: 26, height: 26 },

  parentReviewText: {
    fontSize: 18,
    flexShrink: 1,
    color: '#49627B',
    fontFamily: 'Baloo2_700Bold',
  },

  bearStyle: {
    width: 150,
    height: 180,
    zIndex: 100,
    left: 210,
    bottom: -480,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalContent: {
    backgroundColor: '#F2F58C',
    borderRadius: 20,
    borderWidth: 8,
    borderColor: '#FCD0C5',
    padding: 24,
    alignItems: 'center',
  },

  modalTitle: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#F27C8D',
    marginBottom: 16,
  },

  avatarOptionsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },

  avatarMessage: {
    marginBottom: 16,
    textAlign: 'center',
  },

  avatarOptionImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#9ADFCD',
  },

  modalCloseButton: {
    backgroundColor: '#C2EFEC',
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 20,
  },

  modalCloseButtonText: {
    fontFamily: 'Baloo2_700Bold',
    color: '#F27C8D',
  },

});
