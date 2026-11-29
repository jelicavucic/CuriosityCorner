import { useRouter } from 'expo-router';
import { Image, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const CIRCLE_SIZE = 120;

export default function CategoriesScreen() {
    const router = useRouter();
    
  return (
    <ImageBackground
      source={require('../../assets/images/pozadina.png')}
      resizeMode="cover"
      style={styles.background}
    >
      <View style={styles.overlay}>
       <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
               <Image source={require('../../assets/images/back.png')} style={styles.backIcon} resizeMode="contain" />
        </TouchableOpacity>
       
         <TouchableOpacity style={styles.menuButton} onPress={() => router.push('/')}>
               <Image source={require('../../assets/images/menu.png')} style={styles.menuIcon} resizeMode="contain" />
        </TouchableOpacity>

        <Text style={[styles.titleStyle, styles.titleText]}>Kategorije</Text>

             
             
        <View style={styles.buttonsContainer}>
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle, {borderColor: '#F4A261'}]} onPress={() => router.push('/math')}>
                         <Image
                            source={require('../../assets/images/matematika.png')}
                            style={[styles.imageStyle, {height:140, width: 150}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel,{color:'#F4A261', textShadowColor:'#e0ecbecc' }]}>Matematika</Text>
                </View>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle, {borderColor: '#457cd6cc'}]} onPress={() => router.push('/svijetOkoNas')}>
                         <Image
                            source={require('../../assets/images/svijetOkoNas.png')}
                            style={[styles.imageStyle, {height:130, width: 110}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel,{color:'#457cd6cc', textShadowColor:'#ddedafcc' }]}>Svijet oko nas</Text>
                </View>
            </View>

            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle, {borderColor: '#3bbe53cc'}]} onPress={() => router.push('/bajke')}>
                         <Image
                            source={require('../../assets/images/bajke.png')}
                            style={[styles.imageStyle, {height:120, width: 120, marginBottom: 6, marginLeft: 4}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel,{color:'#3bbe53cc', textShadowColor:'#dbe7bacc' }]}>Bajke</Text>
                </View>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle, {borderColor: '#ed7379cc'}]} onPress={() => router.push('/abc')}>
                        <Image
                            source={require('../../assets/images/abc.png')}
                            style={[styles.imageStyle, {height:130, width: 140}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel,{color:'#ed7379cc', textShadowColor:'#dde3efcc' }]}>ABC</Text>
                </View>
                
            </View>

            <View style={styles.rowCenter}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle, {borderColor: '#FCD0C5'}]} onPress={() => router.push('/logika')}>
                        <Image
                            source={require('../../assets/images/logika.png')}
                            style={[styles.imageStyle, {height:130, width: 140}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel,{color:'#FCD0C5', textShadowColor:'#b32a75' }]}>Logika</Text>
                </View>
            </View>
        </View>

      </View>

    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
    menuButton: {
    position: 'absolute',
    top: 50,
    left: -35,
  },

  menuIcon: {
    height: 90,
    width: 150,
  },

  backButton: {
    position: 'absolute',
    top: 67,
    right: -14,
  },

  backIcon: {
    height: 50,
    width: 100,
  },

  titleStyle: {
    backgroundColor: '#FCD0C5',
    paddingVertical: 5,
    paddingHorizontal: 75,
    alignSelf: 'center', 
    marginTop: 150,
    borderRadius: 40,
  },

  titleText: {
    color: '#F2F58C',
    fontSize: 34,
    fontFamily: 'Baloo2_700Bold',

    textShadowColor: '#1d2427', 
    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
  },
  buttonsContainer: {
    alignItems: 'center', 
    marginTop: 60,
  },
  row: {
  flexDirection: 'row',
  gap: 15,          //razmak izmedju krugova u redu
  marginBottom: 30, //razmak izmedju redova
},

rowCenter: {
  alignItems: 'center',
  marginTop: -20,
},

yellowCircle: {
  width: CIRCLE_SIZE,
  height: CIRCLE_SIZE,
  borderRadius: CIRCLE_SIZE / 2, 
  borderWidth: 4,
  backgroundColor: '#F2F58C',     
  justifyContent: 'center',
  alignItems: 'center',
},
buttonWrapper: {
    alignItems: 'center',
},
buttonLabel: {
    marginTop: 3,
    fontSize: 17,
    fontFamily: 'Baloo2_700Bold',

    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
},
imageStyle: {
    width: 120,
    height: 120,
},
});