import { Children } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeInput, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

const imaCirilicu = /[А-Яа-яЉљЊњЂђЋћЏџЈј]/;

// Nunito ima viša velika slova i šire natpise od Baloo 2 pri istom fontSize.
// Korigujemo samo veličinu glifova, a zadržavamo zadatu visinu reda.
function stilCirilice(izgled?: TextStyle | null) {
  const bold = izgled?.fontFamily?.includes('700') || Number(izgled?.fontWeight) >= 700;
  const velicina = izgled?.fontSize ?? 14;
  return {
    fontFamily: bold ? 'Nunito_700Bold' : 'Nunito_400Regular',
    fontWeight: 'normal' as const,
    fontSize: Math.round(velicina * (bold ? 0.90 : 0.94) * 10) / 10,
  };
}

export function TextInput({ style, ...props }: TextInputProps) {
  const tekst = props.value || props.placeholder || '';
  return <NativeInput {...props} style={[style, imaCirilicu.test(tekst) && stilCirilice(StyleSheet.flatten(style))]} />;
}

// Baloo 2 ostaje za latinicu. Rezervni font biramo prema sadržaju,
// jer npr. imena profila i stavke menija mogu biti na drugom pismu.
export function Text({ style, children, ...props }: TextProps) {
  const cirilica = Children.toArray(children).some(
    dio => typeof dio === 'string' && imaCirilicu.test(dio)
  );
  return (
    <NativeText {...props} style={cirilica ? [style, stilCirilice(StyleSheet.flatten(style))] : style}>
      {children}
    </NativeText>
  );
}
