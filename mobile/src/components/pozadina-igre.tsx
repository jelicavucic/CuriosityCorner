import type { ReactNode } from 'react';
import { ImageBackground, StyleSheet } from 'react-native';

export function PozadinaIgre({ children }: { children: ReactNode }) {
  return <ImageBackground source={require('../../assets/images/pozadinaSvijetOkoNas.png')} resizeMode="cover" style={styles.background}>{children}</ImageBackground>;
}

const styles = StyleSheet.create({ background: { flex: 1, backgroundColor: '#9ADFCD' } });
