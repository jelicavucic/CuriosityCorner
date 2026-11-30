import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type AsyncStateProps = {
  message?: string;
  title?: string;
};

const colors = {
  text: '#F27C8D',
  muted: '#7A7770',
  card: '#F2F58C',
  accent: '#C2EFEC',
  border: '#FCD0C5',
};

export function LoadingState({ message = 'Učitavanje…' }: AsyncStateProps) {
  return (
    <View style={styles.container} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={colors.text} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

type ErrorStateProps = AsyncStateProps & {
  onRetry?: () => void;
};

export function ErrorState({
  title = 'Došlo je do greške',
  message = 'Pokušajte ponovo.',
  onRetry,
}: ErrorStateProps) {
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <TouchableOpacity style={styles.button} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.buttonText}>Pokušaj ponovo</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

type EmptyStateProps = AsyncStateProps & {
  action?: ReactNode;
};

export function EmptyState({
  title = 'Nema sadržaja',
  message = 'Ovdje trenutno nema ničega za prikaz.',
  action,
}: EmptyStateProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
    margin: 16,
    backgroundColor: colors.card,
    borderWidth: 4,
    borderColor: colors.border,
    borderRadius: 20,
  },
  title: {
    color: colors.text,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    textAlign: 'center',
  },
  message: {
    color: colors.muted,
    fontFamily: 'Baloo2_400Regular',
    fontSize: 16,
    textAlign: 'center',
  },
  button: {
    marginTop: 4,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: colors.accent,
    borderRadius: 24,
  },
  buttonText: {
    color: colors.text,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 16,
  },
});
