import { StyleSheet } from 'react-native';

export const stilPoruke = StyleSheet.create({
  kartica: {
    alignItems: 'center', justifyContent: 'center', maxWidth: '100%',
    backgroundColor: '#176B59', borderColor: '#F2F58C', borderWidth: 2,
    borderRadius: 30, paddingHorizontal: 22, paddingVertical: 10,
    shadowColor: '#285F56', shadowOpacity: 0.16, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  tekst: { color: '#FFFFFF', fontFamily: 'Baloo2_700Bold', fontSize: 20, textAlign: 'center' },
});
