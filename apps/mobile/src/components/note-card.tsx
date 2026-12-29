import React from 'react';
import {
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { Colors, MonoFont, Radii, Spacing } from '@/constants/theme';
import { Note } from '@/types';

type Props = {
  note: Note;
  onStar: (n: Note) => void;
  onOpen: (n: Note) => void;
  onViewer: (list: string[], i: number) => void;
  onToggleChecklist?: (note: Note, lineIndex: number) => void;
  unlocked?: boolean;
};

type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'link'; label: string; url: string }
  | { kind: 'code'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'italic'; value: string };

const INLINE_RE =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s]+)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*/g;

function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  INLINE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      tokens.push({ kind: 'link', label: match[1], url: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'link', label: match[3], url: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'code', value: match[4] });
    } else if (match[5] !== undefined) {
      tokens.push({ kind: 'bold', value: match[5] });
    } else if (match[6] !== undefined) {
      tokens.push({ kind: 'italic', value: match[6] });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    tokens.push({ kind: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

function renderInlineTokens(
  text: string,
  baseColor: string,
  isDone?: boolean
): React.ReactNode {
  const colors = Colors.dark;
  const tokens = parseInline(text);
  return tokens.map((token, idx) => {
    if (token.kind === 'link') {
      return (
        <Text
          key={idx}
          style={[
            styles.link,
            { color: isDone ? colors.fgSubtle : colors.signal },
          ]}
          onPress={() => {
            void Linking.openURL(token.url);
          }}
        >
          {token.label}
        </Text>
      );
    }
    if (token.kind === 'code') {
      return (
        <Text
          key={idx}
          style={[
            styles.inlineCode,
            {
              color: isDone ? colors.fgSubtle : colors.fg,
              backgroundColor: colors.bgWell,
            },
          ]}
        >
          {` ${token.value} `}
        </Text>
      );
    }
    if (token.kind === 'bold') {
      return (
        <Text key={idx} style={styles.bold}>
          {token.value}
        </Text>
      );
    }
    if (token.kind === 'italic') {
      return (
        <Text key={idx} style={styles.italic}>
          {token.value}
        </Text>
      );
    }
    return (
      <Text key={idx} style={{ color: baseColor }}>
        {token.value}
      </Text>
    );
  });
}

export function NoteCard({
  note,
  onStar,
  onOpen,
  onViewer,
  onToggleChecklist,
  unlocked,
}: Props) {
  const colors = Colors.dark;

  const isLocked = Boolean(note.isLocked ?? (note.important && !unlocked));
  const date = new Date(note.createdAt);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}:${mm}`;
  const photoCount = note.photoIds.length;

  const lines = note.body.split('\n');

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      style={[styles.row, { borderBottomColor: colors.borderSubtle }]}
      onPress={() => onOpen(note)}
    >
      <View style={styles.topRow}>
        <View style={styles.bodyCol}>
          {isLocked ? (
            <View style={styles.lockedRow}>
              <Feather name="lock" size={14} color={colors.fgSubtle} />
              <Text style={[styles.lockedText, { color: colors.fgMuted }]}>
                Locked note
              </Text>
            </View>
          ) : !note.body.trim() ? (
            <Text style={[styles.bodyText, { color: colors.fgMuted }]}>
              Photo
            </Text>
          ) : (
            <View style={styles.markdownCol}>
              {lines.map((line, lineIndex) => {
                const checkMatch = /^(\s*[-*]\s+)\[([ xX])\]\s?(.*)$/.exec(line);
                if (checkMatch) {
                  const checked = checkMatch[2].toLowerCase() === 'x';
                  const content = checkMatch[3] ?? '';
                  return (
                    <View key={lineIndex} style={styles.checkLine}>
                      <TouchableOpacity
                        style={styles.checkTouch}
                        onPress={() => onToggleChecklist?.(note, lineIndex)}
                        disabled={!onToggleChecklist}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                      >
                        <View
                          style={[
                            styles.checkBox,
                            {
                              borderColor: checked
                                ? colors.ok
                                : colors.checkboxBorder,
                              backgroundColor: checked
                                ? colors.ok
                                : 'transparent',
                            },
                          ]}
                        >
                          {checked && (
                            <Feather
                              name="check"
                              size={12}
                              color={colors.signalFg}
                            />
                          )}
                        </View>
                      </TouchableOpacity>
                      <Text
                        style={[
                          styles.bodyText,
                          styles.checkText,
                          {
                            color: checked ? colors.fgSubtle : colors.fg,
                            textDecorationLine: checked
                              ? 'line-through'
                              : 'none',
                          },
                        ]}
                      >
                        {renderInlineTokens(
                          content,
                          checked ? colors.fgSubtle : colors.fg,
                          checked
                        )}
                      </Text>
                    </View>
                  );
                }

                const headingMatch = /^(#{1,3})\s+(.*)$/.exec(line);
                if (headingMatch) {
                  const level = headingMatch[1].length;
                  return (
                    <Text
                      key={lineIndex}
                      style={[
                        styles.bodyText,
                        styles.headingText,
                        level === 1 && styles.h1,
                        level === 2 && styles.h2,
                        { color: colors.fg },
                      ]}
                    >
                      {renderInlineTokens(headingMatch[2] ?? '', colors.fg)}
                    </Text>
                  );
                }

                const bulletMatch = /^\s*[-*]\s+(.*)$/.exec(line);
                if (bulletMatch) {
                  return (
                    <View key={lineIndex} style={styles.bulletLine}>
                      <Text style={[styles.bulletMark, { color: colors.fgSubtle }]}>
                        -
                      </Text>
                      <Text
                        style={[
                          styles.bodyText,
                          styles.bulletText,
                          { color: colors.fg },
                        ]}
                      >
                        {renderInlineTokens(bulletMatch[1] ?? '', colors.fg)}
                      </Text>
                    </View>
                  );
                }

                if (!line.trim()) {
                  return <View key={lineIndex} style={styles.blankLine} />;
                }

                return (
                  <Text
                    key={lineIndex}
                    style={[styles.bodyText, { color: colors.fg }]}
                  >
                    {renderInlineTokens(line, colors.fg)}
                  </Text>
                );
              })}
            </View>
          )}
        </View>

        <TouchableOpacity
          onPress={() => onStar(note)}
          style={styles.starButton}
          accessibilityLabel={
            isLocked
              ? 'Locked note'
              : note.important
                ? 'Remove star'
                : 'Star note'
          }
        >
          {isLocked ? (
            <Feather name="lock" size={14} color={colors.fgSubtle} />
          ) : note.important ? (
            <FontAwesome name="star" size={14} color={colors.signal} />
          ) : (
            <Feather name="star" size={14} color={colors.fgGhost} />
          )}
        </TouchableOpacity>
      </View>

      {!isLocked && note.photoUrls.length > 0 && (
        <View style={styles.photoGrid}>
          {note.photoUrls.map((url, i) => (
            <TouchableOpacity
              key={`${note._id}-${i}`}
              activeOpacity={0.9}
              onPress={() => onViewer(note.photoUrls, i)}
              style={styles.imageWrapper}
            >
              <Image
                source={{ uri: url }}
                style={styles.image}
                resizeMode="cover"
              />
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.metaRow}>
        <Text style={[styles.meta, { color: colors.fgSubtle }]}>{timeStr}</Text>
        {!isLocked && photoCount > 0 && (
          <Text style={[styles.meta, { color: colors.fgSubtle }]}>
            {`${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}`}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  bodyCol: {
    flex: 1,
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 24,
  },
  lockedText: {
    fontSize: 15,
    lineHeight: 24,
    fontStyle: 'italic',
  },
  markdownCol: {
    gap: 2,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 24.3,
  },
  headingText: {
    fontWeight: '600',
  },
  h1: {
    fontSize: 18,
    lineHeight: 26,
  },
  h2: {
    fontSize: 16.5,
    lineHeight: 25,
  },
  bold: {
    fontWeight: '600',
  },
  italic: {
    fontStyle: 'italic',
  },
  link: {
    textDecorationLine: 'underline',
  },
  inlineCode: {
    fontFamily: MonoFont,
    fontSize: 13,
    borderRadius: Radii.micro,
  },
  checkLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginLeft: -12,
  },
  checkTouch: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -10,
    marginBottom: -10,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    flex: 1,
    marginLeft: -4,
  },
  bulletLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 4,
  },
  bulletMark: {
    fontSize: 15,
    lineHeight: 24.3,
  },
  bulletText: {
    flex: 1,
  },
  blankLine: {
    height: 10,
  },
  starButton: {
    minWidth: 44,
    minHeight: 44,
    marginTop: -10,
    marginRight: -12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoGrid: {
    marginTop: Spacing.two,
    gap: Spacing.two,
  },
  imageWrapper: {
    borderRadius: Radii.card,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 188,
    borderRadius: Radii.card,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  meta: {
    fontFamily: MonoFont,
    fontVariant: ['tabular-nums'],
    fontSize: 11,
  },
});
