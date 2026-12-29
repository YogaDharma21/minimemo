import React from 'react';
import {
  Dimensions,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Colors, MonoFont, Radii } from '@/constants/theme';

type Props = {
  list: string[];
  index: number;
  onClose: () => void;
  onNav: (i: number) => void;
};

export function PhotoViewer({ list, index, onClose, onNav }: Props) {
  const colors = Colors.dark;
  const current = list[index];
  if (!current) return null;

  const hasMultiple = list.length > 1;

  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.bgWell }]}>
        <TouchableOpacity
          style={[
            styles.closeButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={onClose}
          accessibilityLabel="Close photo"
        >
          <Feather name="x" size={20} color={colors.fg} />
        </TouchableOpacity>

        {hasMultiple && (
          <>
            <TouchableOpacity
              style={[
                styles.navButton,
                styles.prevButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => onNav((index - 1 + list.length) % list.length)}
              accessibilityLabel="Previous photo"
            >
              <Feather name="chevron-left" size={22} color={colors.fg} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.navButton,
                styles.nextButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => onNav((index + 1) % list.length)}
              accessibilityLabel="Next photo"
            >
              <Feather name="chevron-right" size={22} color={colors.fg} />
            </TouchableOpacity>
          </>
        )}

        <View style={styles.imageContainer}>
          <Image
            source={{ uri: current }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>

        {hasMultiple && (
          <Text style={[styles.counter, { color: colors.fgMuted }]}>
            {`${index + 1} / ${list.length}`}
          </Text>
        )}
      </View>
    </Modal>
  );
}

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 48,
    right: 16,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: Radii.circle,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navButton: {
    position: 'absolute',
    zIndex: 10,
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: Radii.circle,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prevButton: {
    left: 16,
  },
  nextButton: {
    right: 16,
  },
  imageContainer: {
    width,
    height: height * 0.82,
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  counter: {
    position: 'absolute',
    bottom: 40,
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 12,
  },
});
