import { useRouter } from 'expo-router';
import React from 'react';
import { Image, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const CIRCLE_SIZE = 130

export default function CategoriesScreen() {
    const router = useRouter();
    
  return (
    <ImageBackground
      source={require('../../assets/images/pozadinaSvijetOkoNas.png')} // putanja do tvoje slike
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

        <Text style={[styles.titleStyle, styles.titleText]}>Svijet oko nas</Text>
        
        <Image source={require('../../assets/images/svijetOkoNas.png')} style={styles.svijetOkoNasIcon} />

        <View style={styles.buttonsContainer}>
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                        <TouchableOpacity style={[styles.yellowCircle]} onPress={() => router.push('/math')}>
                             <Image
                                source={require('../../assets/images/zivotinje.png')}
                                style={[styles.imageStyle, {height:150, width: 140}]}
                                resizeMode='contain'
                             />
                        </TouchableOpacity>
                        <Text style = {[styles.buttonLabel]}>Životinje</Text>
                </View>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}>
                        <Image
                            source={require('../../assets/images/geografija.png')}
                            style={[styles.imageStyle, {height:140, width: 140}]}
                            resizeMode='contain'
                            />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel]}>Geografija</Text>
                </View>
            </View>
        
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}>
                        <Image
                            source={require('../../assets/images/priroda.png')}
                            style={[styles.imageStyle, {height:140, width: 140}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel]}>Priroda</Text>
                </View>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}>
                        <Image
                            source={require('../../assets/images/test.png')}
                            style={[styles.imageStyle, {height:120, width: 100}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel]}>Test</Text>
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
    paddingHorizontal: 60,
    alignSelf: 'center', 
    marginTop: 150,
    borderRadius: 40,
    borderColor: '#f4c243',
    borderWidth: 2,
  },

  titleText: {
    color: '#88f6f2',
    fontSize: 34,
    fontFamily: 'Baloo2_700Bold',

    textShadowColor: '#4437f7', 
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
  svijetOkoNasIcon: {
    width: 70,
    height: 70,
    borderColor: '#F2F58C',
    borderWidth: 6,
    borderRadius: 60,
    backgroundColor:'#F2F58C',
    marginTop: -15,
  },
row: {
flexDirection: 'row',
gap: 30,          // razmak između krugova u redu
marginBottom: 40, // razmak između redova
},

rowCenter: {
  alignItems: 'center',
  marginTop: -20,
},

yellowCircle: {
  width: CIRCLE_SIZE,
  height: CIRCLE_SIZE,
  borderRadius: CIRCLE_SIZE / 2,  // pola širine/visine = savršen krug
  borderWidth: 2,
  backgroundColor: '#F2F58C',      // žuta boja - promijeni po želji
  justifyContent: 'center',
  alignItems: 'center',
  borderColor: '#f8b334cc',
},
buttonWrapper: {
    alignItems: 'center',
},
buttonLabel: {
    marginTop: 3,
    fontSize: 17,
    fontFamily: 'Baloo2_700Bold',
    color: '#f8b334cc',

    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
    textShadowColor:'#edd391cc',
},
imageStyle: {
    width: 120,
    height: 120,
},
 buttonsContainer: {
    alignItems: 'center', 
    marginTop: 60,
  },
})