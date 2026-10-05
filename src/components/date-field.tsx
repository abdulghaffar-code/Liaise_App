import { Platform , Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

import { ISO_DAY_FORMAT, displayDate } from '@/utils/dates';
import { format, parse } from 'date-fns';

/**
 * DateField — shows a tappable field; opens native date picker.
 * Value is an ISO day string ('YYYY-MM-DD'). Android uses a dialog,
 * iOS inline spinner rendered below the field.
 */

import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { FormInput } from '@/components/ui';


export function DateField({
  label = 'Date',
  value,
  onChange,
  error,
}: {
  label?: string;
  value: string;
  onChange: (isoDay: string) => void;
  error?: string;
}) {

  const [showPicker, setShowPicker] = useState(false);
  const jsDate = parse(value, ISO_DAY_FORMAT, new Date());

  if (Platform.OS === 'web') {
    return <FormInput label={label} value={value} onChangeText={onChange}
      placeholder="YYYY-MM-DD" autoCapitalize="none" error={error} />;
  }

  return (
    <View>
      <Pressable onPress={() => setShowPicker(true)}>
        <View pointerEvents="none">
          <FormInput
            label={label}
            value={displayDate(value)}
            editable={false}
            error={error}
          />
        </View>
      </Pressable>
      {showPicker ? (
        <View style={styles.pickerContainer}>
          <DateTimePicker
            value={!Number.isNaN(jsDate.getTime()) ? jsDate : new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            themeVariant="light"
            onChange={(_, selected) => {
              if (Platform.OS === 'android') setShowPicker(false);
              if (selected) {
                onChange(format(selected, ISO_DAY_FORMAT));
              }
            }}
          />
          {Platform.OS === 'ios' ? (
            <Pressable onPress={() => setShowPicker(false)} style={styles.doneButton}>
              <ThemedText type="smallBold" themeColor="primary">
                Done
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pickerContainer: {
    marginBottom: 16,
    alignItems: 'center',
  },
  doneButton: {
    padding: 8,
  },
});
