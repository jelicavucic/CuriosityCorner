import type { ReactNode } from 'react';
import { ImageBackground, StyleSheet } from 'react-native';

export function PozadinaIgre({ children }: { children: ReactNode }) {
  return <ImageBackground
    source={require('../../assets/images/pozadinaSvijetOkoNas.png')}
    resizeMode="cover"
    imageStyle={styles.image}
    style={styles.background}
  >{children}</ImageBackground>;
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    width: '100%',
    minHeight: '100%',
    alignSelf: 'stretch',
    backgroundColor: '#9ADFCD',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
