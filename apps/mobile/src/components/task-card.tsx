import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Colors, Spacing } from '@/constants/theme';
import { Task } from '@/types';
import { formatShortDate, formatTaskTime } from '@/lib/date';

type Props = {
  task: Task;
  todayDateStr: string;
  onToggleDone: (task: Task) => void;
  onRollover: (task: Task) => void;
  onOpen: (task: Task) => void;
};

export function TaskCard({
  task,
  todayDateStr,
  onToggleDone,
  onRollover,
  onOpen,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'light' ? 'light' : 'dark'];

  const isOverdue = !task.done && task.date < todayDateStr;
  const canRollover = !task.done && task.date <= todayDateStr;

  const metaParts: string[] = [];
  if (isOverdue) {
    metaParts.push(formatShortDate(task.date));
  }
  if (task.time) {
    metaParts.push(formatTaskTime(task.time));
  }
  const metaText = metaParts.join(' · ');

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
          shadowOpacity: scheme === 'light' ? 0.08 : 0.45,
        },
      ]}
      onPress={() => onOpen(task)}
    >
      <View style={styles.row}>
        <TouchableOpacity
          hitSlop={10}
          onPress={() => onToggleDone(task)}
          style={[
            styles.checkbox,
            {
              borderColor: colors.emerald,
              backgroundColor: task.done ? colors.emerald : 'transparent',
            },
          ]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.done }}
        >
          {task.done && (
            <Feather
              name="check"
              size={12}
              color={colors.primaryForeground}
            />
          )}
        </TouchableOpacity>

        <View style={styles.bodyCol}>
          <Text
            style={[
              styles.title,
              {
                color: task.done ? colors.textSecondary : colors.text,
                textDecorationLine: task.done ? 'line-through' : 'none',
                opacity: task.done ? 0.55 : 1,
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
                  color: colors.textSecondary,
                  opacity: task.done ? 0.5 : 1,
                },
              ]}
            >
              {task.detail}
            </Text>
          )}

          {Boolean(metaText) && (
            <Text
              style={[
                styles.meta,
                {
                  color: isOverdue ? colors.amber : colors.textSecondary,
                  opacity: task.done ? 0.5 : 1,
                },
              ]}
            >
              {metaText}
            </Text>
          )}
        </View>

        {canRollover && (
          <TouchableOpacity
            hitSlop={8}
            onPress={() => onRollover(task)}
            style={styles.rolloverButton}
            accessibilityLabel="Move task to tomorrow"
          >
            <Feather
              name="arrow-right"
              size={15}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginVertical: 4,
    padding: Spacing.three,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 20,
    elevation: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  checkbox: {
    width: 18,
    height: 18,
    marginTop: 1,
    borderRadius: 5,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bodyCol: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  detail: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
  },
  meta: {
    marginTop: Spacing.one,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  rolloverButton: {
    paddingLeft: Spacing.one,
    paddingTop: 2,
  },
});
