import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

const BOJE = ['#F7BE49', '#F27C8D', '#77D4BE', '#A991E8', '#F5D96E', '#F27C8D', '#77D4BE', '#A991E8', '#F7BE49', '#89CFE4', '#F27C8D', '#F5D96E', '#A991E8', '#77D4BE', '#F7BE49', '#89CFE4', '#F27C8D', '#F5D96E'];

export function Konfete() {
  const animacija = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    const kretanje = Animated.timing(animacija, { toValue: 1, duration: 1350, easing: Easing.out(Easing.quad), useNativeDriver: true });
    kretanje.start();
    return () => kretanje.stop();
  }, [animacija]);
  return <View pointerEvents="none" style={styles.omotac}>
    {BOJE.map((boja, index) => {
      const ugao = (index * Math.PI * 2) / BOJE.length;
      const x = Math.cos(ugao) * Math.min(width * (0.32 + (index % 3) * 0.045), 220);
      const y = Math.sin(ugao) * Math.min(height * (0.12 + (index % 4) * 0.025), 180) - 40;
      return <Animated.View key={index} style={[styles.komadic, {
        backgroundColor: boja,
        width: 6 + (index % 3) * 2,
        height: 10 + (index % 4) * 3,
        opacity: animacija.interpolate({ inputRange: [0, 0.12, 0.72, 1], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
        transform: [
          { translateX: animacija.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, x * 0.8, x] }) },
          { translateY: animacija.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, y, y + Math.min(height * 0.3, 250)] }) },
          { rotate: animacija.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${index % 2 ? 300 : -300}deg`] }) },
          { scale: animacija.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.4, 1, 0.8] }) },
        ],
      }]} />;
    })}
  </View>;
}

const styles = StyleSheet.create({
  omotac: { position: 'absolute', width: 1, height: 1, alignItems: 'center', justifyContent: 'center' },
  komadic: { position: 'absolute', width: 9, height: 16, borderRadius: 4 },
});
