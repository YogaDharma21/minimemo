import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TabMode } from '@/types';

export function formatCountBadge(
  noteCount: number,
  taskCount: number,
  tabMode: TabMode
): string {
  if (tabMode === 'notes' || (tabMode === 'all' && taskCount === 0)) {
    return `${noteCount} ${noteCount === 1 ? 'note' : 'notes'}`;
  }
  if (tabMode === 'tasks' || (tabMode === 'all' && noteCount === 0)) {
    return `${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`;
  }
  return `${noteCount}n · ${taskCount}t`;
}

export function CountDots({
  count,
  color,
  emptyColor,
}: {
  count: number;
  color: string;
  emptyColor: string;
}) {
  const visibleDots = Math.min(Math.max(count, 3), 5);
  return (
    <View style={styles.dotsRow}>
      {Array.from({ length: visibleDots }, (_, i) => (
        <View
          key={i}
          style={[
            styles.countDot,
            { backgroundColor: i < count ? color : emptyColor },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 4,
  },
  countDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
});
