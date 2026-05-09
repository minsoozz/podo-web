import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { theme } from '@/shared/config/theme';

const initialValues = {
  artistName: '',
  desiredRow: '',
  desiredSection: '',
  eventDateTime: '',
  eventName: '',
  seatNumber: '',
  seatRow: '',
  venueSection: '',
};

export function ExchangeRequestForm() {
  const [values, setValues] = useState(initialValues);

  return (
    <View style={styles.container}>
      {Object.entries(values).map(([key, value]) => (
        <TextInput
          key={key}
          onChangeText={(nextValue) => setValues((prev) => ({ ...prev, [key]: nextValue }))}
          placeholder={key}
          placeholderTextColor={theme.colors.muted}
          style={styles.input}
          value={value}
        />
      ))}
      <Pressable style={styles.button}>
        <Text style={styles.buttonText}>등록 구조 저장</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
  },
  buttonText: {
    color: theme.colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  container: {
    gap: 12,
    marginTop: 20,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderRadius: 16,
    borderWidth: 1,
    color: theme.colors.text,
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
});
