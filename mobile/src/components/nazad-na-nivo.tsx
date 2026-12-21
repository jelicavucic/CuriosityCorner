import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

export function NazadNaNivo({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { if (router.canGoBack()) router.back(); }} style={[styles.button, disabled && styles.disabled]}>
    <Text style={styles.text}>‹ Nazad na nivo</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  button: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 5, marginBottom: 6, borderRadius: 24, borderWidth: 2, borderColor: '#EBAE75', backgroundColor: '#FFF3AE' },
  disabled: { opacity: 0.5 },
  text: { fontFamily: 'Baloo2_700Bold', fontSize: 15, color: '#285F56' },
});
