import { useRouter } from 'expo-router';
import React from 'react';
import { Image, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const CIRCLE_SIZE = 130

export default function CategoriesScreen() {
    const router = useRouter();
    
  return (
    <ImageBackground
      source={require('../../assets/images/pozadinaABC.png')} // putanja do tvoje slike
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

        <Text style={[styles.titleStyle, styles.titleText]}>ABC</Text>
        
        <Image source={require('../../assets/images/abc.png')} style={styles.abcIcon} />

        <View style={styles.buttonsContainer}>
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                        <TouchableOpacity style={[styles.yellowCircle]} onPress={() => router.push('/math')}>
                             <Image
                                source={require('../../assets/images/slovoPoSlovo.png')}
                                style={[styles.imageStyle, {height:140, width: 130}]}
                                resizeMode='contain'
                             />
                        </TouchableOpacity>
                        <Text style = {[styles.buttonLabel]}>Slovo po slovo</Text>
                </View>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}>
                        <Image
                            source={require('../../assets/images/jezicnaAvantura.png')}
                            style={[styles.imageStyle, {height:120, width: 120}]}
                            resizeMode='contain'
                            />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel]}>Jezična avantura</Text>
                </View>
            </View>
        
            <View style={styles.row}>
                <View style={styles.buttonWrapper}>
                    <TouchableOpacity style={[styles.yellowCircle]}>
                        <Image
                            source={require('../../assets/images/galaksijaGramatike.png')}
                            style={[styles.imageStyle, {height:130, width: 120, marginLeft:-5}]}
                            resizeMode='contain'
                        />
                    </TouchableOpacity>
                    <Text style = {[styles.buttonLabel]}>Galaksija gramatike</Text>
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
    paddingHorizontal: 120,
    alignSelf: 'center', 
    marginTop: 150,
    borderRadius: 40,
    borderColor: '#f48794',
    borderWidth: 2,
  },

  titleText: {
    color: '#93f4a5',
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
  abcIcon: {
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
gap: 30,         
marginBottom: 40,
},

rowCenter: {
  alignItems: 'center',
  marginTop: -20,
},

yellowCircle: {
  width: CIRCLE_SIZE,
  height: CIRCLE_SIZE,
  borderRadius: CIRCLE_SIZE / 2,  
  borderWidth: 2,
  backgroundColor: '#F2F58C',      
  justifyContent: 'center',
  alignItems: 'center',
  borderColor: '#f48794',
},
buttonWrapper: {
    alignItems: 'center',
},
buttonLabel: {
    marginTop: 3,
    fontSize: 17,
    fontFamily: 'Baloo2_700Bold',
    color: '#f48794',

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