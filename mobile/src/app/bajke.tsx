import { useRouter } from 'expo-router';
import React from 'react';
import { Image, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import BajkaCitanjeScreen from './bajka-citanje';


export default function CategoriesScreen() {
    const router = useRouter();
    
  return (
    <ImageBackground
      source={require('../../assets/images/pozadinaBajke.png')} 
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

        <Text style={[styles.titleStyle, styles.titleText]}>Bajke</Text>
        
        <Image source={require('../../assets/images/bajke.png')} style={styles.bajkeIcon} />

        <Image source={require('../../assets/images/vila.png')} style={styles.vilaIcon} />
        
        <Image source={require('../../assets/images/kocije.png')} style={styles.kocijeIcon} />

        <View style={styles.buttonsContainer}>
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}>
                        <Image
                            source={require('../../assets/images/slusanjeBajki.png')}
                            style={[styles.imageStyle, {height:100, width: 100}]}
                            resizeMode='contain'
                            />

                            <Text style = {[styles.buttonLabel]}>Slušanje bajki</Text>
                    </TouchableOpacity>
                </View>
            </View>
        
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}  onPress={() => router.push('/bajka-citanje')}>
                        <Image
                            source={require('../../assets/images/citanjeBajki.png')}
                            style={[styles.imageStyle, {height:90, width: 90}]}
                            resizeMode='contain'
                        />
                        <Text style = {[styles.buttonLabel]}>Čitanje bajki</Text>
                    </TouchableOpacity>  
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
    titleStyle: {
    backgroundColor: '#F2F58C',
    paddingVertical: 5,
    paddingHorizontal: 100,
    alignSelf: 'center', 
    marginTop: 150,
    borderRadius: 40,
  },

  titleText: {
    color: '#a7f9ff',
    fontSize: 34,
    fontFamily: 'Baloo2_700Bold',

    textShadowColor: '#08311a', 
    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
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
  bajkeIcon: {
    width: 70,
    height: 70,
    borderColor: '#a7f9ff',
    borderWidth: 4,
    borderRadius: 60,
    backgroundColor: '#F2F58C',
    marginTop: -15,
  },
row: {
marginBottom: 30, //razmak izmedju redova
},

rowCenter: {
  alignItems: 'center',
  marginTop: -20,
},

yellowCircle: {
  width: 300,
  height: 130,
  borderRadius: 60,
  borderWidth: 2,
  backgroundColor: '#F2F58C',
  justifyContent: 'center',
  alignItems: 'center',
  borderColor: '#33d3b3',
  flexDirection: 'row',
  paddingHorizontal: 10, 
},
buttonWrapper: {
    alignItems: 'center',
},
buttonLabel: {
  marginLeft: 10, //razmak izmedju slike i teksta
  fontSize: 25,
  fontFamily: 'Baloo2_700Bold',
  color: '#f7bdaf',

  textShadowOffset: { width: 2, height: 1 },
  textShadowRadius: 3,
  textShadowColor: '#cb4961cc',
},
imageStyle: {
    width: 140,
    height: 140,
    marginLeft: -30,
},
 buttonsContainer: {
    alignItems: 'center', 
    marginTop: 60,
  },
vilaIcon: {
    width: 80,
    height: 80,
    marginLeft: -240,
    marginTop:170,
    position: 'absolute',
},
kocijeIcon: {
    width: 80,
    height: 80,
    marginRight: -230,
    marginTop:170,
    position: 'absolute',
},
})