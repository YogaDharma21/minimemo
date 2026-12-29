import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Colors, MonoFont, Spacing } from '@/constants/theme';
import { Task } from '@/types';
import { formatShortDate } from '@/lib/date';

type Props = {
  task: Task;
  todayDateStr: string;
  onToggleDone: (task: Task) => void;
  onOpen: (task: Task) => void;
  showDate?: boolean;
};

export function TaskCard({
  task,
  todayDateStr,
  onToggleDone,
  onOpen,
  showDate = false,
}: Props) {
  const colors = Colors.dark;
  const isEarlier = !task.done && task.date < todayDateStr;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      style={[styles.row, { borderBottomColor: colors.borderSubtle }]}
      onPress={() => onOpen(task)}
    >
      <TouchableOpacity
        onPress={() => onToggleDone(task)}
        style={styles.checkboxTouch}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={task.title}
      >
        <View
          style={[
            styles.checkbox,
            {
              borderColor: task.done ? colors.ok : colors.checkboxBorder,
              backgroundColor: task.done ? colors.ok : 'transparent',
            },
          ]}
        >
          {task.done && (
            <Feather name="check" size={13} color={colors.signalFg} />
          )}
        </View>
      </TouchableOpacity>

      <View style={styles.bodyCol}>
        <Text
          style={[
            styles.title,
            {
              color: task.done ? colors.fgSubtle : colors.fg,
              textDecorationLine: task.done ? 'line-through' : 'none',
            },
          ]}
        >
          {task.title}
        </Text>

        {Boolean(task.detail?.trim()) && (
          <Text
            style={[
              styles.detail,
              {
                color: task.done ? colors.fgSubtle : colors.fgMuted,
              },
            ]}
          >
            {task.detail}
          </Text>
        )}

        {(isEarlier || showDate || Boolean(task.time)) && (
          <View style={styles.metaRow}>
            {(isEarlier || showDate) && (
              <Text style={[styles.meta, { color: colors.fgSubtle }]}>
                {formatShortDate(task.date)}
              </Text>
            )}
            {Boolean(task.time) && (
              <Text style={[styles.meta, { color: colors.fgSubtle }]}>
                {task.time}
              </Text>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkboxTouch: {
    width: 44,
    height: 44,
    marginLeft: -12,
    marginTop: -11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bodyCol: {
    flex: 1,
    marginLeft: -2,
    gap: 2,
  },
  title: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
  },
  detail: {
    fontSize: 13,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: 2,
  },
  meta: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
});
